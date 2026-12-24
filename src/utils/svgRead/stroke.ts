// A stroke with thickness as the outline of its ink: the left side of the line, its end, the other side back, and the
// other end. Pieces may overlap themselves (the inner side of a tight bend): filled with nonzero they are exact, and
// regions.ts unites them into a clean outline afterwards.

export type StrokeStyle = {
	/** Half the thickness. */
	half: number;
	cap: 'butt' | 'round' | 'square';
	join: 'miter' | 'round' | 'bevel';
	miterLimit: number;
	/** Lengths on, off, on, off…; empty for a solid line. */
	dashes: number[];
	dashOffset: number;
	/** How far a round end may stray from the circle. */
	tol: number;
};

/** Below this turn a vertex is a step of a flattened curve, not a corner: any join looks round there. */
const SMOOTH = 0.35;
const MAX_DASHES = 4000;

/** Points strictly between two radii of a circle, turning by `sweep` from (nx, ny). */
function fan(out: number[], px: number, py: number, nx: number, ny: number, sweep: number, st: StrokeStyle) {
	const step = 2 * Math.acos(Math.max(0, 1 - st.tol / st.half)) || 0.1;
	const n = Math.min(180, Math.ceil(Math.abs(sweep) / Math.max(step, 0.02)));
	for (let k = 1; k < n; k++) {
		const a = sweep * k / n, c = Math.cos(a), s = Math.sin(a);
		out.push(px + (nx * c - ny * s) * st.half, py + (nx * s + ny * c) * st.half);
	}
}

/** The offset to one side (the normal is the direction turned -90°) of the polyline, corners included. */
function side(p: number[], closed: boolean, st: StrokeStyle, out: number[]) {
	const n = p.length / 2, h = st.half;
	const segs = closed ? n : n - 1;
	const dir = (i: number): [number, number, number] => {
		const a = (i % n) * 2, b = ((i + 1) % n) * 2;
		const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], l = Math.hypot(dx, dy);
		return [dx / l, dy / l, l];
	};
	let [ux, uy, ul] = dir(0);
	if (!closed) out.push(p[0] + uy * h, p[1] - ux * h);
	for (let i = 0; i < segs; i++) {
		const v = ((i + 1) % n) * 2, x = p[v], y = p[v + 1];
		if (!closed && i === segs - 1) { out.push(x + uy * h, y - ux * h); break; }
		const [wx, wy, wl] = dir(i + 1);
		const cross = ux * wy - uy * wx, dot = ux * wx + uy * wy;
		// A full turn back is an outer corner on both sides.
		const angle = Math.atan2(cross, dot), turn = angle <= 1e-6 - Math.PI ? Math.PI : angle;
		// Where the two offset lines meet, as a multiple of the sum of the normals.
		const meet = h / (1 + dot);
		if (turn <= 0) {
			// Inner side: they meet if both segments are long enough; if not, through the vertex (nonzero covers the loop).
			if (Math.tan(-turn / 2) * h <= Math.min(ul, wl)) out.push(x + (uy + wy) * meet, y - (ux + wx) * meet);
			else out.push(x + uy * h, y - ux * h, x, y, x + wy * h, y - wx * h);
		} else {
			const sharp = Math.abs(turn) >= SMOOTH;
			// miterLength / thickness = 1 / sin(half the angle inside) = 1 / cos(turn / 2)
			if (sharp && st.join === 'miter' && 1 / Math.max(1e-9, Math.cos(turn / 2)) <= st.miterLimit) {
				out.push(x + (uy + wy) * meet, y - (ux + wx) * meet);
			} else {
				out.push(x + uy * h, y - ux * h);
				if (!sharp || st.join === 'round') fan(out, x, y, uy, -ux, turn, st);
				out.push(x + wy * h, y - wx * h);
			}
		}
		ux = wx; uy = wy; ul = wl;
	}
}

/** The end of an open line at (x, y), which arrives going (ux, uy). */
function cap(out: number[], x: number, y: number, ux: number, uy: number, st: StrokeStyle) {
	const h = st.half;
	if (st.cap === 'round') fan(out, x, y, uy, -ux, Math.PI, st);
	else if (st.cap === 'square') out.push(x + (uy + ux) * h, y + (uy - ux) * h, x + (ux - uy) * h, y + (uy + ux) * h);
}

const reversed = (p: number[]): number[] => {
	const out: number[] = [];
	for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]);
	return out;
};

function outline(p: number[], closed: boolean, st: StrokeStyle): number[][] {
	const n = p.length;
	if (n < 4) {
		// A line of no length: only its ends show.
		const [x, y] = p, h = st.half;
		if (st.cap === 'butt') return [];
		if (st.cap === 'square') return [[x - h, y - h, x + h, y - h, x + h, y + h, x - h, y + h]];
		const dot = [x, y - h];
		fan(dot, x, y, 0, -1, Math.PI * 2, st);
		return [dot];
	}
	const back = reversed(p);
	if (closed && n >= 6) {
		const a: number[] = [], b: number[] = [];
		side(p, true, st, a);
		side(back, true, st, b);
		return [a, b];
	}
	const out: number[] = [];
	const end = (q: number[]) => {
		const l = Math.hypot(q[n - 2] - q[n - 4], q[n - 1] - q[n - 3]);
		cap(out, q[n - 2], q[n - 1], (q[n - 2] - q[n - 4]) / l, (q[n - 1] - q[n - 3]) / l, st);
	};
	side(p, false, st, out); end(p);
	side(back, false, st, out); end(back);
	return [out];
}

/** Cuts the line into its dashes, each an open line. Null when there is nothing to cut. */
function dash(p: number[], closed: boolean, st: StrokeStyle): number[][] | null {
	let list = st.dashes;
	const total = list.reduce((a, b) => a + b, 0);
	if (!list.length || !(total > 0) || list.some(d => !(d >= 0))) return null;
	if (list.length % 2) list = [...list, ...list];
	const period = list.reduce((a, b) => a + b, 0);
	const q = closed ? [...p, p[0], p[1]] : p;
	let length = 0;
	for (let i = 2; i < q.length; i += 2) length += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
	if (length / period * list.length / 2 > MAX_DASHES) return null;
	let at = ((st.dashOffset % period) + period) % period, k = 0;
	while (at > 0 && at >= list[k]) { at -= list[k]; k = (k + 1) % list.length; }
	let left = list[k] - at;
	const out: number[][] = [];
	let cur: number[] | null = k % 2 === 0 ? [q[0], q[1]] : null;
	// From dash to gap or back, at (x, y). A dash of no length is a dot when the ends are round.
	const swap = (x: number, y: number) => {
		if (cur) { out.push(cur); cur = null; } else cur = [x, y];
		k = (k + 1) % list.length;
		left = list[k];
	};
	while (left === 0) swap(q[0], q[1]);
	for (let i = 2; i < q.length; i += 2) {
		let x = q[i - 2], y = q[i - 1];
		let seg = Math.hypot(q[i] - x, q[i + 1] - y);
		const ux = seg ? (q[i] - x) / seg : 0, uy = seg ? (q[i + 1] - y) / seg : 0;
		while (seg > left) {
			x += ux * left; y += uy * left; seg -= left;
			(cur as number[] | null)?.push(x, y);
			swap(x, y);
			while (left === 0) swap(x, y);
		}
		left -= seg;
		(cur as number[] | null)?.push(q[i], q[i + 1]);
	}
	const last = cur as number[] | null;
	if (last && last.length >= 4) out.push(last);
	return out;
}

/** Outlines of the ink of a line, to be filled together with nonzero. */
export function strokeOutline(p: number[], closed: boolean, st: StrokeStyle): number[][] {
	const cut = dash(p, closed, st);
	return cut ? cut.flatMap(d => outline(d, false, st)) : outline(p, closed, st);
}
