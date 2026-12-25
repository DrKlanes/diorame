// Blob with Suavizado is smoothed as the closed shape it is (utils/closedSmoothing.ts, docs/suavizado-pincel.md): the seam as round
// as the rest, whatever the hand did there, and the rest as it always was.
import { describe, expect, it } from 'vitest';
import { smoothOutline } from '../src/utils/closedSmoothing';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { quickShapeOutline } from '../src/utils/quickShape';
import { initialState } from '../src/constants/initialState';
import { hand, type XY } from './helpers/hand';
import type { AppState, Point } from '../src/types/strataTypes';

type P = { x: number; y: number };
const pen = (state: Partial<AppState> = {}): AppState => ({ ...initialState, tool: 'blob', blobSmoothing: true, isSymmetryEnabled: false, currentBrushThickness: 20, ...state });
const far = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
/** What Blob did until now, and the eraser still does. */
const asOpen = (points: Point[]) => buildStrokeShapes(points, pen({ tool: 'eraser' }), 0).shapeOriginal.points;

/** A round shape that ends `turns` turns later, `out` px farther from its centre. */
const round = (r: number, turns: number, out: number): XY[] => Array.from({ length: 61 }, (_, k) => {
	const a = 0.6 + k / 60 * turns * 2 * Math.PI, d = r + out * Math.max(0, k / 60 - 0.85) / 0.15;
	return [d * Math.cos(a), d * Math.sin(a)];
});
const ENDS = { 'stops short': [0.93, 0], 'just closes': [1, 0], 'goes past, inside': [1.05, -9], 'goes past, outside': [1.05, 9], 'crosses its start': [1.07, -15], 'goes well past, outside': [1.08, 15] } as const;

/** How much the outline turns within 10 px, in degrees: the most of it near the seam, and the most of it anywhere else. */
function peaks(ring: readonly P[], seam: P, near: number) {
	const even: P[] = [];
	let left = 0;
	ring.forEach((a, i) => {
		const b = ring[(i + 1) % ring.length], d = far(a, b);
		for (; left < d; left++) even.push({ x: a.x + (b.x - a.x) * left / d, y: a.y + (b.y - a.y) * left / d });
		left -= d;
	});
	const most = { seam: 0, rest: 0 };
	even.forEach((p, i) => {
		const a = even[(i + even.length - 5) % even.length], b = even[(i + 5) % even.length];
		const turn = Math.abs(Math.atan2((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x), (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y))) * 180 / Math.PI;
		const side = far(p, seam) < near ? 'seam' : 'rest';
		most[side] = Math.max(most[side], turn);
	});
	return most;
}

describe('the seam', () => {
	it.each(Object.entries(ENDS))('%s: as round as the rest', (_, [turns, out]) => {
		for (const r of [45, 120]) for (const seed of [1, 2, 3, 4, 5, 6]) {
			const drawn = hand(round(r, turns, out), { seed, tremor: 0.7 }), { seam, rest } = peaks(smoothOutline(drawn, 1), drawn[0], 40);
			expect(seam).toBeLessThan(rest + 16);
		}
	});

	it('was a peak: the instrument sees it', () => {
		for (const [turns, out] of [ENDS['goes past, inside'], ENDS['goes past, outside'], ENDS['crosses its start']]) {
			const drawn = hand(round(45, turns, out), { tremor: 0.7 });
			expect(peaks(asOpen(drawn), drawn[0], 40).seam).toBeGreaterThan(120);
		}
	});

	it('the rest of the outline is the one it always was, to the bit', () => {
		const drawn = hand(round(120, 1.03, 6), { tremor: 0.9 }), before = asOpen(drawn), now = new Set(smoothOutline(drawn, 1).map(p => `${p.x},${p.y}`));
		const away = before.filter(p => far(p, drawn[0]) > 70 && far(p, drawn[drawn.length - 1]) > 70);
		expect(away.length).toBeGreaterThan(200);
		for (const p of away) expect(now.has(`${p.x},${p.y}`)).toBe(true);
	});

	it('a corner somebody began at stays, as round as the other corners', () => {
		const star = Array.from({ length: 11 }, (_, k): XY => { const r = k % 2 ? 26 : 60, a = -Math.PI / 2 + k * Math.PI / 5; return [r * Math.cos(a), r * Math.sin(a)]; });
		for (const seed of [1, 2, 3, 4, 5, 6]) {
			const ring = smoothOutline(hand(star, { curved: false, tremor: 0.6, seed }), 1);
			const [first, ...others] = star.filter((_, k) => k < 10 && k % 2 === 0).map(([x, y]) => Math.min(...ring.map(p => far(p, { x, y }))));
			expect(first).toBeLessThan(Math.max(...others) + 1.5);
		}
	});

	it('a tip somebody began at is never cut, however small the shape and whatever the zoom', () => {
		for (const [points, inner] of [[5, 0.43], [5, 0.25], [4, 0.3], [8, 0.5], [2, 0.3]]) for (const r of [25, 40, 60]) for (const zoom of [0.25, 1]) for (const seed of [1, 2, 3]) {
			const shape = Array.from({ length: 2 * points + 1 }, (_, k): XY => { const d = k % 2 ? r * inner : r, a = -1.2 + k * Math.PI / points; return [d * Math.cos(a), d * Math.sin(a)]; });
			const ring = smoothOutline(hand(shape, { curved: false, tremor: 0.6, seed, zoom }), zoom);
			const [first, ...others] = shape.filter((_, k) => k < 2 * points && k % 2 === 0).map(([x, y]) => Math.min(...ring.map(p => far({ x: p.x * zoom, y: p.y * zoom }, { x, y }))));
			expect(first).toBeLessThan(Math.max(...others) + 5);
		}
	});

	it('a shape left open on purpose is closed straight, with its two corners rounded', () => {
		const moon = hand(round(60, 0.5, 0), { tremor: 0 }), ring = smoothOutline(moon, 1), a = moon[0], b = moon[moon.length - 1], w = far(a, b);
		// Nothing goes past the chord.
		for (const p of ring) expect(((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / w).toBeLessThan(1.5);
		expect(peaks(ring, a, 20).seam).toBeLessThan(75);
	});

	it('a recognized shape: its four corners alike, and the side it closes on straight', () => {
		const box = quickShapeOutline({ fit: { kind: 'rect', cx: 0, cy: 0, w: 160, h: 100, angle: 0, square: false }, start: { x: 3, y: -50 }, sign: 1 }, { step: 6, seam: 'flat', overlap: 0 }), ring = smoothOutline(box, 1);
		const cut = [[-80, -50], [80, -50], [80, 50], [-80, 50]].map(([x, y]) => Math.min(...ring.map(p => far(p, { x, y }))));
		expect(Math.max(...cut)).toBeLessThan(9);
		for (const p of ring) if (Math.abs(p.x) < 50) expect(Math.abs(Math.abs(p.y) - 50)).toBeLessThan(1e-6);
		for (const p of ring) if (Math.abs(p.y) < 25) expect(Math.abs(Math.abs(p.x) - 80)).toBeLessThan(1e-6);
	});

	it('is the same at any zoom', () => {
		const drawn = hand(round(80, 1.05, 9), { tremor: 0.7 }), a = smoothOutline(drawn, 1), b = smoothOutline(drawn.map(p => ({ ...p, x: p.x / 8, y: p.y / 8 })), 8);
		expect(b).toHaveLength(a.length);
		a.forEach((p, i) => expect(far(p, { x: b[i].x * 8, y: b[i].y * 8 })).toBeLessThan(1e-6));
	});
});

describe('what does not change', () => {
	const drawn = hand(round(45, 1.05, 9), { tremor: 0.7 });

	it('Blob without Suavizado, and a blob of three points', () => {
		expect(buildStrokeShapes(drawn, pen({ blobSmoothing: false }), 0).shapeOriginal.points).toEqual(drawn);
		expect(buildStrokeShapes(drawn.slice(0, 3), pen(), 0).shapeOriginal.points).toEqual(drawn.slice(0, 3));
	});

	it('symmetry: the other side is its reflection', () => {
		const { shapeOriginal, shapeMirrored } = buildStrokeShapes(drawn, pen({ isSymmetryEnabled: true }), 0);
		expect(shapeOriginal.points).toEqual(smoothOutline(drawn, 1));
		expect(shapeMirrored!.points).toEqual(shapeOriginal.points.map(p => ({ ...p, x: -p.x })));
	});

	it('any blob from four points on is a shape with area, without a hole in its numbers', () => {
		for (let n = 4; n <= drawn.length; n++) for (const zoom of [0.1, 1, 10]) {
			const ring = smoothOutline(drawn.slice(0, n), zoom);
			expect(ring.length).toBeGreaterThanOrEqual(24);
			for (const p of ring) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
		}
		for (const still of [Array(6).fill({ x: 5, y: 5 }), [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 0 }, { x: 4, y: 0 }]]) {
			for (const p of smoothOutline(still, 1)) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
		}
	});
});
