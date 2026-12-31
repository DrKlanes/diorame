// Taking an eraser out of a piece of the SVG, and making sure of it. paper.js can lose part of the answer without a word: a letter that
// an eraser only crosses came back empty (svg-diff T23), or as one crumb of itself (E11). So the answer is weighed: what is left and what
// was taken have to add up to the piece. When they do not, once more with both turned a hair (to move them does not help: the failure
// follows the geometry, not the place), and turned back. It takes a piece whose area is its own: solidGlyph sees to it with letters.

/** How much each try is turned (degrees). */
const TURNS = [0, 0.05, -0.08, 0.13];

const areaOf = (item: paper.PathItem) => Math.abs((item as paper.Path).area);
/** Units² that can be missing: less than the smallest piece that is kept (MIN_CRUMB_AREA), and what rounding takes from a large one. */
const slack = (area: number) => 2 + area * 1e-4;

/** What is left of the piece, possibly nothing. Null: it could not be done, and the caller masks the piece and counts it. A letter may fall back, never vanish. */
export function eraseFrom(piece: paper.PathItem, eraser: paper.PathItem): paper.PathItem | null {
	const whole = areaOf(piece), centre = piece.bounds.center;
	for (const turn of TURNS) {
		const [a, b] = turn ? [piece, eraser].map(item => { const copy = item.clone({ insert: false }) as paper.PathItem; copy.rotate(turn, centre); return copy; }) : [piece, eraser];
		const left = a.subtract(b, { insert: false }) as paper.PathItem, taken = a.intersect(b, { insert: false }) as paper.PathItem;
		if (Math.abs(areaOf(left) + areaOf(taken) - whole) > slack(whole)) continue;
		if (turn) left.rotate(-turn, centre);
		return left;
	}
	return null;
}
