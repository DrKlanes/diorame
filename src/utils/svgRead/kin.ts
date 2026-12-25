// Which pieces of one element move together in the Wiggle of CINEMA. Each one on its own, except those that would come
// apart: a stroke goes with what it surrounds, both edges of an outlined «o» with each other, and a dot with its «i».
import { boxOf, links, tie, type Piece, type Poly } from './regions';

/** What some curves of an element made: `of` tells the curve each outline came from, before they were united into pieces. */
export type Drawn = { pieces: Piece[]; outlines: Poly[]; of: number[] };

/** A path with more pieces than this is a texture, not lettering. */
const LETTERS = 1000;

/**
 * A dot over its letter, or an accent: a small piece right above another, with nothing its size beside it (that would be
 * a line of small print). Measured on 27 typefaces: docs/pulido-cine.md.
 */
function dots(pieces: readonly Piece[], join: (dot: number, letter: number) => void) {
	if (pieces.length < 2 || pieces.length > LETTERS) return;
	const boxes = pieces.map(boxOf);
	boxes.forEach((d, i) => {
		const h = d[3] - d[1], x = (d[0] + d[2]) / 2;
		let under = -1;
		boxes.forEach((b, k) => { if (k !== i && x >= b[0] && x <= b[2] && b[1] >= d[3] && (under < 0 || b[1] < boxes[under][1])) under = k; });
		if (under < 0 || boxes[under][1] - d[3] > 1.5 * h || h > 0.45 * (boxes[under][3] - boxes[under][1])) return;
		const beside = boxes.some((b, k) => k !== i && b[3] - b[1] < 2 * h && b[1] < d[3] && b[3] > d[1] && b[0] < d[2] + h && b[2] > d[0] - h);
		if (!beside) join(i, under);
	});
}

/** For the pieces of the inside and of the line of an element, the number of the group each moves with. */
export function kinOf(curves: number, inside: Drawn | null, line: Drawn | null): { inside: number[]; line: number[]; size: number } {
	const a = inside?.pieces.length ?? 0, b = line?.pieces.length ?? 0;
	if (curves < 2) return { inside: Array<number>(a).fill(0), line: Array<number>(b).fill(0), size: 1 };
	const link = links(curves + a + b);
	if (inside) {
		tie(inside.outlines, inside.pieces, (i, k) => link.join(inside.of[i], curves + k), (j, k) => link.join(curves + j, curves + k));
		dots(inside.pieces, (i, k) => link.join(curves + i, curves + k));
	}
	if (line) tie(line.outlines, line.pieces, (i, k) => link.join(line.of[i], curves + a + k), (j, k) => link.join(curves + a + j, curves + a + k));
	const groups = (n: number, from: number) => Array.from({ length: n }, (_, k) => link.find(from + k));
	return { inside: groups(a, curves), line: groups(b, curves + a), size: curves + a + b };
}
