// Super Riso — failures said out loud (v3.27.4). Tiny and free of WebGL, like preparing.ts, so the UI imports it statically.
// Until now a program that did not compile or link, a lost WebGL context, a texture or the engine's own code that did not
// arrive switched the effect off for the session with a console.warn: the panel said «on», the canvas showed the drawing
// without it, and an export wrote the file without it too.
//   Engine side (applySuperRiso, exportEngine, flag): reportSuperRisoFailure(). The first one stands — and blocks the engine —
//   until the UI takes it.
//   UI (fx/SuperRisoHealth.tsx): switchOffSuperRisoForSession() → Super Riso off for the session (below; v3.27.4 switched it off in
//   the state) and says so in a toast.
//   Taking it clears it: the next time Super Riso is switched on the engine starts from scratch (failureEpoch()).
//   Exports: watchSuperRisoExport() before rendering → afterwards, did a frame go out without the effect it should carry?
//   Then the file is not written.
// A lost context usually comes back by itself (a tab left in the background, the GPU process restarting): it only counts as a
// failure after CONTEXT_GRACE_MS lost with the page on screen.

import { resetSuperRisoPreparing } from './preparing';

/** shader: a program did not compile or link · context: WebGL context lost for good · load: textures or code not fetched */
export type SuperRisoFailureKind = 'shader' | 'context' | 'load' | 'error';
export type SuperRisoFailure = { kind: SuperRisoFailureKind; inExport: boolean };

/** Thrown by a program at its first use when it did not compile or link (engine.ts). */
export class SuperRisoShaderError extends Error {}
/** The engine's textures could not be fetched (applySuperRiso.ts). */
export class SuperRisoLoadError extends Error {}

let failure: SuperRisoFailure | null = null;
let epoch = 0;
let exportMisses = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(cb => cb());

export const getSuperRisoFailure = (): SuperRisoFailure | null => failure;
/** Grows with every failure: the engine compares it to know it has to start afresh. */
export const failureEpoch = (): number => epoch;

export function subscribeSuperRisoFailure(cb: () => void): () => void {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

export const failureKind = (e: unknown, contextLost = false): SuperRisoFailureKind => (
	contextLost ? 'context' : e instanceof SuperRisoShaderError ? 'shader' : e instanceof SuperRisoLoadError ? 'load' : 'error');

/** Engine side. `inExport`: it happened in an export frame, which therefore went out without the effect. */
export function reportSuperRisoFailure(kind: SuperRisoFailureKind, why: string, e?: unknown, inExport = false): void {
	if (inExport) exportMisses++;
	if (failure) {
		if (inExport && !failure.inExport) { failure = { ...failure, inExport: true }; emit(); }
		return;
	}
	failure = { kind, inExport };
	epoch++;
	console.warn(`[SuperRiso] switched off: ${why}`, e ?? '');
	resetSuperRisoPreparing();
	emit();
}

/** UI side: the failure, cleared. From here on Super Riso can be tried again. */
export function takeSuperRisoFailure(): SuperRisoFailure | null {
	const f = failure;
	if (f) { failure = null; emit(); }
	return f;
}

/** Call before rendering an export; the answer says whether a frame since then missed the effect. */
export function watchSuperRisoExport(): () => boolean {
	const n = exportMisses;
	return () => exportMisses !== n;
}

// ── switched off for the session (v3.27.6) ─────────────────────────────────────
// After a failure Super Riso is off for as long as the page lives, but that is NOT a change of the project: the state keeps
// postProcessingEnabled.superRiso as the user left it, so nothing turns «unsaved», nothing clicks and a save writes the .dior
// with Super Riso on. Whoever shows or applies the effect asks isSuperRisoSessionOff() (panel, canvas, exports); switching it
// on again from the panel, or «Reactivar» in the toast, clears it and the engine starts from scratch (failureEpoch()).
let sessionOff = false;
export const isSuperRisoSessionOff = (): boolean => sessionOff;
export function setSuperRisoSessionOff(off: boolean): void {
	if (sessionOff === off) return;
	sessionOff = off;
	emit();
}

/** UI side: takes the failure; with Super Riso on in the project it switches it off for the session and returns what it took. */
export function switchOffSuperRisoForSession(on: boolean): SuperRisoFailure | null {
	const f = takeSuperRisoFailure();
	if (!f || !on) return null;
	setSuperRisoSessionOff(true);
	return f;
}

// ── lost context ──────────────────────────────────────────────────────────────
export const CONTEXT_GRACE_MS = 4000;
let lostTimer: ReturnType<typeof setTimeout> | null = null;
const pageHidden = () => typeof document !== 'undefined' && document.hidden;

/** The live engine's context was lost. Not a failure yet: see CONTEXT_GRACE_MS. `hidden`: tests. */
export function superRisoContextLost(hidden: () => boolean = pageHidden): void {
	if (lostTimer) return;
	const check = () => {
		// In the background the browser may be holding the context back: the count starts again.
		if (hidden()) { lostTimer = setTimeout(check, CONTEXT_GRACE_MS); return; }
		lostTimer = null;
		reportSuperRisoFailure('context', 'the WebGL context was lost and did not come back');
	};
	lostTimer = setTimeout(check, CONTEXT_GRACE_MS);
}

export function superRisoContextRestored(): void {
	if (lostTimer) clearTimeout(lostTimer);
	lostTimer = null;
}
