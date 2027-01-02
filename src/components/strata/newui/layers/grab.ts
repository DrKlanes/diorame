// Which sheet of the larger view a hand goes for. A press and a pull are not asked the same: pressing chooses what is seen under the point, and
// pulling takes the layer already chosen, from anywhere on its sheet, whatever lies over it there; outside it, what is seen. Pure numbers.
import { railY, sheetMatrix, type Tower } from './geometry';

/** How opaque each layer is, in few px: enough to know what is under a point. */
export type Mask = { w: number; h: number; alpha: ArrayLike<number> };
export type Target = { layer: number; position: number; hidden: boolean; mask: Mask | null };
export type By = 'touch' | 'pen' | 'mouse';
/** What a press would choose and what a pull would take, or nobody. */
export type Grab = { tap: number | null; drag: number | null };

/** Knobs, in px of the screen. `fine`: how far from something thin or small that is painted it is still that; `edge`: how far outside a sheet it is
 *  still that sheet, `own`: the same for the one already chosen; `mark`: how far from a mark of the rail. */
const HAND: Record<By, { fine: number; edge: number; own: number; mark: number }> = {
	touch: { fine: 9, edge: 14, own: 8, mark: 24 },
	pen: { fine: 5, edge: 8, own: 5, mark: 18 },
	mouse: { fine: 3, edge: 5, own: 3, mark: 16 },
};
/** How far to the sides the marks are taken, and up to where the one of a layer already chosen is its own, with others closer to the point. */
const BESIDE = 22, OWN = 14;
/** From here on it is painted (0 to 255). */
const INK = 30;
/** Something is fine when it fills less than this of what there is around it, this far (px). */
const FINE = { fills: .34, around: 14 };

/** From the view to the px of a sheet. */
function into(G: Tower, position: number): (x: number, y: number) => [number, number] {
	const [a, b, c, d, e, f] = sheetMatrix(G, position), D = a * d - b * c;
	return (x, y) => [(d * (x - e) - c * (y - f)) / D, (a * (y - f) - b * (x - e)) / D];
}
/** How far a point is from a sheet, on the screen: 0 on it. */
function awayFrom(G: Tower, position: number, x: number, y: number): number {
	const [u, v] = into(G, position)(x, y), { a, b, c, d, w, h } = G;
	if (u >= 0 && v >= 0 && u <= w && v <= h) return 0;
	// To each of its four sides, as they are seen.
	const side = (u0: number, v0: number, du: number, dv: number) => {
		const px = a * (u - u0) + c * (v - v0), py = b * (u - u0) + d * (v - v0), sx = a * du + c * dv, sy = b * du + d * dv;
		const t = Math.min(1, Math.max(0, (px * sx + py * sy) / (sx * sx + sy * sy)));
		return Math.hypot(px - t * sx, py - t * sy);
	};
	return Math.min(side(0, 0, w, 0), side(0, h, w, 0), side(0, 0, 0, h), side(w, 0, 0, h));
}

/** The points around another, the nearest ones first, every two px. */
const rings = new Map<number, [number, number, number][]>();
function around(r: number): [number, number, number][] {
	let all = rings.get(r);
	if (!all) {
		all = [];
		for (let y = -r; y <= r; y += 2) for (let x = -r; x <= r; x += 2) { const far = Math.hypot(x, y); if (far <= r) all.push([x, y, far]); }
		all.sort((p, q) => p[2] - q[2]);
		rings.set(r, all);
	}
	return all;
}

function tapOf(G: Tower, sheets: readonly Target[], x: number, y: number, by: By): number | null {
	const hand = HAND[by], front = [...sheets].reverse();
	const inkOf = ({ mask, position }: Target) => {
		const to = into(G, position);
		return (px: number, py: number) => {
			const [u, v] = to(px, py);
			return !!mask && u >= 0 && v >= 0 && u < G.w && v < G.h && mask.alpha[Math.floor(v / G.h * mask.h) * mask.w + Math.floor(u / G.w * mask.w)] > INK;
		};
	};
	let near: { layer: number; far: number } | null = null;
	for (const s of front) {
		if (s.hidden || !s.mask) continue;
		const ink = inkOf(s);
		if (ink(x, y)) return near?.layer ?? s.layer;
		const at = around(hand.fine).find(([dx, dy]) => ink(x + dx, y + dy));
		if (!at || (near && near.far <= at[2])) continue;
		const [dx, dy, far] = at, all = around(FINE.around);
		// Something large needs no help, and its edge is not in the way of what is seen beside it.
		if (all.filter(([ax, ay]) => ink(x + dx + ax, y + dy + ay)).length < FINE.fills * all.length) near = { layer: s.layer, far };
	}
	if (near) return near.layer;
	const on = front.filter(s => awayFrom(G, s.position, x, y) === 0);
	// Faint, but there: a layer that is put out is taken by what is drawn on it, and by its paper only where there is no other.
	const any = on.find(s => s.hidden && inkOf(s)(x, y)) ?? on.find(s => !s.hidden) ?? on[0];
	if (any) return any.layer;
	let least = hand.edge, layer: number | null = null;
	for (const s of front) { const far = awayFrom(G, s.position, x, y); if (far < least) { least = far; layer = s.layer; } }
	return layer;
}

/** `chosen`: the layer that is chosen, or all of them if they are several; nobody while an animation plays. */
export function grabAt(G: Tower, sheets: readonly Target[], chosen: readonly number[], x: number, y: number, by: By): Grab {
	const own = [...sheets].reverse().filter(s => chosen.includes(s.layer));
	if (Math.abs(x - G.rail) < BESIDE) {
		const far = (s: Target) => Math.abs(railY(G, s.position) - y), nearest = (all: readonly Target[]) => all.reduce<Target | null>((best, s) => (best && far(best) <= far(s) ? best : s), null);
		const mark = nearest(sheets), mine = nearest(own);
		if (mark && far(mark) < HAND[by].mark) return { tap: mark.layer, drag: mine && far(mine) < OWN ? mine.layer : mark.layer };
	}
	const tap = tapOf(G, sheets, x, y, by);
	if (tap !== null && chosen.includes(tap)) return { tap, drag: tap };
	const mine = own.find(s => awayFrom(G, s.position, x, y) < HAND[by].own);
	return { tap, drag: mine ? mine.layer : tap };
}
