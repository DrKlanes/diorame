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

/**
 * A nonzero fill as it comes, split into the pieces whose boxes do not touch: the letters of a word exported as one
 * path. Nothing is recomputed, so every point of the file stays where it was.
 */
export function splitApart(polys: Poly[]): Piece[] {
	if (polys.length < 2) return polys.length ? [polys] : [];
	const boxes = polys.map(p => boxOf([p]));
	const root = polys.map((_, i) => i);
	const find = (i: number): number => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
	// Swept by their left side: each is only compared with those still open.
	const order = polys.map((_, i) => i).sort((a, b) => boxes[a][0] - boxes[b][0]);
	let open: number[] = [];
	for (const i of order) {
		open = open.filter(j => boxes[j][2] >= boxes[i][0]);
		for (const j of open) if (overlap(boxes[i], boxes[j])) root[find(i)] = find(j);
		open.push(i);
	}
	const out = new Map<number, Piece>();
	polys.forEach((p, i) => {
		const r = find(i);
		const list = out.get(r);
		if (list) list.push(p); else out.set(r, [p]);
	});
	return [...out.values()];
}
