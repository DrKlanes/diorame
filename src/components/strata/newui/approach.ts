// Whether the hand that has just lifted from a stroke is going for a piece of the interface, or only for the next stroke. Pure
// numbers; what it brings back, in zones.ts.
export type Spot = { x: number; y: number; at: number };
type Inside = (x: number, y: number) => boolean;

/** A stroke that began or ended this near a piece is being drawn beside it: coming back there is not going for it. */
const BESIDE = 90;
/** How far ahead of the pointer to look: ms at the speed it goes, and px at most (less than BESIDE: the hand on its way to a stroke
 *  like the last one never gets there). Between two moves further apart than this there is no speed. */
const AHEAD_MS = 110, AHEAD = 60, STALE_MS = 80;

const beside = (inside: Inside, { x, y }: Spot) => inside(x, y)
	|| [BESIDE, BESIDE / 2].some(d => Array.from({ length: 12 }, (_, i) => i * Math.PI / 6).some(a => inside(x + Math.cos(a) * d, y + Math.sin(a) * d)));

/** `inside`: the piece at rest. `ends`: where the last stroke began and ended. `before`: the previous place of the pointer in the air. */
export function goingFor(inside: Inside, now: Spot, before: Spot | null, ends: readonly Spot[]): boolean {
	let { x, y } = now;
	if (!inside(x, y)) {
		const dt = before ? now.at - before.at : 0;
		if (!before || dt <= 0 || dt > STALE_MS) return false;
		const dx = (now.x - before.x) / dt * AHEAD_MS, dy = (now.y - before.y) / dt * AHEAD_MS, k = Math.min(1, AHEAD / (Math.hypot(dx, dy) || 1));
		x += dx * k; y += dy * k;
		if (!inside(x, y)) return false;
	}
	return !ends.some(end => beside(inside, end));
}
