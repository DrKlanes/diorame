// What a drawing takes to the table, on or off: the viewer's three moving effects, «Tinta viva», and what lies under the drawing.
// How far apart its layers stand goes with it. Chosen in the viewer's «Effects» or on the card before the camera, and sent along by «Ponerlo en la mesa» from a computer.

/** How far apart the layers can stand, times what the table's own depth is (TABLE_DEPTH): the four of the control on the table. */
export const SPREADS = [0.35, 1, 2, 3.2] as const;
export const USUAL_SPREAD = 1;

/** `spread`: one of SPREADS, the one it opens with. `marks`: what Diorame prints on the table, crop marks and logo; on iPhone and iPad, the spacing control with them.
 *  `ink`: «Tinta viva»; absent in a choice from before it could be made: as the drawing has it. */
export type TablePick = { grunge: boolean; wiggle: boolean; particles: boolean; ink?: boolean; shadow: boolean; marks: boolean; spread: number };
const KEYS = ['grunge', 'wiggle', 'particles', 'shadow', 'marks'] as const;

/** A choice that comes from another device, or null: what is not one is as if none had been sent. One from before v3.32.4 has no
 *  spread, and stands as it did. */
export function readTablePick(raw: unknown): TablePick | null {
	if (!raw || typeof raw !== 'object') return null;
	const p = raw as Record<string, unknown>;
	if (!KEYS.every(k => typeof p[k] === 'boolean')) return null;
	const spread = typeof p.spread === 'number' && p.spread in SPREADS ? p.spread : USUAL_SPREAD;
	return { grunge: p.grunge, wiggle: p.wiggle, particles: p.particles, ...(typeof p.ink === 'boolean' && { ink: p.ink }), shadow: p.shadow, marks: p.marks, spread } as TablePick;
}

/** What lies under the drawing: it is the table's, not the drawing's nor the viewer's, so the device keeps the last one chosen
 * . What a computer sent wins for that drawing and is not kept. */
export type UnderPick = Pick<TablePick, 'shadow' | 'marks' | 'spread'>;
const UNDER: UnderPick = { shadow: true, marks: true, spread: USUAL_SPREAD }, MEMORY = 'diorame-table';
export function rememberedUnder(): UnderPick {
	try {
		const p = readTablePick({ grunge: false, wiggle: false, particles: false, ...UNDER, ...JSON.parse(localStorage.getItem(MEMORY) ?? '{}') });
		return p ? { shadow: p.shadow, marks: p.marks, spread: p.spread } : UNDER;
	} catch { return UNDER; }
}
/** Keeps only what was changed: the rest may have come with somebody else's drawing. */
export function rememberUnder(from: UnderPick, to: UnderPick): void {
	const changed = Object.entries(to).filter(([k, v]) => from[k as keyof UnderPick] !== v);
	try { if (changed.length) localStorage.setItem(MEMORY, JSON.stringify({ ...rememberedUnder(), ...Object.fromEntries(changed) })); } catch { /* not remembered */ }
}
