// Which curves of the file the outlines of a piece still are, to keep them with its nodes (utils/originalNodes.ts). A
// nonzero fill comes through untouched. One that went through Clipper (evenodd, a clip) comes back on its grid, starting
// anywhere and perhaps the other way round: it is walked next to its original, and only if they are the same line all the
// way round does it keep its curves. What was merged, cut or split has none.
import type { Curve } from './pathData';
import { GRID, type Piece, type Poly } from './regions';

/** An outline as it was flattened, and the curve it was. */
export type Traced = { poly: Poly; curve: Curve };

type Ring = { x: number[]; y: number[]; curve: Curve };

const snapped = (p: Poly, curve: Curve): Ring => {
	const r: Ring = { x: [], y: [], curve };
	for (let i = 0; i < p.length; i += 2) {
		const x = Math.round(p[i] * GRID), y = Math.round(p[i + 1] * GRID), n = r.x.length;
		if (!n || x !== r.x[n - 1] || y !== r.y[n - 1]) { r.x.push(x); r.y.push(y); }
	}
	while (r.x.length > 1 && r.x[0] === r.x[r.x.length - 1] && r.y[0] === r.y[r.y.length - 1]) { r.x.pop(); r.y.pop(); }
	return r;
};
const spanOf = (v: readonly number[]) => v.reduce(([a, b], n) => [Math.min(a, n), Math.max(b, n)], [Infinity, -Infinity]).join();
const boxKey = (r: Ring) => `${spanOf(r.x)} ${spanOf(r.y)}`;

/** Whether `was`, from its vertex `at` and one way round, is `is`: every vertex of it there, or on the side drawn instead. */
function sameLine(is: Ring, was: Ring, at: number, way: 1 | -1): boolean {
	const n = was.x.length, m = is.x.length;
	let j = at, steps = 0;
	for (let k = 0; k < m; k++) {
		const ax = is.x[k], ay = is.y[k], bx = is.x[(k + 1) % m], by = is.y[(k + 1) % m];
		const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
		for (;;) {
			j = (j + way + n) % n;
			if (++steps > n) return false;
			if (was.x[j] === bx && was.y[j] === by) break;
			// Clipper leaves out a vertex on a straight side: a hair, on its grid.
			if (Math.abs((was.x[j] - ax) * dy - (was.y[j] - ay) * dx) > 2 * len) return false;
		}
	}
	return steps === n;
}

function reversed({ xy, kinds, closed }: Curve): Curve {
	const back: number[] = [];
	for (let i = xy.length - 2; i >= 0; i -= 2) back.push(xy[i], xy[i + 1]);
	return { xy: back, kinds: [...kinds].reverse(), closed };
}

/** Finds the curves of the pieces of one element. */
export function tracer(from: readonly Traced[]): (piece: Piece) => Curve[] | null {
	const asIs = new Map(from.map(t => [t.poly, t.curve]));
	let byBox: Map<string, Ring[]> | null = null;
	const find = (poly: Poly): { curve: Curve; way: 1 | -1 } | null => {
		if (!byBox) {
			byBox = new Map();
			for (const t of from) { const r = snapped(t.poly, t.curve), key = boxKey(r); byBox.set(key, [...byBox.get(key) ?? [], r]); }
		}
		const is = snapped(poly, from[0].curve);
		for (const was of byBox.get(boxKey(is)) ?? []) {
			for (let at = 0; at < was.x.length; at++) {
				if (was.x[at] !== is.x[0] || was.y[at] !== is.y[0]) continue;
				for (const way of [1, -1] as const) if (sameLine(is, was, at, way)) return { curve: was.curve, way };
			}
		}
		return null;
	};
	return piece => {
		const whole = piece.map(p => asIs.get(p));
		if (whole.every(c => c !== undefined)) return whole as Curve[];
		const found = piece.map(find);
		if (!found.every(f => f !== null)) return null;
		// Written with nonzero: a hole must go round the other way from its outline, whatever the file did.
		return found.map((f, i) => (i && f!.way !== found[0]!.way ? reversed(f!.curve) : f!.curve));
	};
}
