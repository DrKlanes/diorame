// Super Riso — «Preparing the technique» (Lab v23.31). Tiny and free of WebGL (like xeroxPalette.ts), so the UI imports it statically.
// The first time a technique is used in a browser its programs are compiled cold (FS_XCOLOR alone takes seconds on Direct3D).
// While Engine.ready(tech) is false, applySuperRiso paints the live frame WITHOUT the effect instead of blocking the page, and the
// UI shows the notice (fx/SuperRisoPreparing.tsx). Exports never take this path: their own engine waits for the compile.
// React: useSyncExternalStore(subscribeSuperRisoPreparing, isSuperRisoPreparing).

import type { Engine, RenderOpts } from './engine';
import type { SuperRisoSettings } from '../../../../types/strataTypes';

let preparing = false;
const listeners = new Set<() => void>();

export const isSuperRisoPreparing = (): boolean => preparing;

export function subscribeSuperRisoPreparing(cb: () => void): () => void {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

/** The engine failed (failure.ts): nothing is being prepared any more. */
export function resetSuperRisoPreparing(): void {
	if (preparing) { preparing = false; listeners.forEach(cb => cb()); }
}

/** Engine side (applySuperRiso, live frames only): is the technique ready? Publishes the answer when it changes. */
export function techReady(eng: Engine, s: SuperRisoSettings, ...modes: RenderOpts[]): boolean {
	const ok = eng.ready(s.technique, ...modes);
	if (preparing !== !ok) { preparing = !ok; listeners.forEach(cb => cb()); }
	return ok;
}
