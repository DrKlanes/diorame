// «Tinta viva» (docs/tinta-viva.md). With the effect on the outline is built whole and smooth from the drawn line (no
// grain, nothing of the stored outline), its widths are the sample's, the marks travel, the line does not move, loops
// close, each stroke and layer goes at its own pace on one rhythm, and only Ink strokes are touched.
// Not covered here: pixels (tools/living-ink, and the 0 px check against the base branch with the FX off).
import { describe, it, expect } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { inkBaseOf, inkHalfWidths, inkOutline, inkSpeed, INK_CAP, LAYER_SPEED, type InkBase } from '../src/components/strata/canvas/livingInk';
import { inkAmount, inkFrameOf, livingInkPoints, INK_THIN } from '../src/components/strata/canvas/livingInkFrame';
import type { Projection } from '../src/components/strata/canvas/transformPoint';
import type { AppState, Point, Shape } from '../src/types/strataTypes';
import { blob, diorOf, eraser, run, straight, stroke, wavy, zigzag, type P } from './helpers/fixtures';

const CAP = INK_CAP;
const spiral = (): P[] => Array.from({ length: 160 }, (_, i) => {
	const a = i * 0.09, r = 20 + i * 0.9;
	return { x: r * Math.cos(a), y: r * Math.sin(a) };
});
const ink = (id: string, spine: P[], thickness = 20, layer = 0, extra: Partial<Shape> = {}): Shape =>
	stroke(id, 'ink', spine, thickness, layer, extra);
const baseOf = (shape: Shape): InkBase => {
	const b = inkBaseOf(shape);
	if (!b) throw new Error('not an Ink stroke');
	return b;
};
type Ink = { travel: number; force?: number; mark?: number; fade?: number; back?: number };
/** Half width of the left side at every point, then of the right side. */
const widths = (b: InkBase, o: Ink): number[] => {
	const l = new Float32Array(b.m), r = new Float32Array(b.m);
	inkHalfWidths(b, o.travel, o.back ?? 0, o.force ?? 1.9, o.mark ?? 0.65, o.fade ?? 0, l, r);
	return [...l, ...r];
};
const outlineOf = (b: InkBase, o: Ink): Point[] => {
	const l = new Float32Array(b.m), r = new Float32Array(b.m);
	inkHalfWidths(b, o.travel, o.back ?? 0, o.force ?? 1.9, o.mark ?? 0.65, o.fade ?? 0, l, r);
	const out: Point[] = Array.from({ length: 2 * CAP + 2 * b.m }, () => ({ x: 0, y: 0 }));
	inkOutline(b, l, r, out);
	return out;
};
const free = (b: InkBase): InkBase => ({ ...b, limL: new Float64Array(b.m).fill(Infinity), limR: new Float64Array(b.m).fill(Infinity) });
const meanDiff = (a: number[], b: number[]): number => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
const toLine = (p: Point, line: readonly Point[]): number => {
	let best = Infinity;
	for (let i = 1; i < line.length; i++) {
		const a = line[i - 1], c = line[i];
		const dx = c.x - a.x, dy = c.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
		best = Math.min(best, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy));
	}
	return best;
};
/** How toothed an edge is: how far each point of a side strays from the middle of its two neighbours, on average. */
const teeth = (side: readonly Point[]): number => {
	let d = 0;
	for (let i = 1; i < side.length - 1; i++) d += Math.hypot(side[i - 1].x + side[i + 1].x - 2 * side[i].x, side[i - 1].y + side[i + 1].y - 2 * side[i].y) / 2;
	return d / (side.length - 2);
};
const on = (over: Partial<AppState['postProcessing']> = {}): AppState => ({
	...initialState,
	postProcessing: { ...initialState.postProcessing, ...over },
	postProcessingEnabled: { ...initialState.postProcessingEnabled, livingInk: true },
});
// A flat camera: one screen px per unit, nothing out of frame.
const flat = (x: number, y: number, out: Projection) => { out.x = x + 2000; out.y = y + 2000; out.scale = 1; out.opacity = 1; };
const SPINES: Record<string, () => P[]> = { straight: () => straight(), wavy: () => wavy(), zigzag, spiral };

// The sample Moisés approved (muestra-sin-grano.html, upper canvas), written again from its page.
const sampleNoise = (() => {
	const hash = (n: number) => { n = (n + 0x9e3779b9) | 0; n = Math.imul(n ^ (n >>> 16), 0x85ebca6b); n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35); return (n ^ (n >>> 16)) >>> 0; };
	const n2 = (s: number, i: number) => hash(s ^ (i * 2654435761)) / 0xffffffff * 2 - 1;
	return (s: number, x: number) => { const i = Math.floor(x), f = x - i, t = f * f * (3 - 2 * f), a = n2(s, i); return a + (n2(s, i + 1) - a) * t; };
})();
const sampleWidths = (u: number, th: number, seed: number, F: number, Q: number): [number, number] => {
	const sn = sampleNoise, w = u / (th * 4 * Q), p = u / (Math.max(th * 5, 35) * Q);
	const h = th / 2 * Math.max(.12, 1 + F * (.22 * sn(seed + 4441, w) + .10 * sn(seed + 5557, w * 2.2)));
	return [h * Math.max(.3, 1 + F * (.15 * sn(seed + 7727, p) + .08 * sn(seed + 1123, p * 2.5))), h * Math.max(.3, 1 + F * (.15 * sn(seed + 8839, p + .5) + .08 * sn(seed + 2237, p * 2.5 + .5)))];
};

describe('Tinta viva · only Ink strokes', () => {
	it('reads the fixed part from the line the hand drew', () => {
		for (const [name, spine] of Object.entries(SPINES)) for (const thickness of [8, 20, 40]) {
			const shape = ink(name, spine(), thickness);
			const b = baseOf(shape);
			const line = shape.originalPoints!;
			expect(b.th, name).toBe(thickness);
			expect([b.ax[0], b.ay[0], b.ax[b.m - 1], b.ay[b.m - 1]], name).toEqual([line[0].x, line[0].y, line[line.length - 1].x, line[line.length - 1].y]);
			// Densified to a fifth of the thickness, and never far from the drawn line: smoothing only rounds its corners.
			for (let i = 1; i < b.m; i++) expect(b.s[i] - b.s[i - 1], `${name} ${thickness} step ${i}`).toBeLessThanOrEqual(Math.max(thickness / 5, 1.5) * 1.3 + 5);
			for (let i = 0; i < b.m; i++) expect(toLine({ x: b.ax[i], y: b.ay[i] }, line), `${name} ${thickness} axis ${i}`).toBeLessThan(name === 'zigzag' ? 0.35 * thickness + 2 : 1.5);
		}
	});

	it('leaves every other kind of shape alone', () => {
		const frame = inkFrameOf(on(), 1);
		const others: Shape[] = [
			stroke('u', 'uniform', wavy(), 20), stroke('t', 'tapered', wavy(), 20), blob('b'), eraser('e'),
			ink('no-line', wavy(), 20, 0, { originalPoints: undefined }),
			ink('tap', wavy(), 20, 0, { originalPoints: [{ x: 5, y: 5 }, { x: 5.5, y: 5 }] }),
			ink('rubber', wavy(), 20, 0, { isEraser: true }),
			{ ...ink('text', wavy()), type: 'text' } as Shape,
		];
		for (const shape of others) {
			expect(inkBaseOf(shape), shape.id).toBeNull();
			expect(livingInkPoints(shape, frame, 0, 1, flat, 4000, 4000), shape.id).toBeNull();
		}
	});
});

describe('Tinta viva · it does not change the drawing', () => {
	it('never writes into the stroke', () => {
		const shape = ink('a', wavy());
		const before = JSON.stringify(shape);
		for (let t = 0; t < 2; t += 0.1) livingInkPoints(shape, inkFrameOf(on(), t), 0, 1, flat, 4000, 4000);
		expect(JSON.stringify(shape)).toBe(before);
	});

	it('is off by default, and a file without it opens with it off', () => {
		expect(initialState.postProcessingEnabled.livingInk).toBe(false);
		const old = diorOf(initialState) as { postProcessing: Record<string, unknown>; postProcessingEnabled: Record<string, unknown> };
		delete old.postProcessing.livingInk; delete old.postProcessing.livingInkRate; delete old.postProcessing.livingInkMark;
		delete old.postProcessingEnabled.livingInk;
		const opened = run(on({ livingInk: 3.5, livingInkRate: 4, livingInkMark: 1 }), { type: 'LOAD_PROJECT', payload: old as never });
		expect(opened.postProcessingEnabled.livingInk).toBe(false);
		expect(opened.postProcessing.livingInk).toBe(1.9);
		expect(opened.postProcessing.livingInkRate).toBe(12);
		expect(opened.postProcessing.livingInkMark).toBe(0.65);
	});

	it('its settings travel in the file', () => {
		const saved = diorOf(on({ livingInk: 3.1, livingInkRate: 4, livingInkMark: 1 }));
		const opened = run(initialState, { type: 'LOAD_PROJECT', payload: saved as never });
		expect(opened.postProcessingEnabled.livingInk).toBe(true);
		expect(opened.postProcessing.livingInk).toBe(3.1);
		expect(opened.postProcessing.livingInkRate).toBe(4);
		expect(opened.postProcessing.livingInkMark).toBe(1);
	});
});

describe('Tinta viva · the outline is built whole and smooth, without the grain', () => {
	it('each edge is the axis plus or minus the half width of its side, across the axis: the line does not move', () => {
		for (const [name, spine] of Object.entries(SPINES)) {
			const b = baseOf(ink(name, spine()));
			const n = 2 * CAP + 2 * b.m;
			for (const force of [1.9, 3.5]) for (const travel of [0, 37, 211.5, 4000]) {
				const w = widths(b, { travel, force });
				const out = outlineOf(b, { travel, force });
				for (let i = 0; i < b.m; i++) {
					const l = out[CAP + i], r = out[n - 1 - i];
					expect(l.x, `${name} L${i}`).toBeCloseTo(b.ax[i] + b.nx[i] * w[i], 3);
					expect(l.y, `${name} L${i}`).toBeCloseTo(b.ay[i] + b.ny[i] * w[i], 3);
					expect(r.x, `${name} R${i}`).toBeCloseTo(b.ax[i] - b.nx[i] * w[b.m + i], 3);
					expect(r.y, `${name} R${i}`).toBeCloseTo(b.ay[i] - b.ny[i] * w[b.m + i], 3);
				}
			}
		}
	});

	it('nothing of the stored outline is in it: the stroke may hold any outline and the result is the same', () => {
		const shape = ink('a', wavy());
		const other = { ...shape, points: shape.points.map(p => ({ x: p.x + 50 * Math.sin(p.y), y: p.y - 30 })) };
		const at = (s: Shape) => JSON.stringify(livingInkPoints(s, inkFrameOf(on(), 1.25), 0, 1, flat, 4000, 4000));
		expect(at(other)).toBe(at(shape));
	});

	it('the edge has no teeth: far smoother than the stroke as drawn, at any instant and strength', () => {
		for (const [name, spine] of Object.entries(SPINES)) for (const thickness of [8, 20, 40]) {
			const shape = ink(name, spine(), thickness);
			const b = baseOf(shape);
			const drawn = teeth(shape.points.slice(7, 7 + (shape.points.length - 14) / 2));
			for (const force of [1, 1.9, 3.5]) for (const travel of [0, 13.3, 250.2]) {
				const out = outlineOf(b, { travel, force });
				// The zigzag's own corners are bends of the line, not grain.
				expect(teeth(out.slice(CAP, CAP + b.m)), `${name} ${thickness} · ${force} at ${travel}`).toBeLessThan(drawn * (name === 'zigzag' ? 0.6 : 0.3));
			}
		}
	});

	it('the widths are the sample\'s, number for number: same seed, thickness, strength and mark size', () => {
		for (const [name, spine] of Object.entries(SPINES)) for (const thickness of [8, 20]) {
			const b = free(baseOf(ink(name, spine(), thickness)));
			for (const [force, mark] of [[1.9, 0.65], [1, 1], [3.5, 0.2], [2.5, 1.5]]) for (const travel of [0, 91.7, 1300]) {
				const w = widths(b, { travel, force, mark });
				for (let i = 0; i < b.m; i++) {
					const [l, r] = sampleWidths(b.s[i] - b.phase0 - travel, thickness, b.seed, force, mark);
					expect(w[i], `${name} L${i}`).toBeCloseTo(Math.max(0.035 * thickness, l), 4);
					expect(w[b.m + i], `${name} R${i}`).toBeCloseTo(Math.max(0.035 * thickness, r), 4);
				}
			}
		}
	});

	it('the caps are round, as wide as the end is', () => {
		const b = baseOf(ink('a', wavy()));
		const n = 2 * CAP + 2 * b.m;
		const out = outlineOf(b, { travel: 12 });
		for (const [first, l, r] of [[0, out[CAP], out[n - 1]], [CAP + b.m, out[CAP + b.m - 1], out[CAP + b.m + CAP]]] as const) {
			const cx = (l.x + r.x) / 2, cy = (l.y + r.y) / 2, radius = Math.hypot(l.x - r.x, l.y - r.y) / 2;
			for (let j = 0; j < CAP; j++) expect(Math.hypot(out[first + j].x - cx, out[first + j].y - cy)).toBeCloseTo(radius, 3);
		}
	});

	it('a flipped stroke moves as the mirror image of the one it was', () => {
		const shape = ink('a', wavy(), 20, 0, { inkSeed: 777 });
		const mirror = (p: P) => ({ x: -p.x, y: p.y });
		const flippedShape: Shape = { ...shape, points: shape.points.map(mirror), originalPoints: shape.originalPoints!.map(mirror), inkMirrored: true };
		const a = baseOf(shape), b = baseOf(flippedShape);
		for (const travel of [0, 55, 400]) {
			const one = outlineOf(a, { travel }), two = outlineOf(b, { travel });
			const n = one.length;
			// Its left side is the mirror of the other's right side.
			for (let i = 0; i < a.m; i++) {
				expect(two[CAP + i].x).toBeCloseTo(-one[n - 1 - i].x, 3);
				expect(two[CAP + i].y).toBeCloseTo(one[n - 1 - i].y, 3);
			}
		}
	});
});

describe('Tinta viva · the marks travel, they do not tremble', () => {
	it('a mark at one point of the stroke is found further along once the ink has advanced that far', () => {
		const b = free(baseOf(ink('a', straight())));
		const before = widths(b, { travel: 50 });
		let moved = 0;
		for (const [from, to] of [[3, 9], [10, 31], [20, 21], [5, b.m - 2]]) {
			const after = widths(b, { travel: 50 + (b.s[to] - b.s[from]) });
			expect(after[to]).toBeCloseTo(before[from], 4);
			expect(after[b.m + to]).toBeCloseTo(before[b.m + from], 4);
			moved += Math.abs(after[from] - before[from]);
		}
		expect(moved).toBeGreaterThan(0.5);
	});

	it('it advances in the direction the stroke was drawn', () => {
		const b = baseOf(ink('a', straight()));
		const a = widths(b, { travel: 100 }).slice(0, b.m), later = widths(b, { travel: 100 + (b.s[12] - b.s[8]) }).slice(0, b.m);
		const shifted = (k: number) => { let d = 0; for (let i = 8; i < b.m - 8; i++) d += Math.abs(later[i + k] - a[i]); return d; };
		expect(shifted(4)).toBeLessThan(shifted(0));
		expect(shifted(4)).toBeLessThan(shifted(-4));
	});

	it('a small advance moves the edge a little: it flows', () => {
		for (const [name, spine] of Object.entries(SPINES)) {
			const b = baseOf(ink(name, spine()));
			let prev = widths(b, { travel: 100, force: 3.5 });
			for (let k = 1; k <= 40; k++) {
				const cur = widths(b, { travel: 100 + k * 0.5, force: 3.5 });
				expect(Math.max(...cur.map((v, i) => Math.abs(v - prev[i]))), `${name} step ${k}`).toBeLessThan(0.05 * b.th);
				prev = cur;
			}
		}
	});

	it('between two steps of the rhythm nothing changes', () => {
		const state = on({ livingInkRate: 12 });
		expect(inkFrameOf(state, 0.01).time).toBe(inkFrameOf(state, 0.08).time);
		expect(inkFrameOf(state, 0.09).time).not.toBe(inkFrameOf(state, 0.08).time);
		const shape = ink('a', wavy());
		const at = (t: number) => JSON.stringify(livingInkPoints(shape, inkFrameOf(state, t), 0, 1, flat, 4000, 4000));
		expect(at(0.5)).toBe(at(0.58));
		expect(at(0.59)).not.toBe(at(0.58));
	});

	it('the same frame gives the same outline, whatever was painted before', () => {
		const shape = ink('a', wavy());
		const at = (t: number) => JSON.stringify(livingInkPoints(shape, inkFrameOf(on(), t), 0, 1, flat, 4000, 4000));
		const first = at(1.25);
		at(7); at(0.3);
		expect(at(1.25)).toBe(first);
		expect(JSON.stringify(livingInkPoints(ink('a', wavy()), inkFrameOf(on(), 1.25), 0, 1, flat, 4000, 4000))).toBe(first);
	});

	it('the strength and the mark size of the frame are the ones of the drawing, inside their range', () => {
		expect(inkFrameOf(on({ livingInk: 2.2, livingInkMark: 1 }), 1)).toMatchObject({ force: 2.2, mark: 1 });
		expect(inkFrameOf(on({ livingInk: 99, livingInkMark: 99 }), 1)).toMatchObject({ force: 3.5, mark: 1.5 });
		expect(inkFrameOf(on({ livingInk: -1, livingInkMark: 0 }), 1)).toMatchObject({ force: 0.5, mark: 0.05 });
		const shape = ink('a', wavy());
		const at = (mark: number) => JSON.stringify(livingInkPoints(shape, inkFrameOf(on({ livingInkMark: mark }), 1), 0, 1, flat, 4000, 4000));
		expect(at(1)).not.toBe(at(0.65));
	});
});

describe('Tinta viva · one rhythm, nothing in step', () => {
	const steps = (rate: number): number =>
		new Set(Array.from({ length: 60 }, (_, i) => inkFrameOf(on({ livingInkRate: rate }), i / 60).time)).size;

	it('the rhythm is 12 or 4 poses per second, or continuous, for the whole drawing', () => {
		expect(steps(12)).toBe(12);
		expect(steps(4)).toBe(4);
		expect(steps(0)).toBe(60);
		expect(steps(7)).toBe(12); // anything else in a file: the default
	});

	it('each layer has its own speed, far from its neighbours', () => {
		expect(LAYER_SPEED.length).toBe(10);
		LAYER_SPEED.forEach((v, i) => {
			expect(v).toBeGreaterThanOrEqual(0.7);
			expect(v).toBeLessThanOrEqual(1.3);
			if (i) expect(Math.abs(v - LAYER_SPEED[i - 1])).toBeGreaterThanOrEqual(0.2);
		});
	});

	it('each stroke strays up to 12 % from its layer, and starts its marks somewhere else', () => {
		const bases = Array.from({ length: 40 }, (_, i) => baseOf(ink(`s${i}`, wavy(i * 13, i * 7))));
		for (const b of bases) expect(Math.abs(b.drift - 1)).toBeLessThanOrEqual(0.12);
		expect(new Set(bases.map(b => b.drift.toFixed(4))).size).toBeGreaterThan(30);
		expect(new Set(bases.map(b => Math.round(b.phase0))).size).toBeGreaterThan(30);
		const b = bases[0];
		expect(inkSpeed(b, 1) / inkSpeed(b, 0)).toBeCloseTo(LAYER_SPEED[1], 9);
		expect(inkSpeed(b, 0)).toBeCloseTo(1.3 * 2.2 * b.th * b.drift, 9);
	});
});

describe('Tinta viva · loops close', () => {
	const loop = (state: AppState, count: number, fps: number, b: InkBase, layer = 0): number[][] =>
		Array.from({ length: count + 1 }, (_, i) => {
			const f = inkFrameOf(state, i / fps, { index: i, count, fps });
			const speed = inkSpeed(b, layer);
			return widths(b, { travel: speed * f.time, back: speed * f.turn, force: f.force, mark: f.mark, fade: f.fade });
		});

	it('the frame after the last is the first, at any length, speed and layer', () => {
		for (const [count, fps] of [[150, 30], [47, 24], [30, 12], [8, 10]]) for (const layer of [0, 1, 4]) {
			const b = baseOf(ink('a', spiral(), 24, layer));
			const frames = loop(on({ livingInkRate: 0 }), count, fps, b, layer);
			expect(meanDiff(frames[count], frames[0]), `${count}@${fps} layer ${layer}`).toBeLessThan(1e-4);
			expect(meanDiff(frames[count >> 1], frames[0])).toBeGreaterThan(0.2);
		}
	});

	it('the step from the last frame to the first is one more step, not a jump', () => {
		const b = baseOf(ink('a', spiral(), 24));
		const frames = loop(on({ livingInkRate: 0 }), 150, 30, b);
		const stepsOf = frames.slice(1, 150).map((f, i) => meanDiff(f, frames[i]));
		const wrap = meanDiff(frames[0], frames[149]);
		expect(wrap).toBeGreaterThan(0);
		expect(wrap).toBeLessThanOrEqual(Math.max(...stepsOf) * 1.05);
	});

	it('with a rhythm, the turn holds a whole number of poses and still closes', () => {
		const b = baseOf(ink('a', wavy()));
		for (const [rate, count, fps, poses] of [[12, 150, 30, 60], [4, 150, 30, 20], [12, 47, 24, 24], [4, 30, 12, 10]]) {
			const frames = loop(on({ livingInkRate: rate }), count, fps, b);
			expect(new Set(frames.slice(0, count).map(f => f.join())).size, `${rate} · ${count}@${fps}`).toBe(poses);
			expect(meanDiff(frames[count], frames[0])).toBeLessThan(1e-4);
		}
	});

	it('the marks keep their size through the turn', () => {
		const b = baseOf(ink('a', spiral(), 24));
		const frames = loop(on({ livingInkRate: 0 }), 150, 30, b);
		const spread = (f: number[]) => { const m = f.reduce((s, v) => s + v, 0) / f.length; return Math.sqrt(f.reduce((s, v) => s + (v - m) * (v - m), 0) / f.length); };
		const start = spread(frames[0]), middle = spread(frames[75]);
		expect(middle).toBeGreaterThan(start * 0.7);
		expect(middle).toBeLessThan(start * 1.4);
	});
});

describe('Tinta viva · the thin and what is out of frame', () => {
	const halves = (out: Point[], b: InkBase): number[] => Array.from({ length: b.m }, (_, i) => Math.hypot(out[CAP + i].x - b.ax[i], out[CAP + i].y - b.ay[i]));

	it('a stroke thinner than the threshold is smooth, even and still; the strength comes in gradually', () => {
		expect(inkAmount(INK_THIN.from)).toBe(0);
		expect(inkAmount(INK_THIN.to)).toBe(1);
		const mid = inkAmount((INK_THIN.from + INK_THIN.to) / 2);
		expect(mid).toBeGreaterThan(0.3);
		expect(mid).toBeLessThan(0.7);
		const shape = ink('a', straight());
		const b = baseOf(shape);
		const at = (px: number, t: number) => halves(livingInkPoints(shape, inkFrameOf(on(), t), 0, px / b.th, flat, 4000, 4000)!, b);
		const spread = (f: number[]) => Math.max(...f) - Math.min(...f);
		// Thin: the plain half width everywhere, the same at any instant. No grain of the stored outline either.
		expect(spread(at(INK_THIN.from * 0.99, 1))).toBeLessThan(1e-4);
		expect(at(INK_THIN.from * 0.99, 1)[5]).toBeCloseTo(b.th / 2, 4);
		expect(at(INK_THIN.from * 0.99, 3)).toEqual(at(INK_THIN.from * 0.99, 1));
		// In between, the same marks, shallower.
		const band = spread(at((INK_THIN.from + INK_THIN.to) / 2, 1)), full = spread(at(INK_THIN.to, 1));
		expect(band).toBeGreaterThan(full * 0.2);
		expect(band).toBeLessThan(full * 0.8);
	});

	it('a stroke out of frame is not computed', () => {
		const shape = ink('a', wavy());
		const far = (x: number, y: number, out: Projection) => { out.x = x + 90000; out.y = y; out.scale = 1; out.opacity = 1; };
		expect(livingInkPoints(shape, inkFrameOf(on(), 1), 0, 1, far, 1000, 1000)).toBeNull();
	});

	it('a stroke never breaks nor crosses itself on the inside of a bend, at full force', () => {
		const b = baseOf(ink('a', zigzag(), 30));
		for (let travel = 0; travel < 600; travel += 17) {
			const w = widths(b, { travel, force: 3.5 });
			for (let i = 0; i < b.m; i++) {
				expect(w[i]).toBeGreaterThanOrEqual(0.035 * b.th - 1e-6);
				expect(w[b.m + i]).toBeGreaterThanOrEqual(0.035 * b.th - 1e-6);
				expect(w[i]).toBeLessThanOrEqual(b.limL[i] + 1e-4);
				expect(w[b.m + i]).toBeLessThanOrEqual(b.limR[i] + 1e-4);
			}
		}
		expect([...b.limL, ...b.limR].some(v => v < Infinity)).toBe(true);
		expect([...b.limL, ...b.limR].every(v => v >= b.th / 2)).toBe(true);
	});
});
