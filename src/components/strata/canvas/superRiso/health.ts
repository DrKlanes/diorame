// Super Riso — the live engine's context watch (lazy chunk side). Out of applySuperRiso.ts (v3.27.4), which is at its size limit.
// A canvas can be replaced (recreateEngine): a listener of a stale canvas does nothing.

import type { GLCanvas } from './engine';
import { superRisoContextLost, superRisoContextRestored } from './failure';

/**
 * @param current  the engine's canvas now
 * @param onChange lost → frames go out without Super Riso and the engine is dropped; restored → it is recreated
 */
export function watchContext(c: GLCanvas, current: () => GLCanvas, onChange: (lost: boolean) => void): void {
	c.addEventListener('webglcontextlost', (e) => {
		e.preventDefault();
		if (c !== current()) return;
		onChange(true);
		console.warn('[SuperRiso] WebGL context lost — frames go out without Super Riso');
		// Said to the user only if it does not come back (failure.ts).
		superRisoContextLost();
	});
	c.addEventListener('webglcontextrestored', () => {
		if (c !== current()) return;
		onChange(false);
		superRisoContextRestored();
		console.warn('[SuperRiso] WebGL context restored — engine will be recreated');
	});
}
