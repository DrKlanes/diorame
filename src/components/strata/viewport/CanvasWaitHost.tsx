import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { DiInkLoader, T, Z_INDEX, dk, useTheme } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { useNewInterface } from '../newInterfaceLazy';
import { getCanvasWait, lastEndedCanvasWait, subscribeCanvasWait, type CanvasWait } from '../../../utils/canvasWait';

/** Below this a wait never shows (a start from the shader cache answers in 0.2–0.4 s): no flashes. */
const SHOW_MS = 1000;
/** Once on screen, at least this long. */
const MIN_MS = 600;
/** The secondary line, counted from the start of the wait. */
const HINT_MS = 6000;
const FADE_MS = 350;

// The ONE host of canvas waits (utils/canvasWait.ts), mounted once in ControlsV2: a veil over the canvas, in the stage colour of
// the theme, under every panel (Z_INDEX.canvasWait) — panels, top bar and keyboard shortcuts stay usable; canvas gestures land on
// the veil. Centred: DiInkLoader + title + hint + actions (the Lab's #dioLoad). The most recent wait is the one shown.
export function CanvasWaitHost() {
	const wait = useSyncExternalStore(subscribeCanvasWait, getCanvasWait);
	const { dark } = useTheme();
	const { t } = useTranslation();
	const reduced = useReducedMotion();
	const Waiting = useNewInterface().New?.waiting;
	const [shown, setShown] = useState<CanvasWait | null>(null);
	const [leaving, setLeaving] = useState(false);
	const [hint, setHint] = useState(false);
	const shownRef = useRef<CanvasWait | null>(null);
	shownRef.current = shown;
	const visibleAt = useRef(0);

	// In: after SHOW_MS (or at once, swapping the content, when the veil is already up). Out: after MIN_MS on screen, with a fade —
	// or at once when the wait was cancelled (end({ atOnce })). `isShown`: a wait can end between the timer and the render that shows it.
	const isShown = shown !== null;
	useEffect(() => {
		if (wait) {
			if (shownRef.current) { setShown(wait); setLeaving(false); return; }
			const id = window.setTimeout(() => { visibleAt.current = performance.now(); setShown(wait); setLeaving(false); }, Math.max(0, wait.since + SHOW_MS - performance.now()));
			return () => window.clearTimeout(id);
		}
		if (!shownRef.current) return;
		if (lastEndedCanvasWait()?.atOnce) { setShown(null); setLeaving(false); return; }
		const id = window.setTimeout(() => setLeaving(true), Math.max(0, visibleAt.current + MIN_MS - performance.now()));
		return () => window.clearTimeout(id);
	}, [wait, isShown]);

	useEffect(() => {
		if (!leaving) return;
		const id = window.setTimeout(() => { setShown(null); setLeaving(false); }, reduced ? 0 : FADE_MS);
		return () => window.clearTimeout(id);
	}, [leaving, reduced]);

	const since = shown?.since ?? 0;
	useEffect(() => {
		setHint(false);
		if (!since) return;
		const id = window.setTimeout(() => setHint(true), Math.max(0, since + HINT_MS - performance.now()));
		return () => window.clearTimeout(id);
	}, [since]);

	if (!shown) return null;
	const actions = shown.actions;
	if (Waiting) return (
		<div data-wait style={{
			position: 'fixed', inset: 0, zIndex: Z_INDEX.canvasWait, touchAction: 'none', display: 'flex', background: 'var(--nu-body)',
			opacity: leaving ? 0 : 1, transition: reduced ? 'none' : `opacity ${FADE_MS / 1000}s ease`, pointerEvents: leaving ? 'none' : 'auto',
		}}>
			<Waiting title={t(shown.title)} hint={hint && shown.hint ? t(shown.hint) : null} still={shown.failed}>
				{!!actions?.length && <div className="nu-wait-acts">{actions.map(a => <button key={a.label} type="button" className="nu-act" onClick={a.onSelect}>{t(a.label)}</button>)}</div>}
			</Waiting>
		</div>
	);
	return (
		<div data-wait style={{
			position: 'fixed', inset: 0, zIndex: Z_INDEX.canvasWait, touchAction: 'none',
			display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24, textAlign: 'center',
			background: dk(dark, T.stageLight, T.stage), color: dk(dark, T.dark, T.textDark),
			font: "600 13px/1.45 'Manrope', system-ui, -apple-system, 'Segoe UI', sans-serif",
			opacity: leaving ? 0 : 1, transition: reduced ? 'none' : `opacity ${FADE_MS / 1000}s ease`, pointerEvents: leaving ? 'none' : 'auto',
		}}>
			<DiInkLoader dark={dark} failed={shown.failed} />
			<div role="status" aria-live="polite" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
				<p style={{ margin: 0, fontSize: 13, fontWeight: 600, minHeight: '1.45em' }}>{t(shown.title)}</p>
				{hint && shown.hint && <p style={{ margin: 0, fontSize: 11, fontWeight: 500, opacity: .55, maxWidth: 420 }}>{t(shown.hint)}</p>}
			</div>
			{!!actions?.length && (
				<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
					{actions.map(a => (
						<button key={a.label} onClick={a.onSelect} style={{
							height: 36, padding: '0 16px', borderRadius: 24, cursor: 'pointer', font: "600 13px 'Manrope', system-ui, sans-serif",
							background: dk(dark, T.white, T.panelDarkOpaque), color: dk(dark, T.dark, T.textDark), border: `1px solid ${dk(dark, T.border, T.borderDark)}`,
						}}>{t(a.label)}</button>
					))}
				</div>
			)}
		</div>
	);
}
