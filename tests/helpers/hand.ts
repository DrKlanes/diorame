// A hand drawing: the line it is after, plus its tremor, slower in the turns and at the ends, sampled as the canvas does (a
// point when the pointer is more than 3 units from the last one). Always the same for the same seed. Used by
// brushSmoothing.test.ts, blobSeam.test.ts and the page in tools/suavizado.
import type { Point } from '../../src/types/strataTypes';

export type XY = readonly [x: number, y: number];
export type HandOptions = { curved?: boolean; speed?: number; tremor?: number; seed?: number; zoom?: number };

const randomFrom = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** The line through the points, about a px at a time: a Catmull-Rom curve, or straight from one to the next. */
function trace(points: readonly XY[], curved: boolean): XY[] {
	const out: XY[] = [];
	for (let i = 0; i < points.length - 1; i++) {
		const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
		const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])));
		const along = (k: 0 | 1, t: number) => curved
			? 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)
			: p1[k] + (p2[k] - p1[k]) * t;
		for (let j = 0; j < n; j++) out.push([along(0, j / n), along(1, j / n)]);
	}
	return [...out, points[points.length - 1]];
}

/** `speed` in px of the screen per second, `tremor` in px; the points come in units of the drawing, at `zoom`. */
export function hand(points: readonly XY[], { curved = true, speed = 400, tremor = 1.1, seed = 1, zoom = 1 }: HandOptions = {}): Point[] {
	const path = trace(points, curved), random = randomFrom(seed), phase = Array.from({ length: 8 }, () => random() * 2 * Math.PI);
	const arc = [0];
	for (let i = 1; i < path.length; i++) arc.push(arc[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
	const length = arc[arc.length - 1], out: Point[] = [];
	let near = 0;
	const at = (s: number): XY => {
		while (near < arc.length - 2 && arc[near + 1] < s) near++;
		while (near > 0 && arc[near] > s) near--;
		const t = Math.min(1, Math.max(0, (s - arc[near]) / (arc[near + 1] - arc[near] || 1))), a = path[near], b = path[near + 1];
		return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
	};
	for (let s = 0, time = 0; ; time += 1 / 120) {
		const shake = (o: number) => tremor * (0.7 * Math.sin(27 * time + phase[o]) + 0.5 * Math.sin(51 * time + phase[o + 1]) + 0.35 * Math.sin(73.5 * time + phase[o + 2]) + 0.5 * (random() - 0.5));
		const [x, y] = at(Math.min(s, length)), last = out[out.length - 1], here = { x: (x + shake(0)) / zoom, y: (y + shake(4)) / zoom, pressure: 0.5 };
		if (!last || Math.hypot(here.x - last.x, here.y - last.y) > 3) out.push(here);
		if (s >= length) return out;
		const [a, b, c] = [at(Math.max(0, s - 6)), at(s), at(Math.min(length, s + 6))];
		const angle = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])), turn = Math.min(angle, 2 * Math.PI - angle);
		s += speed / 120 * Math.min(1, 0.35 + Math.min(s, length - s) / 60) * Math.max(0.15, 1 - 0.6 * Math.min(1.2, turn * 1.3));
	}
}

const around = (n: number, f: (k: number) => XY): XY[] => Array.from({ length: n }, (_, k) => f(k));
const polar = (r: number, angle: number): XY => [r * Math.cos(angle), r * Math.sin(angle)];

/** What people draw with a brush: curves that must come out clean, corners that must stay. */
export const LINES = {
	ese: { points: [[0, 60], [40, 10], [90, 10], [120, 60], [160, 105], [210, 100], [240, 50]], curved: true },
	lenta: { points: [[0, 30], [60, 40], [130, 20], [200, 35], [260, 25]], curved: true },
	bucles: { points: around(61, k => { const a = k / 6 * Math.PI; return [44 * k / 12 - 27 * Math.sin(a), -35 * (1 - Math.cos(a))]; }), curved: true },
	circulo: { points: around(41, k => polar(55, -Math.PI / 2 + k / 40 * 2.04 * Math.PI)), curved: true },
	ele: { points: [[0, 0], [0, 100], [90, 100]], curved: false },
	pico: { points: [[0, 100], [50, 0], [100, 100]], curved: false },
	estrella: { points: around(11, k => polar(k % 2 ? 24 : 60, -Math.PI / 2 + k * Math.PI / 5)), curved: false },
	zigzag: { points: around(15, k => [k * 13, k % 2 ? 40 : 0]), curved: false },
} as const satisfies Record<string, { points: readonly XY[]; curved: boolean }>;
