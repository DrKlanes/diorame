// «Tinta viva» (docs/tinta-viva.md): the thick and thin of an Ink stroke walk along the line, in the direction it was
// drawn. The line itself does not move. Only arithmetic here, no canvas and no state: the frame side (cache, clock,
// what is too thin or out of frame) is livingInkFrame.ts.
//
// The fixed part is READ from the outline the stroke already has (generateInkStroke's, protected, untouched):
// `[start cap (7), left side (m), end cap (7), right side reversed (m)]`. Each left / right pair gives the centre,
// the direction across and today's width, so a moved, flipped, stretched or old stroke animates from the shape it has.
import type { Point, Shape } from '../../../types/strataTypes';
import { inkSeedFor } from '../../../utils/strokeGenerators';

const CAP = 7;
const MIN_PAIRS = 4;
/** Advance per second, in thicknesses of the stroke (the sample's speed 2.3). */
export const INK_SPEED = 2.3 * 2.2;
/** Size of the marks against the still stroke's (the sample's 0.6). */
const MARK = 0.6;
/** Neither side ever gets thinner than this share of the thickness: the stroke never breaks. */
const MIN_HALF = 0.035;
/** On the inner side of a bend the edge stays inside this share of the bend's radius: it never crosses itself. */
const BEND = 0.85;
/** Points on each side the bend is measured over (the outline is rough point to point by design). */
const BEND_SPAN = 4;
/** Points on each side the direction across is measured over, on the smoothed centre line. */
const ACROSS_SPAN = 3;
/** How far a stroke's speed strays from its layer's. */
const STROKE_DRIFT = 0.12;

/** Speed of each layer against the normal one: fixed, and never close to its neighbours'. */
export const LAYER_SPEED: readonly number[] = [1, 0.74, 1.24, 0.86, 1.3, 0.7, 1.12, 0.8, 1.18, 0.92];

const CAP_COS: readonly number[] = Array.from({ length: CAP }, (_, j) => Math.cos(Math.PI * (j + 1) / (CAP + 1)));
const CAP_SIN: readonly number[] = Array.from({ length: CAP }, (_, j) => Math.sin(Math.PI * (j + 1) / (CAP + 1)));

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

/** What never changes in a stroke: computed once, from its outline. */
export type InkBase = {
	/** Pairs of left / right points. */
	m: number;
	/** Centre of each pair. */
	cx: Float64Array;
	cy: Float64Array;
	/** Unit direction across, from the right point to the left one: the outline's own, rough point to point. */
	ux: Float64Array;
	uy: Float64Array;
	/** The same direction read on the smoothed centre line: the one the moving width is laid along. */
	nx: Float64Array;
	ny: Float64Array;
	/** Today's half width. */
	hw: Float64Array;
	/** How far today's edge is from the centre, measured along the smoothed direction. */
	reach: Float64Array;
	/** Length travelled along the centre line. */
	s: Float64Array;
	/** The most each side may grow (Infinity where nothing limits it). */
	limL: Float64Array;
	limR: Float64Array;
	/** Mean thickness. */
	th: number;
	seed: number;
	/** Where its marks start, and its own share of speed. */
	phase0: number;
	drift: number;
	/** From the centre of each end to the tip of its round cap, as the outline has it. */
	capStartX: number; capStartY: number;
	capEndX: number; capEndY: number;
	/** Unit direction out of each end, along the smoothed line: where the cap of the moving width points. */
	outStartX: number; outStartY: number;
	outEndX: number; outEndY: number;
	minX: number; minY: number; maxX: number; maxY: number;
};

const dist2 = (a: Point, b: Point): number => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);

/** Whether «Tinta viva» may touch this shape at all: an Ink brush stroke that keeps its original line. */
export const isInkStroke = (shape: Shape): boolean =>
	shape.brushMode === 'ink' && !shape.isEraser && (shape.type ?? 'stroke') === 'stroke'
	&& shape.originalPoints != null && shape.originalPoints.length >= 2;

/**
 * The fixed part of an Ink stroke, or null when its outline is not the one generateInkStroke leaves (a tap, an outline
 * edited by something else): such a stroke is painted as always.
 */
export function inkBaseOf(shape: Shape): InkBase | null {
	if (!isInkStroke(shape)) return null;
	const pts = shape.points;
	const n = pts.length;
	const m = (n - 2 * CAP) / 2;
	if (!Number.isInteger(m) || m < MIN_PAIRS) return null;
	const left = (i: number) => pts[CAP + i];
	const right = (i: number) => pts[n - 1 - i];
	// The caps run from the right side to the left one (start) and back (end): the order of the outline.
	if (dist2(pts[0], right(0)) > dist2(pts[0], left(0)) || dist2(pts[CAP - 1], left(0)) > dist2(pts[CAP - 1], right(0))) return null;
	if (dist2(pts[CAP + m], left(m - 1)) > dist2(pts[CAP + m], right(m - 1)) || dist2(pts[2 * CAP + m - 1], right(m - 1)) > dist2(pts[2 * CAP + m - 1], left(m - 1))) return null;

	const cx = new Float64Array(m), cy = new Float64Array(m), ux = new Float64Array(m), uy = new Float64Array(m);
	const nx = new Float64Array(m), ny = new Float64Array(m), hw = new Float64Array(m), s = new Float64Array(m);
	const reach = new Float64Array(m);
	const limL = new Float64Array(m).fill(Infinity), limR = new Float64Array(m).fill(Infinity);
	let sum = 0, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (let i = 0; i < m; i++) {
		const l = left(i), r = right(i);
		const dx = l.x - r.x, dy = l.y - r.y, d = Math.hypot(dx, dy);
		if (!(d > 0) || !Number.isFinite(d)) return null;
		cx[i] = (l.x + r.x) / 2; cy[i] = (l.y + r.y) / 2;
		ux[i] = dx / d; uy[i] = dy / d;
		hw[i] = d / 2;
		sum += d;
	}
	for (let i = 0; i < n; i++) {
		const p = pts[i];
		if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
		if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
	}
	const th = sum / m;

	// Length, bends and the direction across are read on the centre line smoothed over five points: the outline is
	// rough point to point by design (Ink's wobble). Measured raw it reads longer than the line and bent everywhere,
	// and its own direction across turns from point to point: harmless at today's width, a saw edge once the width
	// swells, because neighbouring points swap places along the edge.
	const ax = new Float64Array(m), ay = new Float64Array(m);
	for (let i = 0; i < m; i++) {
		let x = 0, y = 0, k = 0;
		for (let j = Math.max(0, i - 2); j <= Math.min(m - 1, i + 2); j++) { x += cx[j]; y += cy[j]; k++; }
		ax[i] = x / k; ay[i] = y / k;
	}
	for (let i = 1; i < m; i++) s[i] = s[i - 1] + Math.hypot(ax[i] - ax[i - 1], ay[i] - ay[i - 1]);
	if (!(s[m - 1] > th * 0.5)) return null;
	for (let i = 0; i < m; i++) {
		const a = Math.max(0, i - ACROSS_SPAN), b = Math.min(m - 1, i + ACROSS_SPAN);
		const tx = ax[b] - ax[a], ty = ay[b] - ay[a], l = Math.hypot(tx, ty);
		// Perpendicular to the line, on the side the outline's own direction points to.
		const side = l > 0 && (ux[i] * -ty + uy[i] * tx) < 0 ? -1 : 1;
		nx[i] = l > 0 ? side * -ty / l : ux[i];
		ny[i] = l > 0 ? side * tx / l : uy[i];
		reach[i] = hw[i] * (ux[i] * nx[i] + uy[i] * ny[i]);
	}
	for (let i = 1; i < m - 1; i++) {
		const a = Math.max(0, i - BEND_SPAN), b = Math.min(m - 1, i + BEND_SPAN);
		const t1x = ax[i] - ax[a], t1y = ay[i] - ay[a], t2x = ax[b] - ax[i], t2y = ay[b] - ay[i];
		const l1 = Math.hypot(t1x, t1y), l2 = Math.hypot(t2x, t2y);
		if (l1 === 0 || l2 === 0) continue;
		const cross = t1x * t2y - t1y * t2x;
		const angle = Math.abs(Math.atan2(cross, t1x * t2x + t1y * t2y));
		if (angle < 1e-3) continue;
		const lim = Math.max(hw[i], BEND * ((l1 + l2) / 2) / angle);
		// The bend's centre is on the side of (−t1y, t1x) when cross > 0: the left side if `u` points that way.
		if (cross * (nx[i] * -t1y + ny[i] * t1x) > 0) limL[i] = lim;
		else limR[i] = lim;
	}

	const seed = shape.inkSeed ?? inkSeedFor(shape.originalPoints!);
	const capStartX = pts[3].x - cx[0], capStartY = pts[3].y - cy[0];
	const capEndX = pts[CAP + m + 3].x - cx[m - 1], capEndY = pts[CAP + m + 3].y - cy[m - 1];
	// Out of each end: a quarter turn from the direction across, on the side the outline's own cap is.
	const startSide = (-ny[0] * capStartX + nx[0] * capStartY) < 0 ? -1 : 1;
	const endSide = (-ny[m - 1] * capEndX + nx[m - 1] * capEndY) < 0 ? -1 : 1;
	return {
		m, cx, cy, ux, uy, nx, ny, hw, reach, s, limL, limR, th, seed,
		phase0: (hashU32(seed + 977) / 0xffffffff) * 64 * th,
		drift: 1 + STROKE_DRIFT * noise2(seed + 3301, 0),
		capStartX, capStartY, capEndX, capEndY,
		outStartX: startSide * -ny[0], outStartY: startSide * nx[0],
		outEndX: endSide * -ny[m - 1], outEndY: endSide * nx[m - 1],
		minX, minY, maxX, maxY,
	};
}

/** What a stroke advances in a second, in the units of its points. */
export const inkSpeed = (base: InkBase, layerIndex: number): number =>
	INK_SPEED * base.th * (LAYER_SPEED[layerIndex] ?? 1) * base.drift;

/**
 * The moving half widths of a stroke whose marks have advanced `phase` along it. `fade` (0–1) mixes in the same marks
 * `back` further on: what closes a loop (livingInkFrame.ts). The formulas are the sample's: generateInkStroke's with
 * the noise read at `s − phase`, its amplitude times `force` and its marks `MARK` times as long.
 */
export function inkHalfWidths(base: InkBase, phase: number, force: number, fade: number, back: number, outL: Float32Array, outR: Float32Array): void {
	const { m, s, limL, limR, th, seed } = base;
	const half = th / 2, floor = MIN_HALF * th;
	const widthLen = th * 4 * MARK, bumpLen = Math.max(th * 5, 35) * MARK;
	const wa = 1 - fade, norm = fade > 0 ? 1 / Math.hypot(wa, fade) : 1;
	cellAt.fill(NaN);
	for (let i = 0; i < m; i++) {
		const u = s[i] - phase;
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
		outL[i] = Math.min(limL[i], Math.max(floor, k * Math.max(0.3, 1 + force * nl)));
		outR[i] = Math.min(limR[i], Math.max(floor, k * Math.max(0.3, 1 + force * nr)));
	}
}

/**
 * Writes the outline of a stroke into `out` (2·CAP + 2·m points, the order of generateInkStroke): each point of the
 * outline the stroke has, moved along the smoothed direction across by `amount` of what its half width changes. The
 * edge keeps the grain it has; today's thick and thin give way to the moving one. With amount 0 it is the outline as is.
 * Thinning never takes an edge closer to the centre line than MIN_HALF of the thickness (or than it already is).
 */
export function inkOutline(base: InkBase, halfL: Float32Array, halfR: Float32Array, amount: number, out: Point[]): void {
	const { m, cx, cy, ux, uy, nx, ny, hw, reach } = base;
	const n = 2 * CAP + 2 * m, floor = MIN_HALF * base.th;
	for (let i = 0; i < m; i++) {
		const sx = ux[i] * hw[i], sy = uy[i] * hw[i];
		const most = Math.min(0, floor - reach[i]);
		const l = Math.max(most, (halfL[i] - hw[i]) * amount), r = Math.max(most, (halfR[i] - hw[i]) * amount);
		const pl = out[CAP + i], pr = out[n - 1 - i];
		pl.x = cx[i] + sx + nx[i] * l; pl.y = cy[i] + sy + ny[i] * l;
		pr.x = cx[i] - sx - nx[i] * r; pr.y = cy[i] - sy - ny[i] * r;
	}
	// Round caps through the two ends as they are now: the outline's own half ellipse, grown out of the end by what
	// the end's half width has changed.
	for (let e = 0; e < 2; e++) {
		const i = e === 0 ? 0 : m - 1;
		const pl = out[CAP + i], pr = out[n - 1 - i];
		const mx = (pl.x + pr.x) / 2, my = (pl.y + pr.y) / 2;
		const ax = pl.x - mx, ay = pl.y - my;
		const grown = Math.hypot(ax, ay) - hw[i];
		const bx = (e === 0 ? base.capStartX + base.outStartX * grown : base.capEndX + base.outEndX * grown);
		const by = (e === 0 ? base.capStartY + base.outStartY * grown : base.capEndY + base.outEndY * grown);
		for (let j = 0; j < CAP; j++) {
			// Start: from the right end round to the left one. End: from the left one round to the right.
			const p = out[e === 0 ? j : CAP + m + j];
			const c = e === 0 ? -CAP_COS[j] : CAP_COS[j];
			p.x = mx + ax * c + bx * CAP_SIN[j];
			p.y = my + ay * c + by * CAP_SIN[j];
		}
	}
}
