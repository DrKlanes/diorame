// From an exact outline to the points of a Blob. The canvas paints a Blob's points as control points of a soft curve
// (drawSmoothLine, utils/canvasUtils.ts: a quadratic per point, from midpoint to midpoint), and a point written twice is
// an exact corner with straight sides. So:
//   · a corner goes in twice, and a straight side between two corners is exact;
//   · along a curve the points are where the tangents at a few places meet: each quadratic then touches the outline;
//   · the curve that comes out is measured against the outline, and gets points only where it strays more than `tol`.

export type Pt = { x: number; y: number };

/** An outline between two fixed places (corners, or where a hole hangs from it) and the points in between. */
export type Span = { from: number; points: Pt[] };

/** Straight runs carry a point at least this often, as a drawn line does: the lens distortion bends point by point. */
export const MAX_RUN = 48;
/** A turn that no step of a flattened curve makes. */
const CORNER = 0.6;
/** Turn a single quadratic may cover, to start with. */
const MAX_TURN = 0.95;

type Line = { n: number; x: Float64Array; y: Float64Array; ux: Float64Array; uy: Float64Array; len: Float64Array; turn: Float64Array; long: Uint8Array };

function measure(p: readonly number[], flatTol: number): Line {
	const n = p.length / 2;
	const l: Line = { n, x: new Float64Array(n), y: new Float64Array(n), ux: new Float64Array(n), uy: new Float64Array(n), len: new Float64Array(n), turn: new Float64Array(n), long: new Uint8Array(n) };
	for (let i = 0; i < n; i++) { l.x[i] = p[i * 2]; l.y[i] = p[i * 2 + 1]; }
	for (let i = 0; i < n; i++) {
		const j = (i + 1) % n, dx = l.x[j] - l.x[i], dy = l.y[j] - l.y[i], d = Math.hypot(dx, dy) || 1e-12;
		l.ux[i] = dx / d; l.uy[i] = dy / d; l.len[i] = d;
	}
	for (let i = 0; i < n; i++) {
		const h = (i + n - 1) % n;
		l.turn[i] = Math.atan2(l.ux[h] * l.uy[i] - l.uy[h] * l.ux[i], l.ux[h] * l.ux[i] + l.uy[h] * l.uy[i]);
	}
	for (let i = 0; i < n; i++) {
		// A side much longer than a neighbour, or than a step of this bend would be, was a straight line in the file.
		const a = l.len[(i + n - 1) % n], b = l.len[(i + 1) % n];
		const bend = Math.max(Math.abs(l.turn[i]), Math.abs(l.turn[(i + 1) % n]));
		if (l.len[i] > 1 && (l.len[i] > 3 * Math.min(a, b) || l.len[i] * bend / 8 > 3 * flatTol)) l.long[i] = 1;
	}
	return l;
}

/** Outline vertices that are real corners. */
function cornersOf(l: Line, flatTol: number): number[] {
	const out: number[] = [];
	for (let i = 0; i < l.n; i++) {
		const t = Math.abs(l.turn[i]);
		if (t > CORNER || (Math.min(l.len[i], l.len[(i + l.n - 1) % l.n]) * t / 8 > 3 * flatTol)) out.push(i);
	}
	return out;
}

/** Drops repeated and nearly repeated points. */
export function tidy(p: readonly number[], eps = 0.002): number[] {
	const out: number[] = [];
	for (let i = 0; i < p.length; i += 2) {
		const n = out.length;
		if (!n || Math.hypot(p[i] - out[n - 2], p[i + 1] - out[n - 1]) > eps) out.push(p[i], p[i + 1]);
	}
	while (out.length > 2 && Math.hypot(out[0] - out[out.length - 2], out[1] - out[out.length - 1]) <= eps) out.length -= 2;
	return out;
}

const seg2 = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
	const dx = bx - ax, dy = by - ay, d = dx * dx + dy * dy;
	const t = d ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / d)) : 0;
	return (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
};

/** Evenly spaced points of a straight run from a to b, both left out. */
export function run(a: Pt, b: Pt): Pt[] {
	const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / MAX_RUN);
	return Array.from({ length: Math.max(0, n - 1) }, (_, k) => ({ x: a.x + (b.x - a.x) * (k + 1) / n, y: a.y + (b.y - a.y) * (k + 1) / n }));
}

type Knot = { i: number; tx: number; ty: number };
/** `straight`: a single side of the outline. */
type Part = { a: Knot; b: Knot; straight: boolean };
const part = (a: Knot, b: Knot): Part => ({ a, b, straight: b.i - a.i === 1 });

/** The points between two fixed places of the outline, `count` sides apart. */
function fitSpan(l: Line, from: number, count: number, softStart: boolean, softEnd: boolean, tol: number): Pt[] {
	const at = (k: number) => (from + k) % l.n;
	const X = (k: number) => l.x[at(k)], Y = (k: number) => l.y[at(k)];
	const A = { x: X(0), y: Y(0) }, B = { x: X(count), y: Y(count) };
	if (count === 1) return run(A, B);

	const tangent = (k: number): [number, number] => {
		const i = at(k), h = (i + l.n - 1) % l.n;
		const prev = k > 0 || softStart, next = k < count || softEnd;
		if (prev && next) {
			if (l.long[i]) return [l.ux[i], l.uy[i]];
			if (l.long[h]) return [l.ux[h], l.uy[h]];
			const wa = l.len[i], wb = l.len[h];
			const x = l.ux[h] * wa + l.ux[i] * wb, y = l.uy[h] * wa + l.uy[i] * wb, d = Math.hypot(x, y) || 1;
			return [x / d, y / d];
		}
		// At a corner: the first side, turned back by half of what the next one turns.
		const e = next ? i : h, half = (next ? -l.turn[at(1)] : l.turn[h]) / 2;
		if (l.long[e] || Math.abs(half) > 0.4) return [l.ux[e], l.uy[e]];
		const c = Math.cos(half), s = Math.sin(half);
		return [l.ux[e] * c - l.uy[e] * s, l.ux[e] * s + l.uy[e] * c];
	};
	const knot = (k: number): Knot => { const [tx, ty] = tangent(k); return { i: k, tx, ty }; };

	// To start with: a knot wherever a straight side begins or ends, the bend changes side, or enough has been turned.
	const ks = [0];
	let turned = 0, sign = 0;
	for (let k = 1; k < count; k++) {
		const t = l.turn[at(k)];
		const flips = Math.abs(t) > 1e-4 && sign !== 0 && Math.sign(t) !== sign;
		if (l.long[at(k)] || l.long[at(k - 1)] || flips || Math.abs(turned) + Math.abs(t) > MAX_TURN) { ks.push(k); turned = 0; }
		else turned += t;
		if (Math.abs(t) > 1e-4) sign = Math.sign(t);
	}
	ks.push(count);
	let parts: Part[] = [];
	const knots = ks.map(knot);
	for (let i = 1; i < knots.length; i++) parts.push(part(knots[i - 1], knots[i]));

	const px = (k: Knot) => X(k.i), py = (k: Knot) => Y(k.i);
	/** Where the tangents at both ends of a part meet; its middle when they do not, and the measure below decides. */
	const meet = (p: Part): Pt => {
		const ax = px(p.a), ay = py(p.a), dx = px(p.b) - ax, dy = py(p.b) - ay;
		const cross = p.a.tx * p.b.ty - p.a.ty * p.b.tx, chord = Math.hypot(dx, dy);
		const s = (dx * p.b.ty - dy * p.b.tx) / cross, t = (p.a.tx * dy - p.a.ty * dx) / cross;
		if (s > 0 && t > 0 && s < chord * 1.5 && t < chord * 1.5) return { x: ax + p.a.tx * s, y: ay + p.a.ty * s };
		return { x: ax + dx / 2, y: ay + dy / 2 };
	};

	let out: Pt[] = [];
	for (let round = 0; round < 14; round++) {
		// Points of each part.
		const mids = parts.map(p => (p.straight ? null : meet(p)));
		const lists: Pt[][] = parts.map((p, i) => {
			if (!p.straight) return [mids[i]!];
			// A straight side in a soft junction: its points mirror their neighbour across the end, so the midpoint falls on it.
			const a = { x: px(p.a), y: py(p.a) }, b = { x: px(p.b), y: py(p.b) }, len = Math.hypot(b.x - a.x, b.y - a.y);
			const before = mids[i - 1], after = mids[i + 1];
			let h = before ? Math.hypot(a.x - before.x, a.y - before.y) : 0, g = after ? Math.hypot(after.x - b.x, after.y - b.y) : 0;
			const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
			// Two sides in a row: the vertex they share is a point.
			const shared = i > 0 && !before ? [a] : [];
			if (h + g >= len * 0.98) {
				if (!h || !g) return [...shared, { x: a.x + ux * len / 2, y: a.y + uy * len / 2 }];
				const s = h / (h + g) * len;
				return [{ x: a.x + ux * s, y: a.y + uy * s }];
			}
			const p0 = { x: a.x + ux * h, y: a.y + uy * h }, p1 = { x: b.x - ux * g, y: b.y - uy * g };
			return [...shared, ...(h ? [p0] : []), ...run(p0, p1), ...(g ? [p1] : [])];
		});
		out = lists.flat();
		// The curve the canvas will draw, corner doubled at both ends, in short steps; `owner`: the part each step belongs to.
		const sx = [A.x], sy = [A.y], owner = [0];
		const ctrl = [A, A, ...out, B, B], own = [0, 0, ...lists.flatMap((list, i) => list.map(() => i)), parts.length - 1, parts.length - 1];
		let cx = A.x, cy = A.y;
		for (let i = 1; i < ctrl.length - 1; i++) {
			const c = ctrl[i], ex = (c.x + ctrl[i + 1].x) / 2, ey = (c.y + ctrl[i + 1].y) / 2;
			for (let k = 1; k <= 6; k++) {
				const t = k / 6, u = 1 - t;
				sx.push(u * u * cx + 2 * u * t * c.x + t * t * ex); sy.push(u * u * cy + 2 * u * t * c.y + t * t * ey); owner.push(own[i]);
			}
			cx = ex; cy = ey;
		}
		const first = new Int32Array(parts.length).fill(-1), last = new Int32Array(parts.length);
		for (let i = 0; i < owner.length; i++) { if (first[owner[i]] < 0) first[owner[i]] = i; last[owner[i]] = i; }

		const tol2 = tol * tol;
		const next: Part[] = [];
		let split = false;
		parts.forEach((p, i) => {
			const sides = p.b.i - p.a.i;
			if (p.straight) { next.push(p); return; }
			// Both ways: vertices against the curve, and the curve against the outline (a point thrown far away).
			let worst = 0, where = p.a.i + (sides >> 1);
			const s0 = Math.max(0, first[i] - 7), s1 = Math.min(sx.length - 1, last[i] + 7);
			const step = Math.max(1, Math.floor(sides / 24));
			for (let k = p.a.i; k <= p.b.i; k += step) {
				let best = Infinity;
				for (let q = s0; q < s1; q++) best = Math.min(best, seg2(X(k), Y(k), sx[q], sy[q], sx[q + 1], sy[q + 1]));
				if (best > worst) { worst = best; where = k; }
			}
			const k0 = Math.max(0, p.a.i - 12), k1 = Math.min(count, p.b.i + 12);
			for (let q = first[i]; q <= last[i]; q += 2) {
				let best = Infinity, near = where;
				for (let k = k0; k < k1; k++) { const d = seg2(sx[q], sy[q], X(k), Y(k), X(k + 1), Y(k + 1)); if (d < best) { best = d; near = k; } }
				if (best > worst) { worst = best; where = near; }
			}
			if (worst <= tol2) { next.push(p); return; }
			const cut = Math.max(p.a.i + 1, Math.min(p.b.i - 1, sides > 3 ? Math.round((where + p.a.i + (sides >> 1)) / 2) : where));
			const m = knot(cut);
			next.push(part(p.a, m), part(m, p.b));
			split = true;
		});
		if (!split) return out;
		parts = next;
	}
	// It does not settle: the outline itself, vertex by vertex, each one a corner.
	const exact: Pt[] = [];
	for (let k = 1; k < count; k++) { const q = { x: X(k), y: Y(k) }; exact.push(q, q); }
	return exact;
}

/**
 * The outline as spans between its corners and the vertices in `fixed` (at least one is always there: `start`). Each span
 * starts at a fixed vertex, which the caller writes twice, and carries the points up to the next one.
 */
export function fitOutline(p: readonly number[], fixed: readonly number[], flatTol: number, tol: number): Span[] {
	const l = measure(p, flatTol);
	const corners = new Set(cornersOf(l, flatTol));
	const stops = [...new Set([...corners, ...fixed])].sort((a, b) => a - b);
	if (!stops.length) stops.push(0);
	return stops.map((from, i) => {
		const to = stops[(i + 1) % stops.length];
		const count = ((to - from + l.n - 1) % l.n) + 1;
		// A fixed place in the middle of a soft curve keeps the tangent of the curve; a corner has one on each side.
		return { from, points: fitSpan(l, from, count, !corners.has(from), !corners.has(to), tol) };
	});
}

/** The vertices worth hanging a hole from: real corners first, which cost no extra points. */
export function anchorsOf(p: readonly number[], flatTol: number, most: number): number[] {
	const corners = cornersOf(measure(p, flatTol), flatTol);
	const list = corners.length >= 3 ? corners : Array.from({ length: p.length / 2 }, (_, i) => i);
	if (list.length <= most) return list;
	return Array.from({ length: most }, (_, i) => list[Math.floor(i * list.length / most)]);
}
