// Synthetic strokes for the QuickShape tests, sampled like the pointer handler samples them (a point every > 3 world
// units). Shared by quickShape.test.ts and quickShapeBlob.test.ts (v3.26.113).
import type { QuickShape } from '../../src/utils/quickShape';
import type { Point } from '../../src/types/strataTypes';

export type P = { x: number; y: number };

const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

/** Pointer samples along a polyline: a point every `gap` units, ± `noise` units of hand tremor. */
export const sample = (path: P[], { gap = 5, noise = 0, seed = 1 } = {}): Point[] => {
	const r = rng(seed);
	const out: Point[] = [];
	for (let i = 1; i < path.length; i++) {
		const a = path[i - 1], b = path[i], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / gap));
		for (let j = i === 1 ? 0 : 1; j <= n; j++) {
			out.push({ x: a.x + (b.x - a.x) * j / n + (r() - 0.5) * 2 * noise, y: a.y + (b.y - a.y) * j / n + (r() - 0.5) * 2 * noise, pressure: 0.5 });
		}
	}
	return out;
};
export const rotate = (p: P[], deg: number, cx = 0, cy = 0) => {
	const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
	return p.map(q => ({ x: cx + (q.x - cx) * c - (q.y - cy) * s, y: cy + (q.x - cx) * s + (q.y - cy) * c }));
};
export const rectPath = (w: number, h: number, x0 = 0, y0 = 0, overshoot = 0): P[] =>
	[{ x: x0 + w * 0.3, y: y0 }, { x: x0 + w, y: y0 }, { x: x0 + w, y: y0 + h }, { x: x0, y: y0 + h }, { x: x0, y: y0 }, { x: x0 + w * 0.3 + overshoot, y: y0 }];
export const ellipsePath = (rx: number, ry: number, cx = 0, cy = 0, turns = 1, t0 = 0.3): P[] =>
	Array.from({ length: 121 }, (_, i) => { const t = t0 + turns * 2 * Math.PI * i / 120; return { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) }; });

export const PX1 = { pxPerWorld: 1 };
export const kind = (s: QuickShape | null) => s?.fit.kind ?? null;
export const deg = (rad: number) => rad * 180 / Math.PI;
