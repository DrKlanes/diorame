import type { Point } from '../../../types/strataTypes';

/**
 * The points of a line or an outline as plain numbers (x, y, x, y…) with their box. The painters go through every point of
 * every shape on every frame: two numbers side by side in one array, instead of an object per point.
 */
export type Outline = { xy: Float64Array; n: number; minX: number; minY: number; maxX: number; maxY: number };

function measure(points: readonly Point[], out: Outline): Outline {
	const n = points.length;
	if (out.xy.length < 2 * n) out.xy = new Float64Array(2 * n);
	const xy = out.xy;
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (let i = 0; i < n; i++) {
		const { x, y } = points[i];
		xy[2 * i] = x;
		xy[2 * i + 1] = y;
		if (x < minX) minX = x;
		if (x > maxX) maxX = x;
		if (y < minY) minY = y;
		if (y > maxY) maxY = y;
	}
	out.n = n; out.minX = minX; out.minY = minY; out.maxX = maxX; out.maxY = maxY;
	return out;
}

const empty = (): Outline => ({ xy: new Float64Array(0), n: 0, minX: 0, minY: 0, maxX: 0, maxY: 0 });

const kept = new WeakMap<readonly Point[], Outline>();

/** Of the points of a shape in the drawing: worked out once and kept while they live (a shape is never changed in place). */
export function outlineOf(points: readonly Point[]): Outline {
	let o = kept.get(points);
	if (!o) { o = measure(points, empty()); kept.set(points, o); }
	return o;
}

const scratch = empty();

/** Of points that last one frame (a drag's preview, a moving outline). Valid until the next call. */
export const passingOutline = (points: readonly Point[]): Outline => measure(points, scratch);
