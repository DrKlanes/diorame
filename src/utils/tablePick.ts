// What a drawing takes to the table, on or off (v3.32.2): the viewer's three moving effects, and what lies under the drawing.
// How far apart its layers stand goes with it since v3.32.4. Chosen in the viewer's «Effects» or on the card before the camera, and sent along by «Ponerlo en la mesa» from a computer.

/** How far apart the layers can stand, times what the table's own depth is (TABLE_DEPTH): the four of the control on the table. */
export const SPREADS = [0.35, 1, 2, 3.2] as const;
export const USUAL_SPREAD = 1;

/** `spread`: one of SPREADS, the one it opens with. `marks`: what Diorame prints on the table, crop marks and logo; on iPhone and iPad, the spacing control with them (v3.32.3). */
export type TablePick = { grunge: boolean; wiggle: boolean; particles: boolean; shadow: boolean; marks: boolean; spread: number };
const KEYS = ['grunge', 'wiggle', 'particles', 'shadow', 'marks'] as const;

/** A choice that comes from another device, or null: what is not one is as if none had been sent. One from before v3.32.4 has no
 *  spread, and stands as it did. */
export function readTablePick(raw: unknown): TablePick | null {
	if (!raw || typeof raw !== 'object') return null;
	const p = raw as Record<string, unknown>;
	if (!KEYS.every(k => typeof p[k] === 'boolean')) return null;
	const spread = typeof p.spread === 'number' && p.spread in SPREADS ? p.spread : USUAL_SPREAD;
	return { grunge: p.grunge, wiggle: p.wiggle, particles: p.particles, shadow: p.shadow, marks: p.marks, spread } as TablePick;
}
