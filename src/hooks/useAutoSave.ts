import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '../i18n';
import { useStrata } from '../components/strata/StrataContext';
import type { AppState } from '../types/strataTypes';
import { buildAutosaveData } from '../utils/diorPayload';
import { comeBack, leaveCopy, storeAhead, writeCopy } from '../utils/autosave';
import { drawingToKeep } from '../utils/heldDrawing';
import { getPendingWork } from '../utils/pendingWork';
import { isInStartedDownload } from '../utils/saveSheet';

const AUTOSAVE_INTERVAL_MS = 30 * 1000;
// Quiet time after the last change before it is written: the 30 s interval alone lost up to
// 30 s of adjustments when the browser killed the tab, and the PWA on iPad is killed in the background.
const AUTOSAVE_DEBOUNCE_MS = 1500;
// What a heavy drawing needs written is stored little by little (storeAhead), so that the write, which goes in one piece, has
// only the last strokes left. If that is not done in this long, the write goes ahead with the rest.
const AHEAD_DEBOUNCE_MS = 200;
const AHEAD_PATIENCE_MS = 10 * 1000;
// Storing clones what it is given synchronously, so nothing is stored during a gesture: it waits and asks again.
const GESTURE_RETRY_MS = 400;
const WHEEL_GESTURE_MS = 300;
// A pointer that never reported its end (released outside the window, lost capture) must not block the
// autosave for ever: past this age it no longer counts as a gesture.
const POINTER_MAX_AGE_MS = 30 * 1000;
const AUTOSAVE_FAILURES_TO_WARN = 2;

export function useAutoSave() {
	// `state` only starts the debounce below. What is written comes from getState(), always the latest and with the
	// drawing view. Moving only the view does not start the debounce: the interval and the hide / close write it.
	const { state, getState } = useStrata();

	// Gesture in progress (stroke, pan, pinch, Move transform, wheel zoom), read from the raw input — the canvas
	// core is not involved. Capture listeners on window run before any handler that stops propagation.
	// Touch is tracked apart from pointers: the canvas cancels touchstart for the Pencil, which suppresses its
	// pointer events.
	const pointersRef = useRef(new Map<number, number>());
	const touchesRef = useRef(0);
	const lastWheelRef = useRef(0);
	useEffect(() => {
		const pointers = pointersRef.current;
		const down = (e: PointerEvent) => { pointers.set(e.pointerId, performance.now()); };
		const up = (e: PointerEvent) => { pointers.delete(e.pointerId); };
		const touch = (e: TouchEvent) => { touchesRef.current = e.touches.length; };
		const wheel = () => { lastWheelRef.current = performance.now(); };
		const reset = () => { pointers.clear(); touchesRef.current = 0; };
		window.addEventListener('pointerdown', down, true);
		window.addEventListener('pointerup', up, true);
		window.addEventListener('pointercancel', up, true);
		window.addEventListener('touchstart', touch, { capture: true, passive: true });
		window.addEventListener('touchend', touch, { capture: true, passive: true });
		window.addEventListener('touchcancel', touch, { capture: true, passive: true });
		window.addEventListener('wheel', wheel, { capture: true, passive: true });
		window.addEventListener('blur', reset);
		return () => {
			window.removeEventListener('pointerdown', down, true);
			window.removeEventListener('pointerup', up, true);
			window.removeEventListener('pointercancel', up, true);
			window.removeEventListener('touchstart', touch, true);
			window.removeEventListener('touchend', touch, true);
			window.removeEventListener('touchcancel', touch, true);
			window.removeEventListener('wheel', wheel, true);
			window.removeEventListener('blur', reset);
		};
	}, []);
	const gestureActive = () => {
		const now = performance.now();
		for (const [id, t] of pointersRef.current) if (now - t > POINTER_MAX_AGE_MS) pointersRef.current.delete(id);
		return getState().isDrawing || pointersRef.current.size > 0 || touchesRef.current > 0
			|| now - lastWheelRef.current < WHEEL_GESTURE_MS;
	};

	// Último estado escrito: el debounce, el interval y el volcado al ocultar no repiten una escritura idéntica.
	const lastWrittenRef = useRef<AppState | null>(null);

	const { t } = useTranslation();
	const tRef = useRef(t);
	tRef.current = t;
	const failuresRef = useRef(0);
	const warnedRef = useRef(false); // once per visit

	// Escribe el estado actual si hay cambios sin guardar. Estable: solo lee refs.
	const saveNowRef = useRef(async () => {});
	const unsaved = (): AppState | undefined => {
		// With the help on, the drawing from before it.
		const now = drawingToKeep(getState());
		if (!now.isDirty || now === lastWrittenRef.current) return undefined;
		// The last session's drawing is still in there, and the welcome is asking about it.
		return getPendingWork() && now.isWelcomeModalOpen ? undefined : now;
	};
	saveNowRef.current = async () => {
		const currentState = unsaved();
		if (!currentState) return;

		// One list of fields for the .dior and the autosave (utils/diorPayload.ts).
		const data = buildAutosaveData(currentState);
		// From now, not once written: leaving the page asks for it twice, and the second would hold back the copy.
		lastWrittenRef.current = currentState;

		try {
			await writeCopy(data, isInStartedDownload(currentState) ? 'downloaded' : undefined);
			failuresRef.current = 0;
		} catch (err) {
			if (lastWrittenRef.current === currentState) lastWrittenRef.current = null;
			console.warn('[autosave] set failed:', err);
			// One failure can be the page coming back from the background; a full disk will not mend by itself.
			failuresRef.current += err instanceof DOMException && err.name === 'QuotaExceededError' ? AUTOSAVE_FAILURES_TO_WARN : 1;
			if (failuresRef.current < AUTOSAVE_FAILURES_TO_WARN || warnedRef.current) return;
			warnedRef.current = true;
			toast.warning(tRef.current('toast.autosave.failedTitle'), { description: tRef.current('toast.autosave.failedDesc'), duration: 12000 });
		}
	};

	// An idle slot where the browser has one (Safari has no requestIdleCallback: next frame, then task).
	const whenIdle = (run: () => void) => {
		if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 1000 });
		else requestAnimationFrame(() => setTimeout(run, 0));
	};
	const idle = () => new Promise<void>(resolve => {
		const ask = () => {
			if (gestureActive()) setTimeout(ask, GESTURE_RETRY_MS);
			else whenIdle(() => { if (gestureActive()) ask(); else resolve(); });
		};
		ask();
	});
	const aheadRef = useRef<Promise<void> | null>(null);
	const storeAheadRef = useRef(() => Promise.resolve());
	storeAheadRef.current = () => (aheadRef.current ??= storeAhead(() => { const now = unsaved(); return now && buildAutosaveData(now); }, idle)
		// With no room for it, the write makes some, or says so.
		.catch(err => { console.warn('[autosave] could not store ahead:', err); })
		.finally(() => { aheadRef.current = null; }));

	// Scheduled write (interval and debounce): never during a gesture — it asks again until the gesture ends.
	const scheduledRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const scheduleSaveRef = useRef(() => {});
	scheduleSaveRef.current = () => {
		if (scheduledRef.current !== null) clearTimeout(scheduledRef.current);
		scheduledRef.current = null;
		if (gestureActive()) {
			scheduledRef.current = setTimeout(() => scheduleSaveRef.current(), GESTURE_RETRY_MS);
			return;
		}
		const run = () => {
			if (gestureActive()) { scheduleSaveRef.current(); return; }
			void saveNowRef.current();
		};
		const patience = new Promise(resolve => { setTimeout(resolve, AHEAD_PATIENCE_MS); });
		void Promise.race([storeAheadRef.current(), patience]).then(() => whenIdle(run));
	};
	// Below 768 px the phone screen takes the editor's place, and this hook goes with it: what was waiting is written now.
	useEffect(() => () => {
		if (scheduledRef.current !== null) clearTimeout(scheduledRef.current);
		void saveNowRef.current();
	}, []);

	// Interval estable — se crea una sola vez
	useEffect(() => {
		const interval = setInterval(() => scheduleSaveRef.current(), AUTOSAVE_INTERVAL_MS);
		return () => clearInterval(interval);
	}, []); // Sin dependencias — interval estable que vive todo el ciclo del componente

	// Debounce corto tras cada cambio de estado: se escribe cuando el usuario deja de tocar.
	useEffect(() => {
		if (!state.isDirty) return;
		const ahead = setTimeout(() => void storeAheadRef.current(), AHEAD_DEBOUNCE_MS);
		const timer = setTimeout(() => scheduleSaveRef.current(), AUTOSAVE_DEBOUNCE_MS);
		return () => { clearTimeout(ahead); clearTimeout(timer); };
	}, [state]);

	// Volcado inmediato al ocultar la página: el iPad manda la PWA a segundo plano y puede matarla
	// sin más aviso. `pagehide` cubre el cierre de pestaña y la navegación; `visibilitychange` a hidden,
	// el cambio de app. Nunca al volver (visible): lo que se escribe es lo que ya hay en pantalla.
	useEffect(() => {
		const onVisibility = () => { if (document.visibilityState === 'hidden') void saveNowRef.current(); };
		const onPageHide = (e: PageTransitionEvent) => {
			void saveNowRef.current();
			if (!e.persisted) void leaveCopy();
		};
		// Safari throws away what is written from `pagehide` on, but not this.
		const onBeforeUnload = () => { void saveNowRef.current(); };
		const onPageShow = (e: PageTransitionEvent) => {
			if (!e.persisted) return;
			lastWrittenRef.current = null;
			void comeBack();
			void saveNowRef.current();
		};
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('beforeunload', onBeforeUnload);
		window.addEventListener('pagehide', onPageHide);
		window.addEventListener('pageshow', onPageShow);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('beforeunload', onBeforeUnload);
			window.removeEventListener('pagehide', onPageHide);
			window.removeEventListener('pageshow', onPageShow);
		};
	}, []);
}
