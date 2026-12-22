// What a drawing takes to the table, on or off (v3.32.2): the viewer's three moving effects, and what lies under the drawing.
// Chosen in the viewer's «Effects» or on the card before the camera, and sent along by «Ponerlo en la mesa» from a computer.

/** `marks`: what Diorame prints on the table, crop marks and logo; on iPhone and iPad, the spacing control with them (v3.32.3). */
export type TablePick = { grunge: boolean; wiggle: boolean; particles: boolean; shadow: boolean; marks: boolean };
const KEYS = ['grunge', 'wiggle', 'particles', 'shadow', 'marks'] as const;

/** A choice that comes from another device, or null: what is not one is as if none had been sent. */
export function readTablePick(raw: unknown): TablePick | null {
	if (!raw || typeof raw !== 'object') return null;
	const p = raw as Record<string, unknown>;
	return KEYS.every(k => typeof p[k] === 'boolean') ? { grunge: p.grunge, wiggle: p.wiggle, particles: p.particles, shadow: p.shadow, marks: p.marks } as TablePick : null;
}
