// QuickShape recognizer (docs/quickshape-investigacion.md §6). Pure: the samples of a stroke in
// world units in, a straight line / rectangle / ellipse (or null) out, and the clean geometry the shape is
// committed with. No refs, no DOM. When nothing passes its fit check the answer is null and the stroke
// stays as it was drawn: better not to recognize than to recognize wrong.
import type { Point } from '../types/strataTypes';
import {
	QUICKSHAPE_MIN_SIZE_PX, QUICKSHAPE_LINE_STRAIGHTEN_DEG, QUICKSHAPE_RECT_STRAIGHTEN_DEG, QUICKSHAPE_ELLIPSE_STRAIGHTEN_DEG,
	QUICKSHAPE_SQUARE_TOLERANCE, QUICKSHAPE_CIRCLE_TOLERANCE, QUICKSHAPE_PERFECT_LINE_STEP_DEG,
	QUICKSHAPE_BLOB_SIDE_PARALLEL_DEG, QUICKSHAPE_BLOB_SIDE_LENGTH_TOLERANCE, QUICKSHAPE_BLOB_SIDE_SQUARE_DEG,
	QUICKSHAPE_BLOB_ELLIPSE_MAX_CHORD, QUICKSHAPE_SINGLE_LOOP_MAX_TURNS,
} from '../constants/quickShape';

type XY = { x: number; y: number };

export type QuickShapeFit =
	| { kind: 'line'; a: XY; b: XY }
	| { kind: 'rect'; cx: number; cy: number; w: number; h: number; angle: number; square: boolean }
	| { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; angle: number; circle: boolean };

/** `sign`: the turning sense of the hand stroke (sign of its shoelace area), followed by the clean outline. */
export type QuickShape = { fit: QuickShapeFit; start: XY; sign: 1 | -1 };

export type RecognizeOptions = {
	/** CSS px of the screen per world unit on the active layer (zoom × projection). */
	pxPerWorld: number;
	/** Blob and the eraser: only closed shapes (a filled line has no area), and the fill closes the stroke end → start. */
	closedOnly?: boolean;
	/** The eraser: the outline goes round once. Round and round in the same place is rubbing, not a shape. */
	singleLoop?: boolean;
};

const RESAMPLE = 96;
const DEG = Math.PI / 180;

const dist = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);

const arcLength = (p: XY[]) => { let L = 0; for (let i = 1; i < p.length; i++) L += dist(p[i - 1], p[i]); return L; };

/** N points evenly spaced along the polyline, first and last included. */
const resample = (p: XY[], n: number): XY[] => {
	const L = arcLength(p);
	if (L === 0) return [p[0]];
	const step = L / (n - 1);
	const out: XY[] = [p[0]];
	let need = step, acc = 0;
	for (let i = 1; i < p.length && out.length < n - 1; i++) {
		const d = dist(p[i - 1], p[i]);
		while (d > 0 && acc + d >= need && out.length < n - 1) {
			const t = (need - acc) / d;
			out.push({ x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, y: p[i - 1].y + (p[i].y - p[i - 1].y) * t });
			need += step;
		}
		acc += d;
	}
	out.push(p[p.length - 1]);
	return out;
};

const shoelace = (p: XY[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };

const convexHull = (pts: XY[]): XY[] => {
	const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
	if (p.length < 3) return p;
	const cross = (o: XY, a: XY, b: XY) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
	const lower: XY[] = [], upper: XY[] = [];
	for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
	for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
	return lower.slice(0, -1).concat(upper.slice(0, -1));
};

/** Points in the frame of a box centred at (cx, cy) and turned by `angle`. */
const toFrame = (p: XY, cx: number, cy: number, angle: number): XY => {
	const c = Math.cos(angle), s = Math.sin(angle), dx = p.x - cx, dy = p.y - cy;
	return { x: dx * c + dy * s, y: -dx * s + dy * c };
};
const fromFrame = (u: number, v: number, cx: number, cy: number, angle: number): XY => {
	const c = Math.cos(angle), s = Math.sin(angle);
	return { x: cx + u * c - v * s, y: cy + u * s + v * c };
};

/** Minimum-area enclosing rectangle by rotating calipers over the hull's edges. */
const minAreaRect = (hull: XY[]) => {
	let best = { area: Infinity, cx: 0, cy: 0, w: 0, h: 0, angle: 0 };
	for (let i = 0; i < hull.length; i++) {
		const a = hull[i], b = hull[(i + 1) % hull.length];
		const angle = Math.atan2(b.y - a.y, b.x - a.x);
		let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
		for (const q of hull) { const f = toFrame(q, 0, 0, angle); minU = Math.min(minU, f.x); maxU = Math.max(maxU, f.x); minV = Math.min(minV, f.y); maxV = Math.max(maxV, f.y); }
		const area = (maxU - minU) * (maxV - minV);
		if (area < best.area) {
			const c = fromFrame((minU + maxU) / 2, (minV + maxV) / 2, 0, 0, angle);
			best = { area, cx: c.x, cy: c.y, w: maxU - minU, h: maxV - minV, angle };
		}
	}
	return best;
};

const segDist = (p: XY, a: XY, b: XY) => {
	const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
	const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
	return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};
const polylineDist = (p: XY, line: XY[]) => { let d = Infinity; for (let i = 1; i < line.length; i++) d = Math.min(d, segDist(p, line[i - 1], line[i])); return d; };

/** An angle laid on the nearest multiple of `period` when it is within `tol` of it. */
const straighten = (angle: number, period: number, tol: number) => {
	const k = Math.round(angle / period) * period;
	return Math.abs(angle - k) <= tol ? k : angle;
};

const fitLine = (r: XY[], hand: XY[]): QuickShapeFit | null => {
	const a = hand[0], b = hand[hand.length - 1];
	const C = dist(a, b);
	if (C === 0 || arcLength(r) > 1.1 * C) return null;
	let max = 0, sq = 0;
	for (const q of r) { const d = segDist(q, a, b); max = Math.max(max, d); sq += d * d; }
	if (max > 0.06 * C || Math.sqrt(sq / r.length) > 0.03 * C) return null;
	const angle = straighten(Math.atan2(b.y - a.y, b.x - a.x), 45 * DEG, QUICKSHAPE_LINE_STRAIGHTEN_DEG * DEG);
	return { kind: 'line', a: { x: a.x, y: a.y }, b: { x: a.x + Math.cos(angle) * C, y: a.y + Math.sin(angle) * C } };
};

const fitRect = (body: XY[], dense: XY[], box: ReturnType<typeof minAreaRect>, fill: number): QuickShapeFit | null => {
	if (fill < 0.88) return null;
	const { cx, cy } = box;
	let { w, h, angle } = box;
	const minSide = Math.min(w, h);
	if (minSide <= 0) return null;
	let sum = 0, max = 0;
	for (const q of body) {
		const f = toFrame(q, cx, cy, angle);
		const d = Math.min(Math.abs(w / 2 - Math.abs(f.x)), Math.abs(h / 2 - Math.abs(f.y)));
		sum += d; max = Math.max(max, d);
	}
	if (sum / body.length > 0.06 * minSide || max > 0.2 * minSide) return null;
	// A real corner at each of the four: a «D» or a rounded loop does not reach them.
	for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
		if (polylineDist(fromFrame(su * w / 2, sv * h / 2, cx, cy, angle), dense) > 0.2 * minSide) return null;
	}
	// Normalized to (-45°, 45°], the sides swapping when turned by 90°.
	while (angle > Math.PI / 4) { angle -= Math.PI / 2; [w, h] = [h, w]; }
	while (angle <= -Math.PI / 4) { angle += Math.PI / 2; [w, h] = [h, w]; }
	angle = straighten(angle, Math.PI / 2, QUICKSHAPE_RECT_STRAIGHTEN_DEG * DEG);
	const square = Math.abs(w - h) / Math.max(w, h) <= QUICKSHAPE_SQUARE_TOLERANCE;
	if (square) w = h = (w + h) / 2;
	return { kind: 'rect', cx, cy, w, h, angle, square };
};

const fitEllipse = (body: XY[], fill: number): QuickShapeFit | null => {
	if (fill < 0.7 || fill > 0.86) return null;
	// Orientation from the second moments of points evenly spaced along the outline (symmetric for an ellipse).
	let mx = 0, my = 0;
	for (const q of body) { mx += q.x; my += q.y; }
	mx /= body.length; my /= body.length;
	let sxx = 0, syy = 0, sxy = 0;
	for (const q of body) { const dx = q.x - mx, dy = q.y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
	let angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
	let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
	for (const q of body) { const f = toFrame(q, 0, 0, angle); minU = Math.min(minU, f.x); maxU = Math.max(maxU, f.x); minV = Math.min(minV, f.y); maxV = Math.max(maxV, f.y); }
	const c = fromFrame((minU + maxU) / 2, (minV + maxV) / 2, 0, 0, angle);
	let rx = (maxU - minU) / 2, ry = (maxV - minV) / 2;
	if (rx <= 0 || ry <= 0) return null;
	let sq = 0, max = 0;
	for (const q of body) {
		const f = toFrame(q, c.x, c.y, angle);
		const r = Math.hypot(f.x / rx, f.y / ry) - 1;
		sq += r * r; max = Math.max(max, Math.abs(r));
	}
	if (Math.sqrt(sq / body.length) > 0.08 || max > 0.25) return null;
	// Normalized to (-90°, 90°]; within tolerance of 0° or ±90° the axes are laid square.
	while (angle > Math.PI / 2) angle -= Math.PI;
	while (angle <= -Math.PI / 2) angle += Math.PI;
	angle = straighten(angle, Math.PI / 2, QUICKSHAPE_ELLIPSE_STRAIGHTEN_DEG * DEG);
	const circle = Math.abs(rx - ry) / Math.max(rx, ry) <= QUICKSHAPE_CIRCLE_TOLERANCE;
	if (circle) rx = ry = (rx + ry) / 2;
	return { kind: 'ellipse', cx: c.x, cy: c.y, rx, ry, angle, circle };
};

/** Angle between two segments taken as lines: 0 (parallel) … π/2 (perpendicular). */
const lineAngle = (a: XY, b: XY, c: XY, d: XY) => {
	const t = Math.abs(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(d.y - c.y, d.x - c.x)) % Math.PI;
	return Math.min(t, Math.PI - t);
};

/**
 * Blob with its ends far apart: the hand drew three sides of a rectangle, a «U», and the chord end → start
 * that the fill closes it with has to be a believable fourth one — parallel to the opposite side, about as long, and
 * square to the two sides next to it. Those three are the hand's own, read between the samples nearest to the box's
 * corners.
 */
const closesAsFourthSide = (r: XY[], box: ReturnType<typeof minAreaRect>): boolean => {
	const start = r[0], end = r[r.length - 1];
	const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => fromFrame(su * box.w / 2, sv * box.h / 2, box.cx, box.cy, box.angle));
	// The side of the box the chord stands for: the one whose middle is nearest to the chord's.
	const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
	let k = 0, kd = Infinity;
	for (let i = 0; i < 4; i++) {
		const a = corners[i], b = corners[(i + 1) % 4];
		const d = dist(mid, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
		if (d < kd) { kd = d; k = i; }
	}
	// Where the hand went through the two corners of the opposite side, in the order it drew them.
	const [i, j] = [corners[(k + 2) % 4], corners[(k + 3) % 4]]
		.map(c => r.reduce((best, q, n) => dist(q, c) < dist(r[best], c) ? n : best, 0))
		.sort((a, b) => a - b);
	const p = r[i], q = r[j];
	const opposite = dist(p, q);
	if (opposite === 0 || dist(start, p) === 0 || dist(q, end) === 0) return false;
	const square = (a: XY, b: XY) => Math.PI / 2 - lineAngle(end, start, a, b) <= QUICKSHAPE_BLOB_SIDE_SQUARE_DEG * DEG;
	return lineAngle(end, start, p, q) <= QUICKSHAPE_BLOB_SIDE_PARALLEL_DEG * DEG
		&& Math.abs(dist(end, start) - opposite) <= QUICKSHAPE_BLOB_SIDE_LENGTH_TOLERANCE * opposite
		&& square(start, p) && square(q, end);
};

/** The shape a held stroke is read as, or null (the stroke stays as drawn). */
export const recognizeQuickShape = (points: readonly Point[], opts: RecognizeOptions): QuickShape | null => {
	const hand: XY[] = points.map(p => ({ x: p.x, y: p.y }));
	if (hand.length < 4) return null;
	let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
	for (const q of hand) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
	if (Math.max(maxX - minX, maxY - minY) * opts.pxPerWorld < QUICKSHAPE_MIN_SIZE_PX) return null;
	const diag = Math.hypot(maxX - minX, maxY - minY);
	const r = resample(hand, RESAMPLE);
	const start = hand[0];

	// Closed: the end comes back near the start, or the stroke overshot the start (the tail is cut off there).
	let body: XY[] | null = null;
	let dense: XY[] = hand;
	if (dist(start, hand[hand.length - 1]) <= 0.2 * diag) body = r;
	else {
		let best = -1, bestD = Infinity;
		for (let i = Math.floor(r.length * 0.6); i < r.length; i++) { const d = dist(r[i], start); if (d < bestD) { bestD = d; best = i; } }
		if (best > 0 && bestD <= 0.12 * diag) {
			body = r.slice(0, best + 1);
			let k = 0, kd = Infinity;
			for (let i = Math.floor(hand.length * 0.5); i < hand.length; i++) { const d = dist(hand[i], r[best]); if (d < kd) { kd = d; k = i; } }
			dense = hand.slice(0, k + 1);
		}
	}

	if (!body && !opts.closedOnly) {
		const fit = fitLine(r, hand);
		return fit ? { fit, start, sign: 1 } : null;
	}
	// Blob closes every stroke with the chord end → start. Where that chord is all that closes it, the shape has to
	// answer for it: a fourth side for a rectangle, a small part of the outline for an ellipse.
	const byChord = !body;
	body ??= r;

	const hull = convexHull(body);
	if (hull.length < 3) return null;
	const hullArea = Math.abs(shoelace(hull));
	const loopArea = shoelace(body);
	// One loop around the shape: not a back-and-forth scribble, not a figure of eight.
	if (hullArea === 0 || Math.abs(loopArea) / hullArea < 0.8) return null;
	// Measured on the whole stroke, tail included: the turns the cut above left out are rubbing too.
	if (opts.singleLoop && Math.abs(shoelace(r)) / hullArea > QUICKSHAPE_SINGLE_LOOP_MAX_TURNS) return null;
	const sign: 1 | -1 = loopArea >= 0 ? 1 : -1;
	const box = minAreaRect(hull);
	const fill = hullArea / box.area;
	let rect = fitRect(body, dense, box, fill);
	if (rect && byChord && !closesAsFourthSide(r, box)) rect = null;
	const chord = dist(start, hand[hand.length - 1]);
	const longChord = byChord && chord > QUICKSHAPE_BLOB_ELLIPSE_MAX_CHORD * (arcLength(r) + chord);
	const fit = rect ?? (longChord ? null : fitEllipse(resample(body, RESAMPLE), fill));
	return fit ? { fit, start, sign } : null;
};

export type OutlineOptions = {
	/** Largest distance between two consecutive points (world units). */
	step: number;
	/** Where a closed outline starts and ends: where the hand started, or on the flattest stretch next to it. */
	seam: 'start' | 'flat';
	/** How far a closed outline runs on past its seam, over its own start (world units; 0 = none). */
	overlap: number;
	/** Every corner twice: what is painted goes from midpoint to midpoint (drawSmoothLine), and a corner that comes once is cut. */
	twice?: boolean;
};

const densify = (path: XY[], step: number, twice = false): Point[] => {
	const out: Point[] = [{ x: path[0].x, y: path[0].y, pressure: 0.5 }];
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1], b = path[i], n = Math.max(1, Math.ceil(dist(a, b) / step));
		for (let j = 1; j <= n; j++) out.push({ x: a.x + (b.x - a.x) * j / n, y: a.y + (b.y - a.y) * j / n, pressure: 0.5 });
		if (twice && i < path.length - 1) out.push({ ...out[out.length - 1] });
	}
	return out;
};

/** The clean geometry of a recognized shape, densified so that no generator downstream curves it (§6.4). */
export const quickShapeOutline = (shape: QuickShape, opts: OutlineOptions): Point[] => {
	const { fit, start, sign } = shape;
	const step = Math.max(opts.step, 0.25);
	if (fit.kind === 'line') return densify([fit.a, fit.b], step);

	if (fit.kind === 'rect') {
		const { cx, cy, w, h, angle } = fit;
		let corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => fromFrame(su * w / 2, sv * h / 2, cx, cy, angle));
		if (sign < 0) corners = corners.reverse();
		// The seam: on the side nearest to where the hand started — at that point, or at the side's middle.
		let k = 0, kd = Infinity;
		for (let i = 0; i < 4; i++) { const d = segDist(start, corners[i], corners[(i + 1) % 4]); if (d < kd) { kd = d; k = i; } }
		const a = corners[k], b = corners[(k + 1) % 4];
		const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
		const t = opts.seam === 'flat' || l2 === 0 ? 0.5 : Math.max(0, Math.min(1, ((start.x - a.x) * dx + (start.y - a.y) * dy) / l2));
		const seam = { x: a.x + dx * t, y: a.y + dy * t };
		// A seam on a corner (Tapered, a hand that started there) would repeat that point: no zero-length segment.
		const loop = [seam, ...[1, 2, 3, 4].map(i => corners[(k + i) % 4]), seam].filter((p, i, a) => i === 0 || dist(p, a[i - 1]) > 1e-9);
		const out = densify(loop, step, opts.twice);
		// The overlap follows the outline from the seam, round a corner if the seam sits next to one.
		let left = opts.overlap;
		for (let i = 1; left > 0 && i < loop.length; i++) {
			const p = loop[i - 1], q = loop[i], d = dist(p, q);
			const u = Math.min(1, left / (d || 1));
			out.push({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, pressure: 0.5 });
			left -= d;
		}
		return out;
	}

	const { cx, cy, rx, ry, angle } = fit;
	const f = toFrame(start, cx, cy, angle);
	let t0 = Math.atan2(f.y / ry, f.x / rx);
	// Flattest stretch of an ellipse: the end of its minor axis nearest to the start.
	if (opts.seam === 'flat') {
		const minorAtY = rx >= ry;
		t0 = minorAtY ? (Math.sin(t0) >= 0 ? Math.PI / 2 : -Math.PI / 2) : (Math.cos(t0) >= 0 ? 0 : Math.PI);
	}
	const n = Math.max(8, Math.ceil(2 * Math.PI * Math.max(rx, ry) / step));
	const dt = sign * 2 * Math.PI / n;
	const extra = opts.overlap > 0 ? Math.max(1, Math.round(opts.overlap / step)) : 0;
	const out: Point[] = [];
	for (let i = 0; i <= n + extra; i++) {
		const th = t0 + dt * i;
		const p = fromFrame(rx * Math.cos(th), ry * Math.sin(th), cx, cy, angle);
		out.push({ x: p.x, y: p.y, pressure: 0.5 });
	}
	return out;
};

/**
 * Adjusting while held (F1, decided by Moisés on 29 nov 2026; Procreate-like). `grab` is where the pointer was when
 * the shape snapped, `pointer` where it is now (world units), and `shape` the shape as it snapped: the result is
 * always computed from the snap, never accumulated, so the first move cannot jump.
 * - Line: its start stays put; its end follows the pointer by the same displacement (angle and length free).
 * - Closed shapes: the centre is the pivot; the pointer's angle around it (relative to the grab's) turns the shape
 *   and its distance (relative to the grab's) scales it uniformly — proportions never change, so a square stays a
 *   square and a circle a circle. The start the seam is placed from turns and scales with it.
 * - No magnet: angle and size are free. The straightening of the recognizer happens at the snap only, and
 *   the adjustment starts from that straightened angle; exact angles are asked for (perfectQuickShape).
 */
export const adjustQuickShape = (shape: QuickShape, grab: XY, pointer: XY): QuickShape => {
	const { fit } = shape;
	if (fit.kind === 'line') {
		return { ...shape, fit: { ...fit, b: { x: fit.b.x + pointer.x - grab.x, y: fit.b.y + pointer.y - grab.y } } };
	}
	const { cx, cy } = fit;
	const r0 = Math.hypot(grab.x - cx, grab.y - cy);
	if (r0 < 1e-6) return shape;
	const k = Math.max(0.02, Math.hypot(pointer.x - cx, pointer.y - cy) / r0);
	const turn = Math.atan2(pointer.y - cy, pointer.x - cx) - Math.atan2(grab.y - cy, grab.x - cx);
	const angle = fit.angle + turn;
	const sx = shape.start.x - cx, sy = shape.start.y - cy, c = Math.cos(turn), s = Math.sin(turn);
	const start = { x: cx + k * (sx * c - sy * s), y: cy + k * (sx * s + sy * c) };
	const next: QuickShapeFit = fit.kind === 'rect'
		? { ...fit, angle, w: fit.w * k, h: fit.h * k }
		: { ...fit, angle, rx: fit.rx * k, ry: fit.ry * k };
	return { ...shape, fit: next, start };
};

/**
 * The perfect form of a shape (Shift held, or the «Forma perfecta» switch): a rectangle becomes a
 * square, an ellipse a circle, a line is laid on the nearest multiple of 15°. Centre, rotation and size are kept —
 * the side / radius is the mean of the two — and a line keeps its start and its length. Applied on top of the
 * adjustment, never stored: releasing Shift gives the free shape back as it is now.
 */
export const perfectQuickShape = (shape: QuickShape): QuickShape => {
	const { fit } = shape;
	if (fit.kind === 'line') {
		const L = dist(fit.a, fit.b);
		if (L < 1e-6) return shape;
		const step = QUICKSHAPE_PERFECT_LINE_STEP_DEG * DEG;
		const angle = Math.round(Math.atan2(fit.b.y - fit.a.y, fit.b.x - fit.a.x) / step) * step;
		return { ...shape, fit: { ...fit, b: { x: fit.a.x + Math.cos(angle) * L, y: fit.a.y + Math.sin(angle) * L } } };
	}
	if (fit.kind === 'rect') {
		const side = (fit.w + fit.h) / 2;
		return { ...shape, fit: { ...fit, w: side, h: side, square: true } };
	}
	const r = (fit.rx + fit.ry) / 2;
	return { ...shape, fit: { ...fit, rx: r, ry: r, circle: true } };
};
