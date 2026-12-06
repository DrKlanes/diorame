// Super Riso — «Preparing the technique» (Lab v23.31). Tiny and free of WebGL (like xeroxPalette.ts), so the UI imports it statically.
// The first time a technique is used in a browser its programs are compiled cold (the marker's FS_XCOLOR_M alone takes seconds on Direct3D).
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

/** Lab v23.41: Fotocopia's medium as the engine numbers it (XeroxEngineParams.hand: 0 B/W, 1 marker, 2 watercolour). Each has its
 *  own programs (Engine.ready compiles only those), so changing the medium can be a «preparing» wait too, the first time. */
export const handOf = (s: SuperRisoSettings): number => s.technique !== 'xerox' ? 0 : s.xerox?.hand === 'marker' ? 1 : s.xerox?.hand === 'water' ? 2 : 0;

/** Engine side (applySuperRiso, live frames only): is the technique ready? Publishes the answer when it changes. */
export function techReady(eng: Engine, s: SuperRisoSettings, ...modes: RenderOpts[]): boolean {
	const ok = eng.ready(s.technique, handOf(s), ...modes);
	if (preparing !== !ok) { preparing = !ok; listeners.forEach(cb => cb()); }
	return ok;
}
