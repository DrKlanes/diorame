// The extra smoothing of Ink (docs/suavizado-pincel.md): one long clean curve instead of the hand's tremor.
//
// It is a smoothing spline: of all the lines near the hand's, the one whose bend changes least. `reach` is the exchange rate
// between both. Unlike an average, it leaves straight lines and arcs as they are, and it depends on the points alone: what
// the pen shows while it draws is what the same points give when it lifts. Both ends are nailed where the hand put them.
//
// Three things hold it back, or it would iron the drawing out with the tremor: a corner the hand meant is a hinge nailed in
// its place; a bend tighter than the reach shortens the reach there; and a short stroke has a short reach. What tells a
// tremor from what was meant is its size: a tremor is back on the line at once.
import type { Point } from '../types/strataTypes';
import { curveThrough } from './strokeGenerators';

type P = { x: number; y: number };

const DEG = Math.PI / 180;
/** Arms (screen px) at each side of a sample over which a corner is judged: at the corner itself, and how the line goes on. */
const CORNER_NEAR_PX = [6, 9] as const, CORNER_FAR_PX = [12, 18] as const;
/** Turn at the corner itself that begins to be one, and that is one for sure. */
const CORNER_FROM = 24 * DEG, CORNER_SURE = 35 * DEG;
/** How much of the whole turn happens there: a bend spreads it out (a circle, 0.42), a corner does not. */
const CORNER_SHARE_FROM = 0.62, CORNER_SHARE_SURE = 0.76;
/** How far (screen px) it stands out from the straight way past it. */
const CORNER_HEIGHT_FROM = 6, CORNER_HEIGHT_SURE = 7.5;
/** The reach over the radius of a bend: at 0.6 a circle shrinks 4 %. */
const BEND_SHARE = 0.6;
/** Turn within a short stretch that begins to be a tight bend, and turn that is one for sure. Under it, a tremor. */
const TIGHT_FROM = 35 * DEG, TIGHT_SURE = 75 * DEG;
/** What the full reach would move the line, over the reach, that begins to be more than a tremor, and that is for sure. */
const MOVED_FROM = 0.15, MOVED_SURE = 0.3;
/** The reach over the length of the stroke past its first thickness. */
const LENGTH_SHARE = 0.15;
/** The reach over the way left to the end: next to the pen the line is the hand's, and it settles as the pen goes on. */
const END_SHARE = 0.4;
/** A corner that turns more than this is given a round tip: `TIP_POINTS` on an arc this small against the step of the line. */
const TIP_FROM = 50 * DEG, TIP_POINTS = 9, TIP_SHARE = 0.1;
/** A nail holds this many times what the stiffest line pulls. */
const NAIL = 1e3;
/** Steps of the calculation in one reach. */
const FINE = 6;

const far = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y);
const ramp = (v: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
const wrap = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** How much of a corner each sample is, 0 to 1. `arc`: the length up to each one. */
function corners(points: readonly Point[], arc: Float64Array, px: number): Float64Array {
	const n = points.length, total = arc[n - 1], sure = new Float64Array(n), turn = new Float64Array(n);
	/** The point of the hand's line at a length, looked for from sample `i` on or back. */
	const at = (s: number, i: number): P => {
		while (i > 0 && arc[i] > s) i--;
		while (i < n - 2 && arc[i + 1] < s) i++;
		const t = Math.min(1, Math.max(0, (s - arc[i]) / (arc[i + 1] - arc[i] || 1)));
		return { x: points[i].x + (points[i + 1].x - points[i].x) * t, y: points[i].y + (points[i + 1].y - points[i].y) * t };
	};
	for (let i = 1; i < n - 1; i++) {
		const b = points[i], before = arc[i] - arc[i - 1], after = arc[i + 1] - arc[i];
		if (arc[i] < CORNER_NEAR_PX[0] * px || total - arc[i] < CORNER_NEAR_PX[0] * px) continue;
		/** The turn between two arms, and how far the sample stands out from the way between their tips. */
		const look = (arm: number, spans: number) => {
			// A stroke drawn fast has its samples farther apart than the arm: then it is judged from sample to sample.
			const a = at(arc[i] - Math.max(arm * px, spans * before), i), c = at(arc[i] + Math.max(arm * px, spans * after), i);
			const angle = Math.abs(wrap(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x)));
			return { angle, height: Math.abs((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / Math.max(far(a, c), 1e-9) };
		};
		turn[i] = (look(CORNER_NEAR_PX[0], 1).angle + look(CORNER_NEAR_PX[1], 1).angle) / 2;
		if (turn[i] <= CORNER_FROM) continue;
		const one = look(CORNER_FAR_PX[0], 1.5), two = look(CORNER_FAR_PX[1], 2), whole = one.height > two.height ? one : two;
		sure[i] = ramp(turn[i], CORNER_FROM, CORNER_SURE)
			* ramp(turn[i] / Math.max(whole.angle, 1e-6), CORNER_SHARE_FROM, CORNER_SHARE_SURE)
			* ramp(whole.height, CORNER_HEIGHT_FROM * px, CORNER_HEIGHT_SURE * px);
	}
	// Of the samples around one corner, the sharpest is the corner.
	for (let i = 1; i < n - 1; i++) {
		if (sure[i] === 0) continue;
		for (const way of [-1, 1]) for (let j = i + way; j > 0 && j < n - 1 && Math.abs(arc[j] - arc[i]) <= CORNER_NEAR_PX[1] * px; j += way) {
			if (turn[j] > turn[i] || (turn[j] === turn[i] && j < i)) { sure[i] = 0; break; }
		}
	}
	return sure;
}

/**
 * The reach at every node: that of `free`, or less where the line bends by itself. `moved`: how far the full reach takes each node; one
 * that hardly moves is not held back, however much it turns. `hinge`: how much of a corner each node is; its turn is no bend.
 */
function reaches(x: Float64Array, y: Float64Array, step: number, reach: number, arm: number, hinge: Float64Array, moved: Float64Array, free: Float64Array): Float64Array {
	const n = x.length, heading = new Float64Array(n), out = new Float64Array(n).fill(reach);
	const near = Math.max(1, Math.round(arm / step));
	const spared = new Float64Array(n);
	for (let i = 0; i < n; i++) if (hinge[i] > 0) for (let j = Math.max(0, i - near); j <= Math.min(n - 1, i + near); j++) spared[j] = Math.max(spared[j], hinge[i]);
	let was = Math.atan2(y[1] - y[0], x[1] - x[0]);
	for (let i = 1; i < n - 1; i++) {
		const is = Math.atan2(y[i + 1] - y[i], x[i + 1] - x[i]);
		heading[i] = heading[i - 1] + wrap(is - was) * (1 - spared[i]);
		was = is;
	}
	heading[n - 1] = heading[n - 2];
	const sums = new Float64Array(n + 1);
	for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + heading[i];
	const smooth = (i: number, half: number) => {
		const c = Math.min(n - 1, Math.max(0, i)), a = Math.max(0, c - half), b = Math.min(n - 1, c + half);
		return (sums[b + 1] - sums[a]) / (b - a + 1);
	};
	const limit = (span: number, isTight: boolean) => {
		const half = Math.max(1, Math.round(span / 2 / step)), blur = Math.round(span / 6 / step);
		for (let i = 0; i < n; i++) {
			let turned = Math.abs(smooth(i + half, blur) - smooth(i - half, blur));
			if (isTight) turned *= ramp(turned, TIGHT_FROM, TIGHT_SURE);
			out[i] = Math.min(out[i], BEND_SHARE * 2 * half * step / Math.max(turned, 1e-6));
		}
	};
	limit(2 * reach, false);
	limit(Math.max(0.7 * reach, 1.3 * arm), true);
	// The way into a bend belongs to it, and the change is gradual.
	const around = Math.max(1, Math.round(reach / 2 / step)), wide = 3 * around, least = new Float64Array(n);
	for (let i = 0; i < n; i++) {
		let held = out[i], most = 0;
		for (let j = Math.max(0, i - around); j <= Math.min(n - 1, i + around); j++) held = Math.min(held, out[j]);
		// A small loop ironed out crosses itself again and again: only a whole stretch where nothing moved is a tremor.
		for (let j = Math.max(0, i - wide); j <= Math.min(n - 1, i + wide); j++) most = Math.max(most, moved[j]);
		least[i] = reach + (held - reach) * ramp(most, MOVED_FROM * reach, MOVED_SURE * reach);
	}
	for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + least[i];
	for (let i = 0; i < n; i++) {
		const a = Math.max(0, i - around), b = Math.min(n - 1, i + around);
		out[i] = Math.min(free[i], (sums[b + 1] - sums[a]) / (b - a + 1));
	}
	return out;
}

/**
 * The line near (x, y) whose bend changes least, written over it: a symmetric system of seven diagonals, solved in one go
 * (LDLᵀ). `last`: the length of the last step, the only one that is not `step`.
 */
function settle(x: Float64Array, y: Float64Array, step: number, last: number, reach: Float64Array, hinge: Float64Array): void {
	const n = x.length, rx = new Float64Array(n), ry = new Float64Array(n);
	// Row k: what joins each node to the one k places on.
	const rows = [0, 1, 2, 3].map(() => new Float64Array(n));
	let most = 0;
	for (let i = 0; i < n; i++) most = Math.max(most, reach[i]);
	const nail = NAIL * (1 + (most / step) ** 6);
	for (let i = 0; i < n; i++) {
		const pull = i === 0 || i === n - 1 ? nail : 1 + nail * hinge[i] ** 4;
		rows[0][i] = pull; rx[i] = pull * x[i]; ry[i] = pull * y[i];
	}
	/** The change of the bend over four nodes in a row, `end` being the length of the third step. */
	const weights = (end: number): number[] => {
		const at = [0, step, 2 * step, 2 * step + end];
		return at.map(t => 6 / at.reduce((product, u) => (u === t ? product : product * (t - u)), 1));
	};
	const even = weights(step), uneven = weights(last);
	for (let i = 0; i + 3 < n; i++) {
		const c = i + 3 === n - 1 ? uneven : even;
		const stiff = ((reach[i + 1] + reach[i + 2]) / 2) ** 6 * ((1 - hinge[i + 1]) * (1 - hinge[i + 2])) ** 2;
		for (let a = 0; a < 4; a++) for (let b = a; b < 4; b++) rows[b - a][i + a] += stiff * c[a] * c[b];
	}
	const [d, ...sides] = rows;
	for (let i = 0; i < n; i++) {
		for (let k = 1; k <= 3 && k <= i; k++) {
			const l = sides[k - 1][i - k], pulled = l * d[i - k];
			d[i] -= l * pulled;
			for (let m = 1; m + k <= 3; m++) sides[m - 1][i] -= pulled * sides[m + k - 1][i - k];
			rx[i] -= l * rx[i - k]; ry[i] -= l * ry[i - k];
		}
		for (const side of sides) side[i] /= d[i];
	}
	for (let i = n - 1; i >= 0; i--) {
		rx[i] /= d[i]; ry[i] /= d[i];
		for (let k = 1; k <= 3 && i + k < n; k++) { rx[i] -= sides[k - 1][i] * rx[i + k]; ry[i] -= sides[k - 1][i] * ry[i + k]; }
	}
	for (let i = 1; i < n - 1; i++) { x[i] = rx[i]; y[i] = ry[i]; }
}

/**
 * The points of a corner. Ink offsets its line by the normal, which in a sharp turn jumps from one side to the other: the
 * brush would end cut straight. On an arc too small to be seen, the normal goes round the tip.
 */
function tip(before: P, corner: P, after: P, radius: number): P[] {
	const into = Math.atan2(corner.y - before.y, corner.x - before.x), turn = wrap(Math.atan2(after.y - corner.y, after.x - corner.x) - into);
	if (Math.abs(turn) < TIP_FROM) return [corner];
	const out = into + turn / 2 - Math.sign(turn) * Math.PI / 2, centre = { x: corner.x - radius * Math.cos(out), y: corner.y - radius * Math.sin(out) };
	return Array.from({ length: TIP_POINTS }, (_, i) => {
		const angle = out + turn * (i / (TIP_POINTS - 1) - 0.5);
		return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
	});
}

/**
 * The hand's points as one long clean curve, from the first point to the last exactly, its points about `spacing` apart.
 * `reach` in the units of the points, like `pxPerWorld`: CSS px of the screen in one of them. `from`: the length at which a
 * stroke begins to be smoothed.
 */
export function longCurve(points: Point[], { reach, spacing, pxPerWorld, from }: { reach: number; spacing: number; pxPerWorld: number; from: number }): Point[] {
	const samples = points.length, px = 1 / pxPerWorld, fine = reach / FINE;
	// A thin line has its points closer together than the calculation needs: Ink puts the rest in between.
	const times = Math.max(1, Math.ceil(spacing / fine)), step = Math.max(spacing / times, fine);
	const where: number[] = [], curve = curveThrough(points, step, where);
	// Nodes every `step` along the curve, counted from the start: those already placed stay where they are as the stroke grows.
	const x: number[] = [], y: number[] = [], place: number[] = [], arc = new Float64Array(samples);
	let length = 0;
	for (let i = 1; i < curve.length; i++) {
		const a = curve[i - 1], b = curve[i], d = far(a, b), end = length + d;
		for (let s = x.length * step; s < end; s = x.length * step) {
			const t = d > 0 ? Math.max(0, s - length) / d : 0;
			x.push(a.x + (b.x - a.x) * t); y.push(a.y + (b.y - a.y) * t); place.push(where[i - 1] + (where[i] - where[i - 1]) * t);
		}
		length = end;
		if (Number.isInteger(where[i])) arc[where[i]] = length;
	}
	const tail = points[samples - 1];
	// The last step takes what is left over: from half a step to one and a half.
	if (length - (x.length - 1) * step < step / 2 && x.length > 2) { x.pop(); y.pop(); place.pop(); }
	const last = length - (x.length - 1) * step;
	x.push(tail.x); y.push(tail.y); place.push(samples - 1);
	const n = x.length;
	const own = Math.min(reach, LENGTH_SHARE * (length - from));
	let xs = Float64Array.from(x), ys = Float64Array.from(y);
	const hinge = new Float64Array(n);
	if (n > 3 && own > 0) {
		const sure = corners(points, arc, px);
		for (let i = 1; i < samples - 1; i++) {
			const node = Math.round(arc[i] / step);
			if (sure[i] === 0 || node < 1 || node > n - 2) continue;
			hinge[node] = sure[i];
			// The node goes to the corner itself.
			xs[node] += (points[i].x - xs[node]) * sure[i]; ys[node] += (points[i].y - ys[node]) * sure[i];
		}
		const freeX = xs.slice(), freeY = ys.slice(), moved = new Float64Array(n);
		const free = Float64Array.from({ length: n }, (_, i) => Math.min(own, END_SHARE * Math.max(0, length - i * step)));
		settle(freeX, freeY, step, last, free, hinge);
		let most = 0;
		for (let i = 0; i < n; i++) { moved[i] = Math.hypot(freeX[i] - xs[i], freeY[i] - ys[i]); most = Math.max(most, moved[i]); }
		if (most <= MOVED_FROM * own) { xs = freeX; ys = freeY; }
		else settle(xs, ys, step, last, reaches(xs, ys, step, own, CORNER_NEAR_PX[0] * px, hinge, moved, free), hinge);
	}
	const out: Point[] = [];
	for (let i = 0; i < n; i++) {
		if (i % times !== 0 && i !== n - 1 && hinge[i] < 0.5) continue;
		const at = Math.min(samples - 2, Math.floor(place[i])), a = points[at], b = points[at + 1], t = place[i] - at;
		const pressure = a.pressure !== undefined && b.pressure !== undefined ? { pressure: a.pressure + (b.pressure - a.pressure) * t } : {};
		const here = { x: xs[i], y: ys[i] }, isCorner = hinge[i] >= 0.5;
		for (const p of isCorner ? tip({ x: xs[i - 1], y: ys[i - 1] }, here, { x: xs[i + 1], y: ys[i + 1] }, TIP_SHARE * spacing) : [here]) out.push({ ...a, ...p, ...pressure });
	}
	out[0] = { ...points[0] };
	out[out.length - 1] = { ...tail };
	return out;
}
