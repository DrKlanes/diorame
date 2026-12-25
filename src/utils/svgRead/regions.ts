// Filled regions as polygons: the two fill rules, unions and cuts (Clipper2, exact on whole numbers), and which outlines
// belong to the same piece. A polygon is a flat list [x0, y0, x1, y1…], closed without repeating its first point.
import { Clipper64, ClipType, FillRule, PolyTree64, type Path64, type PolyPath64 } from 'clipper2-ts';

export type Poly = number[];
/** Outlines filled together with nonzero: an outer one with its holes, which turn the other way, or several that overlap. */
export type Piece = Poly[];
export type Box = [number, number, number, number];

/** Clipper works on whole numbers: thousandths of a unit of the drawing. */
export const GRID = 1000;

const toPath = (p: Poly): Path64 => {
	const out: Path64 = [];
	for (let i = 0; i < p.length; i += 2) out.push({ x: Math.round(p[i] * GRID), y: Math.round(p[i + 1] * GRID) });
	return out;
};

const fromPath = (p: Path64): Poly => {
	const out: Poly = [];
	for (const q of p) out.push(q.x / GRID, q.y / GRID);
	return out;
};

/** Every outer outline of the tree with its own holes; what lies inside a hole is a piece of its own. */
function pieces(tree: PolyPath64, out: Piece[]) {
	for (let i = 0; i < tree.count; i++) {
		const outer = tree.child(i);
		const piece: Piece = outer.poly ? [fromPath(outer.poly)] : [];
		for (let j = 0; j < outer.count; j++) {
			const hole = outer.child(j);
			if (hole.poly) piece.push(fromPath(hole.poly));
			pieces(hole, out);
		}
		if (piece.length) out.push(piece);
	}
}

function solve(type: ClipType, subject: Poly[], clip: Poly[] | null, rule: FillRule): Piece[] {
	const c = new Clipper64();
	c.addSubject(subject.map(toPath));
	if (clip) c.addClip(clip.map(toPath));
	const tree = new PolyTree64();
	c.execute(type, rule, tree);
	const out: Piece[] = [];
	pieces(tree, out);
	return out;
}

/** The region under its fill rule, with no outline crossing another. */
export const resolve = (polys: Poly[], evenodd: boolean): Piece[] => solve(ClipType.Union, polys, null, evenodd ? FillRule.EvenOdd : FillRule.NonZero);

/** What two regions share, both already resolved. */
export const intersect = (a: Piece[], b: Piece[]): Piece[] => solve(ClipType.Intersection, a.flat(), b.flat(), FillRule.NonZero);

export function boxOf(polys: readonly Poly[]): Box {
	const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
	for (const p of polys) {
		for (let i = 0; i < p.length; i += 2) {
			if (p[i] < b[0]) b[0] = p[i];
			if (p[i] > b[2]) b[2] = p[i];
			if (p[i + 1] < b[1]) b[1] = p[i + 1];
			if (p[i + 1] > b[3]) b[3] = p[i + 1];
		}
	}
	return b;
}

export const overlap = (a: Box, b: Box): boolean => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/** Winding number of the outlines around a point. */
export function windingAt(polys: readonly Poly[], x: number, y: number): number {
	let w = 0;
	for (const p of polys) {
		let ax = p[p.length - 2], ay = p[p.length - 1];
		for (let i = 0; i < p.length; i += 2) {
			const bx = p[i], by = p[i + 1];
			if (ay <= y !== by <= y) {
				const cross = (bx - ax) * (y - ay) - (x - ax) * (by - ay);
				if (by > ay ? cross > 0 : cross < 0) w += by > ay ? 1 : -1;
			}
			ax = bx; ay = by;
		}
	}
	return w;
}

/** An axis-aligned rectangle (every frame an app exports as a clip): what lies inside its box needs no cutting. */
export function asRect(piece: Piece[]): Box | null {
	if (piece.length !== 1 || piece[0].length !== 1 || piece[0][0].length !== 8) return null;
	const p = piece[0][0], b = boxOf([p]);
	for (let i = 0; i < 8; i += 2) {
		if (Math.min(Math.abs(p[i] - b[0]), Math.abs(p[i] - b[2])) > 0.002 || Math.min(Math.abs(p[i + 1] - b[1]), Math.abs(p[i + 1] - b[3])) > 0.002) return null;
	}
	return b;
}

/** Which of n things go together. */
export function links(n: number) {
	const root = Array.from({ length: n }, (_, i) => i);
	const find = (i: number): number => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
	return { find, join: (a: number, b: number) => { root[find(a)] = find(b); } };
}

/** A vertex as one number, on the grid of Clipper, which gives back the vertices it was given. */
const spot = (p: Poly, i: number) => Math.round(p[i] * GRID) * 2 ** 27 + Math.round(p[i + 1] * GRID);

/**
 * Tells in which of the pieces they were united into lies each outline, all of them if it is in several, and which pieces
 * touch at a vertex. An outline is never in two that are apart: all along it there is ink on one side or the other.
 * False: one was not found.
 */
export function tie(outlines: readonly Poly[], pieces: readonly Piece[], lies: (outline: number, piece: number) => void, touch: (a: number, b: number) => void): boolean {
	const at = new Map<number, number>();
	pieces.forEach((piece, k) => {
		for (const p of piece) {
			for (let i = 0; i < p.length; i += 2) {
				const key = spot(p, i), was = at.get(key);
				if (was === undefined) at.set(key, k); else if (was !== k) touch(was, k);
			}
		}
	});
	let boxes: Box[] | null = null, all = true;
	outlines.forEach((p, n) => {
		let last = -1;
		for (let i = 0; i < p.length; i += 2) {
			const k = at.get(spot(p, i));
			if (k !== undefined && k !== last) lies(n, last = k);
		}
		if (last >= 0) return;
		// Covered by others: none of its vertices is left on an edge.
		boxes ??= pieces.map(boxOf);
		const own = boxOf([p]), k = pieces.findIndex((piece, j) => overlap(own, boxes![j]) && windingAt(piece, p[0], p[1]) !== 0);
		if (k < 0) all = false; else lies(n, k);
	});
	return all;
}

/**
 * Outlines whose boxes touch and their ink may not: the A and the V of a word, an italic. Clipper tells which are apart,
 * and they keep the points they had. With any doubt, they stay together.
 */
function untangle(piece: Piece): Piece[] {
	const parts = resolve(piece, false), n = piece.length;
	if (parts.length < 2) return [piece];
	const link = links(n + parts.length);
	if (!tie(piece, parts, (i, k) => link.join(i, n + k), (j, k) => link.join(n + j, n + k))) return [piece];
	return gather(piece, link.find);
}

function gather(polys: Poly[], find: (i: number) => number): Piece[] {
	const out = new Map<number, Piece>();
	polys.forEach((p, i) => {
		const r = find(i);
		const list = out.get(r);
		if (list) list.push(p); else out.set(r, [p]);
	});
	return [...out.values()];
}

/**
 * A nonzero fill as it comes, split into its separate pieces: the letters of a word exported as one path. Nothing is
 * recomputed, so every point of the file stays where it was. `loose`: only those whose boxes do not touch.
 */
export function splitApart(polys: Poly[], loose = false): Piece[] {
	if (polys.length < 2) return polys.length ? [polys] : [];
	const boxes = polys.map(p => boxOf([p]));
	const { find, join } = links(polys.length);
	// Swept by their left side: each is only compared with those still open.
	const order = polys.map((_, i) => i).sort((a, b) => boxes[a][0] - boxes[b][0]);
	let open: number[] = [];
	for (const i of order) {
		open = open.filter(j => boxes[j][2] >= boxes[i][0]);
		for (const j of open) if (overlap(boxes[i], boxes[j])) join(i, j);
		open.push(i);
	}
	const whole = gather(polys, find);
	return loose ? whole : whole.flatMap(p => (p.length > 1 ? untangle(p) : [p]));
}
