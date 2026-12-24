// «Tinta viva» (docs/tinta-viva.md): the thick and thin of an Ink stroke walk along its line, in the direction it was
// drawn. Only arithmetic here, no canvas and no state: the frame side (cache, clock, what is too thin or out of frame)
// is livingInkFrame.ts.
//
// While the effect is on the outline is BUILT, whole and smooth, from the line the hand drew (`originalPoints`): that
// line densified and smoothed is the axis, which does not move, and each edge is the axis plus or minus the moving
// half width of its side. Nothing of the stored outline is used: the grain generateInkStroke gives its edge (the sway
// of its spine) read as a tremor once the widths moved, so with the effect on the stroke goes from rough to smooth, on
// purpose (Moisés, 23 Dec 2026; the sample `muestra-sin-grano.html`, upper canvas). generateInkStroke is untouched.
import type { Point, Shape } from '../../../types/strataTypes';
import { inkSeedFor } from '../../../utils/strokeGenerators';

/** Points of each round cap. */
export const INK_CAP = 12;
/** Advance per second, in thicknesses of the stroke: 1.3 in the scale of the sample's speed slider (1.7 until Moisés asked for it a little slower, 24 Dec 2026). */
export const INK_SPEED = 1.3 * 2.2;
/** Neither side ever gets thinner than this share of the thickness: the stroke never breaks. */
const MIN_HALF = 0.035;
/** On the inner side of a bend the edge stays inside this share of the bend's radius: it never crosses itself. */
const BEND = 0.85;
/** Points on each side the bend is measured over. */
const BEND_SPAN = 4;
/** Passes of smoothing (weight 0.3) that turn the densified line into the axis. */
const AXIS_PASSES = 6;
/** How far a stroke's speed strays from its layer's. */
const STROKE_DRIFT = 0.12;

/** Speed of each layer against the normal one: fixed, between 0.7 and 1.3, and no two neighbours alike. */
export const LAYER_SPEED: readonly number[] = [1, 0.74, 1.24, 0.86, 1.3, 0.7, 1.12, 0.8, 1.18, 0.92];

const CAP_COS: readonly number[] = Array.from({ length: INK_CAP }, (_, j) => Math.cos(Math.PI * (j + 1) / (INK_CAP + 1)));
const CAP_SIN: readonly number[] = Array.from({ length: INK_CAP }, (_, j) => Math.sin(Math.PI * (j + 1) / (INK_CAP + 1)));

// The noise of generateInkStroke, expression for expression (its helpers are private to the protected file); its
// smoothNoise is walkNoise below.
const hashU32 = (n: number): number => {
	n = (n + 0x9e3779b9) | 0;
	n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
	n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
	return (n ^ (n >>> 16)) >>> 0;
};
const noise2 = (seed: number, i: number): number => (hashU32(seed ^ (i * 2654435761)) / 0xffffffff) * 2 - 1;

// smoothNoise for a run of points that advances little by little: the two values of a cell are kept while the points
// stay in it (a stroke has many points per mark). The same expression, so the same numbers.
const cellAt = new Float64Array(12), cellA = new Float64Array(12), cellB = new Float64Array(12);
const walkNoise = (k: number, seed: number, x: number): number => {
	const ix = Math.floor(x);
	if (ix !== cellAt[k]) { cellAt[k] = ix; cellA[k] = noise2(seed, ix); cellB[k] = noise2(seed, ix + 1); }
	const fx = x - ix;
	return cellA[k] + (cellB[k] - cellA[k]) * (fx * fx * (3 - 2 * fx));
};

// generateInkStroke's densify, expression for expression (private to the protected file): the points put into a long
// span lie on the centripetal Catmull-Rom curve through the points the hand left, so the axis follows the stroke as
// it is drawn, also where the hand went fast.
const curveAt = (p0: Point | undefined, p1: Point, p2: Point, p3: Point | undefined, u: number): Point => {
	const d12 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
	if (!p0 || Math.hypot(p1.x - p0.x, p1.y - p0.y) < 1e-6) p0 = { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y };
	if (!p3 || Math.hypot(p3.x - p2.x, p3.y - p2.y) < 1e-6) p3 = { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y };
	const t1 = Math.sqrt(Math.hypot(p1.x - p0.x, p1.y - p0.y));
	const t2 = t1 + Math.sqrt(d12);
	const t3 = t2 + Math.sqrt(Math.hypot(p3.x - p2.x, p3.y - p2.y));
	const t = t1 + (t2 - t1) * u;
	const lerp = (a: Point, b: Point, ta: number, tb: number): Point => {
		const k = (t - ta) / (tb - ta);
		return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
	};
	const a1 = lerp(p0, p1, 0, t1), a2 = lerp(p1, p2, t1, t2), a3 = lerp(p2, p3, t2, t3);
	return lerp(lerp(a1, a2, 0, t2), lerp(a2, a3, t1, t3), t1, t2);
};
const densify = (pts: readonly Point[], segLen: number): Point[] => {
	const out: Point[] = [];
	for (let i = 0; i < pts.length - 1; i++) {
		const p1 = pts[i], p2 = pts[i + 1], d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
		out.push(p1);
		if (d > segLen) { const n = Math.ceil(d / segLen); for (let j = 1; j < n; j++) out.push(curveAt(pts[i - 1], p1, p2, pts[i + 2], j / n)); }
	}
	out.push(pts[pts.length - 1]);
	return out;
};

/** What never changes in a stroke: computed once, from the line the hand drew. */
export type InkBase = {
	/** Points of the axis: pairs of left / right points of the outline. */
	m: number;
	/** The axis: the drawn line, densified and smoothed. The line, which does not move. */
	ax: Float64Array;
	ay: Float64Array;
	/** Unit direction across the axis: the left side of the outline is the axis plus it. */
	nx: Float64Array;
	ny: Float64Array;
	/** Length travelled along the axis. */
	s: Float64Array;
	/** The most each side may grow (Infinity where nothing limits it). */
	limL: Float64Array;
	limR: Float64Array;
	/** The stroke's thickness. */
	th: number;
	seed: number;
	/** The stroke was flipped: its sides are told the other way round, so it moves as the mirror image it is. */
	flipped: boolean;
	/** Where its marks start, and its own share of speed. */
	phase0: number;
	drift: number;
	minX: number; minY: number; maxX: number; maxY: number;
};

/** Whether «Tinta viva» may touch this shape at all: an Ink brush stroke that keeps its original line. */
export const isInkStroke = (shape: Shape): boolean =>
	shape.brushMode === 'ink' && !shape.isEraser && (shape.type ?? 'stroke') === 'stroke'
	&& shape.originalPoints != null && shape.originalPoints.length >= 2;

/** The fixed part of an Ink stroke, or null for what is not one or has no length (a tap): painted as always. */
export function inkBaseOf(shape: Shape): InkBase | null {
	if (!isInkStroke(shape)) return null;
	const th = shape.brushThickness || 20;
	const line = densify(shape.originalPoints!, Math.max(th / 5, 1.5));
	const m = line.length;
	let ax = Float64Array.from(line, p => p.x), ay = Float64Array.from(line, p => p.y), bx = new Float64Array(m), by = new Float64Array(m);
	for (let p = 0; p < AXIS_PASSES; p++) {
		bx[0] = ax[0]; by[0] = ay[0]; bx[m - 1] = ax[m - 1]; by[m - 1] = ay[m - 1];
		for (let i = 1; i < m - 1; i++) { bx[i] = ax[i] * 0.7 + (ax[i - 1] + ax[i + 1]) * 0.15; by[i] = ay[i] * 0.7 + (ay[i - 1] + ay[i + 1]) * 0.15; }
		[ax, bx] = [bx, ax]; [ay, by] = [by, ay];
	}
	const s = new Float64Array(m), nx = new Float64Array(m), ny = new Float64Array(m);
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (let i = 0; i < m; i++) {
		if (i) s[i] = s[i - 1] + Math.hypot(ax[i] - ax[i - 1], ay[i] - ay[i - 1]);
		const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1);
		const tx = ax[b] - ax[a], ty = ay[b] - ay[a], l = Math.hypot(tx, ty) || 1;
		nx[i] = -ty / l; ny[i] = tx / l;
		if (ax[i] < minX) minX = ax[i]; if (ax[i] > maxX) maxX = ax[i];
		if (ay[i] < minY) minY = ay[i]; if (ay[i] > maxY) maxY = ay[i];
	}
	if (!(s[m - 1] > th * 0.5)) return null;

	const limL = new Float64Array(m).fill(Infinity), limR = new Float64Array(m).fill(Infinity);
	for (let i = 1; i < m - 1; i++) {
		const a = Math.max(0, i - BEND_SPAN), b = Math.min(m - 1, i + BEND_SPAN);
		const t1x = ax[i] - ax[a], t1y = ay[i] - ay[a], t2x = ax[b] - ax[i], t2y = ay[b] - ay[i];
		const l1 = Math.hypot(t1x, t1y), l2 = Math.hypot(t2x, t2y);
		if (l1 === 0 || l2 === 0) continue;
		const cross = t1x * t2y - t1y * t2x;
		const angle = Math.abs(Math.atan2(cross, t1x * t2x + t1y * t2y));
		if (angle < 1e-3) continue;
		// Never under the stroke's plain half width: a corner keeps the body it has with the effect off.
		const lim = Math.max(th / 2, BEND * ((l1 + l2) / 2) / angle);
		// The bend's centre is on the side of (−t1y, t1x), the left, when cross > 0.
		if (cross > 0) limL[i] = lim;
		else limR[i] = lim;
	}

	const seed = shape.inkSeed ?? inkSeedFor(shape.originalPoints!);
	return {
		m, ax, ay, nx, ny, s, limL, limR, th, seed, flipped: !!shape.inkMirrored,
		phase0: (hashU32(seed + 977) / 0xffffffff) * 64 * th,
		drift: 1 + STROKE_DRIFT * noise2(seed + 3301, 0),
		minX, minY, maxX, maxY,
	};
}

/** What a stroke advances in a second, in the units of its points. */
export const inkSpeed = (base: InkBase, layerIndex: number): number =>
	INK_SPEED * base.th * (LAYER_SPEED[layerIndex] ?? 1) * base.drift;

/**
 * The half width of each side at every point of the axis, into `outL` / `outR`, once the ink has advanced `travel`
 * (units of its points): the sample's formulas, which are generateInkStroke's width and bumps read `travel` further
 * back, `mark` times as long and `force` times as deep. No other noise. `fade` (0–1) mixes in the same ink `back`
 * further on: what closes a loop (livingInkFrame.ts).
 */
export function inkHalfWidths(base: InkBase, travel: number, back: number, force: number, mark: number, fade: number, outL: Float32Array, outR: Float32Array): void {
	const { m, s, limL, limR, th, seed, phase0, flipped } = base;
	const half = th / 2, floor = MIN_HALF * th;
	const widthLen = th * 4 * mark, bumpLen = Math.max(th * 5, 35) * mark;
	const wa = 1 - fade, norm = fade > 0 ? 1 / Math.hypot(wa, fade) : 1;
	cellAt.fill(NaN);
	for (let i = 0; i < m; i++) {
		const u = s[i] - phase0 - travel;
		const w = u / widthLen, p = u / bumpLen;
		let nk = 0.22 * walkNoise(0, seed + 4441, w) + 0.10 * walkNoise(1, seed + 5557, w * 2.2);
		let nl = 0.15 * walkNoise(2, seed + 7727, p) + 0.08 * walkNoise(3, seed + 1123, p * 2.5);
		let nr = 0.15 * walkNoise(4, seed + 8839, p + 0.5) + 0.08 * walkNoise(5, seed + 2237, p * 2.5 + 0.5);
		if (fade > 0) {
			const w2 = (u + back) / widthLen, p2 = (u + back) / bumpLen;
			nk = (wa * nk + fade * (0.22 * walkNoise(6, seed + 4441, w2) + 0.10 * walkNoise(7, seed + 5557, w2 * 2.2))) * norm;
			nl = (wa * nl + fade * (0.15 * walkNoise(8, seed + 7727, p2) + 0.08 * walkNoise(9, seed + 1123, p2 * 2.5))) * norm;
			nr = (wa * nr + fade * (0.15 * walkNoise(10, seed + 8839, p2 + 0.5) + 0.08 * walkNoise(11, seed + 2237, p2 * 2.5 + 0.5))) * norm;
		}
		const k = half * Math.max(0.12, 1 + force * nk);
		const l = k * Math.max(0.3, 1 + force * nl), r = k * Math.max(0.3, 1 + force * nr);
		outL[i] = Math.min(limL[i], Math.max(floor, flipped ? r : l));
		outR[i] = Math.min(limR[i], Math.max(floor, flipped ? l : r));
	}
}

/**
 * Writes the outline of a stroke into `out` (2·INK_CAP + 2·m points: start cap, left side, end cap, right side
 * reversed, the order of generateInkStroke): the axis plus or minus the half width of each side, and a round cap at
 * each end as wide as the end is.
 */
export function inkOutline(base: InkBase, halfL: Float32Array, halfR: Float32Array, out: Point[]): void {
	const { m, ax, ay, nx, ny } = base;
	const n = 2 * INK_CAP + 2 * m;
	for (let i = 0; i < m; i++) {
		const pl = out[INK_CAP + i], pr = out[n - 1 - i];
		pl.x = ax[i] + nx[i] * halfL[i]; pl.y = ay[i] + ny[i] * halfL[i];
		pr.x = ax[i] - nx[i] * halfR[i]; pr.y = ay[i] - ny[i] * halfR[i];
	}
	for (let e = 0; e < 2; e++) {
		const i = e === 0 ? 0 : m - 1;
		const pl = out[INK_CAP + i], pr = out[n - 1 - i];
		const mx = (pl.x + pr.x) / 2, my = (pl.y + pr.y) / 2, hx = pl.x - mx, hy = pl.y - my;
		// Out along the line: the direction across, turned a quarter (away from the stroke at each end).
		const ox = e === 0 ? -hy : hy, oy = e === 0 ? hx : -hx;
		for (let j = 0; j < INK_CAP; j++) {
			// Start: from the right end round to the left one. End: from the left one round to the right.
			const p = out[e === 0 ? j : INK_CAP + m + j];
			const c = e === 0 ? -CAP_COS[j] : CAP_COS[j];
			p.x = mx + hx * c + ox * CAP_SIN[j];
			p.y = my + hy * c + oy * CAP_SIN[j];
		}
	}
}
