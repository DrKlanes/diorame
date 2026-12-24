// A piece with its holes as ONE closed line of points, which is all a Blob is: from the outer outline the line goes
// into each hole, round it, and comes back over its own steps. What goes there and back encloses nothing, so the hole is
// a real hole (nonzero cancels it) and nothing is drawn over the way. No eraser and no group: a hole cannot rub out what
// was on the layer, and it moves, bends and trembles with its letter (docs/importar-svg.md).
// The SVG export undoes it (canvas/holePaths.ts) and writes a compound path again.
import { anchorsOf, fitOutline, run, type Pt } from './fit';
import type { Piece, Poly } from './regions';

/** A hole and where it hangs: vertex `at` of its parent, vertex `childAt` of its own. */
type Hang = { at: number; child: number; childAt: number };

const vertex = (p: Poly, i: number): Pt => ({ x: p[i * 2], y: p[i * 2 + 1] });

/** For each outline, those that hang from it: each one from the nearest place already joined. */
function hangAll(piece: Piece, flatTol: number): Hang[][] {
	const hung: Hang[][] = piece.map(() => []);
	// Hundreds of holes (a halftone): all from the outer one, so that none hangs from a chain of others.
	const many = piece.length > 400;
	const places = piece.map((p, i) => anchorsOf(p, flatTol, many && i ? 4 : 24));
	const joined: { x: number; y: number; of: number; at: number }[] = [];
	const join = (of: number) => { for (const at of places[of]) joined.push({ ...vertex(piece[of], at), of, at }); };
	join(0);
	const rest = piece.map((_, i) => i).slice(1).sort((a, b) => piece[a][0] - piece[b][0]);
	for (const child of rest) {
		let best = Infinity, on = joined[0], childAt = places[child][0];
		for (const at of places[child]) {
			const x = piece[child][at * 2], y = piece[child][at * 2 + 1];
			for (const j of joined) {
				const d = (j.x - x) ** 2 + (j.y - y) ** 2;
				if (d < best) { best = d; on = j; childAt = at; }
			}
		}
		hung[on.of].push({ at: on.at, child, childAt });
		if (!many) join(child);
	}
	return hung;
}

/** The points of the Blob: first and last are the same place, as in a line drawn by hand and closed. */
export function outlinePoints(piece: Piece, flatTol: number, tol: number): Pt[] {
	const out: Pt[] = [];
	const twice = (p: Pt) => { out.push(p, p); };
	const hung = piece.length > 1 ? hangAll(piece, flatTol) : [[]];
	const emit = (of: number, startAt: number | null) => {
		const p = piece[of], root = startAt === null;
		const fixed = hung[of].map(h => h.at);
		if (!root) fixed.push(startAt);
		const spans = fitOutline(p, fixed, flatTol, tol);
		const first = root ? 0 : spans.findIndex(s => s.from === startAt);
		if (root) out.push(vertex(p, spans[0].from)); else twice(vertex(p, startAt));
		for (let k = 0; k < spans.length; k++) {
			const end = spans[(first + k + 1) % spans.length].from, v = vertex(p, end);
			out.push(...spans[(first + k) % spans.length].points);
			const here = hung[of].filter(h => h.at === end);
			twice(v);
			for (const h of here) {
				const way = run(v, vertex(piece[h.child], h.childAt));
				out.push(...way);
				emit(h.child, h.childAt);
				out.push(...way.reverse());
				twice(v);
			}
		}
		// The line ends where it began, once.
		if (root) out.pop();
	};
	emit(0, null);
	return out;
}

/** The outer outline goes first: the one with the largest box, which every hole is inside of. */
export function outerFirst(piece: Piece): Piece {
	let best = 0, size = -1;
	piece.forEach((p, i) => {
		let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
		for (let k = 0; k < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); y0 = Math.min(y0, p[k + 1]); y1 = Math.max(y1, p[k + 1]); }
		if ((x1 - x0) * (y1 - y0) > size) { size = (x1 - x0) * (y1 - y0); best = i; }
	});
	return best ? [piece[best], ...piece.filter((_, i) => i !== best)] : piece;
}
