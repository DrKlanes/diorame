// Super Riso — exports wait for the technique without blocking (v3.27.4). Free of WebGL: the export side imports it statically.
// An export frame runs on its own engine and uses its programs at once (exportEngine.ts). If they are still compiling — the
// export was launched while the technique was being prepared, or right after Super Riso was switched on — that first use
// waited for the whole compile with the page frozen: measured cold on the dev server, Fotocopia, export 1.5 s after choosing
// it: ONE main-thread task of 8.2–11.3 s, and the progress modal could not even paint.
// Here the export asks instead (Engine.ready() polls, it never waits), every POLL_MS, and runs when the answer is yes. The
// export progress modal says what it is waiting for and can cancel (modals/ExportProgressV2.tsx).
// v3.27.8: the video (MP4) records the live canvas instead of rendering frames, and waits the same way — launched while the
// technique compiled, its first seconds went out without the effect. While it records, watchSuperRisoRecording() below.

import type { AppState } from '../../../../types/strataTypes';
import { getSuperRiso } from './flag';
import { failureEpoch, getSuperRisoFailure, isSuperRisoSessionOff, reportSuperRisoFailure, subscribeSuperRisoFailure } from './failure';

export const POLL_MS = 100;
/** After this long the export goes ahead anyway, with the blocking first use of before: it must never hang. */
export const GIVE_UP_MS = 90_000;

let waiting = false;
let cancelCurrent: (() => void) | null = null;
const listeners = new Set<() => void>();
const setWaiting = (on: boolean) => { if (waiting !== on) { waiting = on; listeners.forEach(cb => cb()); } };

export const isSuperRisoExportWaiting = (): boolean => waiting;

export function subscribeSuperRisoExportWait(cb: () => void): () => void {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

/** The user's «Cancelar» in the progress modal. */
export function cancelSuperRisoExportWait(): void {
	cancelCurrent?.();
}

type FxState = Pick<AppState, 'mode' | 'fxMasterEnabled' | 'postProcessingEnabled' | 'postProcessing'>;

/** Will the frames of an export of this state carry Super Riso? The rule of renderFrame: FX on (CINEMA only), Super Riso on and not switched off for the session after a failure. */
export const exportUsesSuperRiso = (s: FxState): boolean => s.mode === 'cinematic' && s.fxMasterEnabled && s.postProcessingEnabled.superRiso && !isSuperRisoSessionOff();

/** Can an export frame render now without waiting for a compile? A pending failure answers yes: the frame reports it (failure.ts). */
const engineSaysReady = (s: FxState): boolean => {
	if (getSuperRisoFailure()) return true;
	const m = getSuperRiso();
	return !!m && m.superRisoExportReady(s.postProcessing.superRiso);
};

/**
 * Runs `go` when an export of `state` can render its frames without blocking: at once, inside this call, when Super Riso is
 * not involved or is ready (nothing changes for those exports); otherwise later, asking every POLL_MS.
 * @param onCancel the user cancelled, or Super Riso failed while waiting: nothing is exported
 * @param ready    tests
 * @returns forget this wait without running anything (whoever asked is gone)
 */
export function whenSuperRisoExportReady(state: FxState, go: () => void, onCancel: () => void, ready: () => boolean = () => engineSaysReady(state)): () => void {
	if (!exportUsesSuperRiso(state) || ready()) { go(); return () => {}; }
	const epoch = failureEpoch(), t0 = performance.now();
	let timer: ReturnType<typeof setTimeout> | null = null;
	let over = false;
	const end = () => {
		if (over) return;
		over = true;
		if (timer) clearTimeout(timer);
		cancelCurrent = null;
		setWaiting(false);
	};
	const cancel = () => { if (!over) { end(); onCancel(); } };
	const ask = () => {
		timer = null;
		// Super Riso failed meanwhile: the UI switches it off and says so; with the failure still pending, it says the export too.
		if (failureEpoch() !== epoch) {
			const f = getSuperRisoFailure();
			if (f) reportSuperRisoFailure(f.kind, 'while an export was waiting for it', undefined, true);
			cancel();
			return;
		}
		if (ready() || performance.now() - t0 >= GIVE_UP_MS) { end(); go(); return; }
		timer = setTimeout(ask, POLL_MS);
	};
	cancelCurrent?.();   // one export at a time (isExporting): a wait left behind is cancelled
	cancelCurrent = cancel;
	setWaiting(true);
	timer = setTimeout(ask, POLL_MS);
	return end;
}

/**
 * The FX an export renders with are those of the click on «Exportar» (v3.28.4), not those of the moment its frames are
 * rendered: the wait above can last seconds with the FX panel usable, and a change made meanwhile went into the file.
 * Only the FX fields are pinned; the rest of the state is read when the export runs, as before, next to the scene refs it
 * has to agree with. Nothing changed meanwhile: the live state itself, untouched.
 * Not covered: the video (MP4) records the live canvas, so it shows whatever the panel says while it records.
 */
export function fxAtClick<S extends FxState>(live: S, atClick: FxState): S {
	if (live.fxMasterEnabled === atClick.fxMasterEnabled && live.postProcessingEnabled === atClick.postProcessingEnabled && live.postProcessing === atClick.postProcessing) return live;
	return { ...live, fxMasterEnabled: atClick.fxMasterEnabled, postProcessingEnabled: atClick.postProcessingEnabled, postProcessing: atClick.postProcessing };
}

/**
 * A recording of the live canvas (the MP4) whose frames carry Super Riso: `onFail` runs, once, if Super Riso fails while it
 * lasts (or had just failed) — from there on the canvas shows the drawing without the effect, so there must be no file. The
 * failure is marked as an export's: the notice says the export was cancelled too (fx/SuperRisoHealth.tsx).
 * @returns stop watching (the recording ended)
 */
export function watchSuperRisoRecording(state: FxState, onFail: () => void): () => void {
	if (!exportUsesSuperRiso(state)) return () => {};
	const epoch = failureEpoch();
	const failed = () => {
		const f = getSuperRisoFailure();
		if (f) reportSuperRisoFailure(f.kind, 'while a video was being recorded', undefined, true);
		onFail();
	};
	if (getSuperRisoFailure()) { failed(); return () => {}; }
	const off = subscribeSuperRisoFailure(() => {
		if (failureEpoch() === epoch) return;   // other news of the store (taken, switched off for the session)
		off();
		failed();
	});
	return off;
}
