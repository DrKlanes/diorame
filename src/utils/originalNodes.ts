// The path an imported shape had in its file, with its nodes and handles, kept next to the points it is painted with: what
// copying and exporting to SVG write while the shape is still that one (docs/nodos-originales.md).
//
// Nothing that edits a drawing knows about it. It is written once, on importing, and never touched again: what the shape
// has been through is worked out from its points when it goes out. If one single move, turn, scale or mirror takes every
// point it came in with to where it is now, the same one takes its nodes; if not, there are no nodes to give.
import type { Point, Shape, ShapeNodes } from '../types/strataTypes';
import type { Curve } from './svgRead/pathData';

/** The points come in rounded to cents (state/shapeLayers.ts), so where they were is a whole number that comes back exact. */
const CENTS = 100;
const mix = (h: number, v: number): number => {
	h = Math.imul(h ^ v, 0x5bd1e995);
	return h ^ (h >>> 15);
};
/** Tells apart any two outlines, and any two paths, for one that was written with the other. */
function sumOf(d: string, n: number, centsAt: (i: number) => [number, number]): number {
	let h = mix(0x9747b28c, n);
	for (let i = 0; i < n; i++) { const [x, y] = centsAt(i); h = mix(mix(h, x), y); }
	for (let i = 0; i < d.length; i++) h = mix(h, d.charCodeAt(i));
	return h >>> 0;
}

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
/** The place of the largest value. */
const largest = (points: readonly Point[], of: (p: Point) => number): number =>
	points.reduce((best, p, i) => (of(p) > of(points[best]) ? i : best), 0);

const num = (v: number) => String(Math.round(v * 1000) / 1000 || 0);

/** Path data of the curves, without the steps that add a node on top of another: a side of no length, and the side back to
 *  the start of a closed outline, which closing it already draws. */
function pathOf(curves: readonly Curve[], place: (x: number, y: number) => string): string {
	let d = '';
	for (const { xy, kinds, closed } of curves) {
		const first = place(xy[0], xy[1]);
		let at = first, i = 2;
		d += 'M' + first;
		kinds.forEach((kind, k) => {
			const to = place(xy[i + (kind ? 4 : 0)], xy[i + (kind ? 5 : 1)]);
			if (kind) d += `C${place(xy[i], xy[i + 1])} ${place(xy[i + 2], xy[i + 3])} ${to}`;
			else if (to !== at && !(closed && to === first && k === kinds.length - 1)) d += 'L' + to;
			at = to;
			i += kind ? 6 : 2;
		});
		if (closed) d += 'Z';
	}
	return d;
}

/** The curves of a path written by `pathOf`; null if it is anything else. */
function curvesOf(d: string): Curve[] | null {
	const out: Curve[] = [];
	let read = 0;
	for (const [all, letter, text] of d.matchAll(/([MLCZ])([-\d. ]*)/g)) {
		read += all.length;
		const c = out[out.length - 1], v = letter === 'Z' ? [] : text.split(' ').map(Number);
		if (v.length !== { M: 2, L: 2, C: 6, Z: 0 }[letter] || !v.every(Number.isFinite) || (letter !== 'M' && !c)) return null;
		if (letter === 'M') out.push({ xy: v, kinds: [], closed: false });
		else if (letter === 'Z') c.closed = true;
		else { c.xy.push(...v); c.kinds.push(letter === 'C' ? 1 : 0); }
	}
	return out.length && read === d.length ? out : null;
}

/** What a shape that comes in keeps of its file: `curves` where its `points` are, but for `k`, the scale of its layer. */
export function keepNodes(curves: readonly Curve[], k: number, points: readonly Point[]): ShapeNodes | null {
	const d = pathOf(curves, (x, y) => `${num(x * k)} ${num(y * k)}`);
	const a = points[0];
	const b = largest(points, p => Math.hypot(p.x - a.x, p.y - a.y));
	const c = largest(points, p => Math.abs(cross(a, points[b], p)));
	if (!cross(a, points[b], points[c])) return null;
	return {
		d,
		at: [0, b, c].flatMap(i => [i, points[i].x, points[i].y]),
		sum: sumOf(d, points.length, i => [Math.round(points[i].x * CENTS), Math.round(points[i].y * CENTS)]),
	};
}

/**
 * The original path where the shape is now, `scale` times larger and moved by (ox, oy); null if the shape never had one or
 * is no longer that one. Three of its points say what it has been through, and all of them must agree.
 */
export function nodesPath({ points, nodes }: Shape, scale: number, ox: number, oy: number): string | null {
	const curves = nodes && curvesOf(nodes.d);
	if (!curves) return null;
	const was = [0, 3, 6].map(i => ({ x: nodes.at[i + 1], y: nodes.at[i + 2] })), now = [0, 3, 6].map(i => points[nodes.at[i]]);
	if (!now.every(Boolean)) return null;
	const [p, q] = [was, now].map(([a, b, c]) => ({ a, ux: b.x - a.x, uy: b.y - a.y, vx: c.x - a.x, vy: c.y - a.y, area: cross(a, b, c) }));
	if (!p.area || !q.area) return null;
	type Three = typeof p;
	// Where a place of one of the two is in the other.
	const taken = (from: Three, to: Three, x: number, y: number): [number, number] => {
		const dx = x - from.a.x, dy = y - from.a.y;
		const s = (dx * from.vy - dy * from.vx) / from.area, t = (dy * from.ux - dx * from.uy) / from.area;
		return [to.a.x + s * to.ux + t * to.vx, to.a.y + s * to.uy + t * to.vy];
	};
	const cameFrom = (i: number): [number, number] => {
		const [x, y] = taken(q, p, points[i].x, points[i].y);
		return [Math.round(x * CENTS), Math.round(y * CENTS)];
	};
	if (sumOf(nodes.d, points.length, cameFrom) !== nodes.sum) return null;
	return pathOf(curves, (x, y) => {
		const [nx, ny] = taken(p, q, x, y);
		return `${num(nx * scale + ox)},${num(ny * scale + oy)}`;
	});
}

/** What a file may say about it. The path is read again, number by number, before any of it is written. */
export const isShapeNodes = (v: any): v is ShapeNodes => !!v && typeof v.d === 'string' && Number.isFinite(v.sum)
	&& Array.isArray(v.at) && v.at.length === 9 && v.at.every(Number.isFinite);
