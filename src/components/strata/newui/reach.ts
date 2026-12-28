// How the hand of the gradient follows the Pencil from the loaded colour, which is beside the corner of the screen. It moves by
// what the Pencil moves, never to where the Pencil is, so it does not jump; and towards an edge that is near it moves more, just
// enough to be at the rim of the dial when the Pencil gets there: every direction, at full intensity, without leaving the screen.

/** How much the hand moves per px where there is room, and what the Pencil keeps clear of the edge of the screen. */
const FASTER = 1.3, MARGIN = 10;
/** A little past the rim. */
const PAST = 3;

/** One axis. `hand`: from the centre of the dial. `at`: where the Pencil was; `size`: of the screen. */
function gain(hand: number, at: number, size: number, rim: number): number {
	const after = (rim + PAST - hand) / Math.max(.25, size - MARGIN - at), before = (rim + PAST + hand) / Math.max(.25, at - MARGIN);
	return Math.max(FASTER, after, before);
}

export type Point = { x: number; y: number };

/** The hand after the Pencil goes from `from` to `to`. Each axis stops a little past the rim, on its own: with the Pencil in the very
 *  corner, sliding along either edge still goes round. What the Pencil goes on beyond that is not owed on the way back. */
export function follow(hand: Point, from: Point, to: Point, screen: { width: number; height: number }, rim: number): Point {
	const stop = (v: number) => Math.min(rim + PAST, Math.max(-rim - PAST, v));
	return {
		x: stop(hand.x + (to.x - from.x) * gain(hand.x, from.x, screen.width, rim)),
		y: stop(hand.y + (to.y - from.y) * gain(hand.y, from.y, screen.height, rim)),
	};
}

/** Where it is seen: inside the dial. */
export function within({ x, y }: Point, rim: number): Point {
	const over = Math.max(1, Math.hypot(x, y) / rim);
	return { x: x / over, y: y / over };
}
