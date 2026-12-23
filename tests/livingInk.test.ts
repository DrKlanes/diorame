// «Tinta viva» (docs/tinta-viva.md): the thick and thin of an Ink stroke walk along the line. What the contract asks
// to keep true: the marks travel and do not tremble, the line does not move, loops close, off changes nothing, each
// stroke and each layer goes at its own pace on one common rhythm, and only Ink strokes are touched.
// Not covered here: pixels (tools/living-ink, and the 0 px check against the base branch with the FX off).
import { describe, it, expect } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { inkBaseOf, inkHalfWidths, inkOutline, inkSpeed, LAYER_SPEED, type InkBase } from '../src/components/strata/canvas/livingInk';
import { inkAmount, inkFrameOf, livingInkPoints, INK_THIN } from '../src/components/strata/canvas/livingInkFrame';
import type { Projection } from '../src/components/strata/canvas/transformPoint';
import type { AppState, Point, Shape } from '../src/types/strataTypes';
import { blob, diorOf, eraser, run, straight, stroke, wavy, zigzag, type P } from './helpers/fixtures';

const CAP = 7;
const spiral = (): P[] => Array.from({ length: 160 }, (_, i) => {
	const a = i * 0.09, r = 20 + i * 0.9;
	return { x: r * Math.cos(a), y: r * Math.sin(a) };
});
const ink = (id: string, spine: P[], thickness = 20, layer = 0, extra: Partial<Shape> = {}): Shape =>
	stroke(id, 'ink', spine, thickness, layer, extra);
const baseOf = (shape: Shape): InkBase => {
	const b = inkBaseOf(shape);
	if (!b) throw new Error('not an Ink outline');
	return b;
};
const outlineOf = (b: InkBase, phase: number, force: number, amount = 1, fade = 0, back = 0): Point[] => {
	const l = new Float32Array(b.m), r = new Float32Array(b.m);
	inkHalfWidths(b, phase, force, fade, back, l, r);
	const out: Point[] = Array.from({ length: 2 * CAP + 2 * b.m }, () => ({ x: 0, y: 0 }));
	inkOutline(b, l, r, amount, out);
	return out;
};
const widths = (b: InkBase, phase: number, force = 2.5, fade = 0, back = 0): number[] => {
	const l = new Float32Array(b.m), r = new Float32Array(b.m);
	inkHalfWidths(b, phase, force, fade, back, l, r);
	return [...l, ...r];
};
const meanDiff = (a: number[], b: number[]): number => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
const on = (over: Partial<AppState['postProcessing']> = {}): AppState => ({
	...initialState,
	postProcessing: { ...initialState.postProcessing, ...over },
	postProcessingEnabled: { ...initialState.postProcessingEnabled, livingInk: true },
});
// A flat camera: one screen px per unit, nothing out of frame.
const flat = (x: number, y: number, out: Projection) => { out.x = x + 2000; out.y = y + 2000; out.scale = 1; out.opacity = 1; };
const SPINES: Record<string, () => P[]> = { straight: () => straight(), wavy: () => wavy(), zigzag, spiral };

describe('Tinta viva · only Ink strokes', () => {
	it('reads the fixed part of a real Ink outline', () => {
		for (const [name, spine] of Object.entries(SPINES)) {
			const shape = ink(name, spine());
			const b = baseOf(shape);
			expect(shape.points.length, name).toBe(2 * CAP + 2 * b.m);
			expect(b.th, name).toBeGreaterThan(10);
			expect(b.th, name).toBeLessThan(30);
			expect(b.s[b.m - 1], name).toBeGreaterThan(b.th);
		}
	});

	it('leaves every other kind of shape alone', () => {
		const frame = inkFrameOf(on(), 1);
		const others: Shape[] = [
			stroke('u', 'uniform', wavy(), 20), stroke('t', 'tapered', wavy(), 20), blob('b'), eraser('e'),
			ink('no-line', wavy(), 20, 0, { originalPoints: undefined }),
			ink('rubber', wavy(), 20, 0, { isEraser: true }),
			{ ...ink('text', wavy()), type: 'text' } as Shape,
			{ ...ink('edited', wavy()), points: ink('x', wavy()).points.slice(3) },
		];
		for (const shape of others) {
			expect(inkBaseOf(shape), shape.id).toBeNull();
			expect(livingInkPoints(shape, frame, 0, 1, flat, 4000, 4000), shape.id).toBeNull();
		}
	});
});

describe('Tinta viva · it does not change the drawing', () => {
	it('with nothing of the effect, the outline is the one the stroke has', () => {
		for (const [name, spine] of Object.entries(SPINES)) {
			const shape = ink(name, spine());
			const out = outlineOf(baseOf(shape), 123.4, 3.5, 0);
			out.forEach((p, i) => {
				expect(p.x, `${name} x${i}`).toBeCloseTo(shape.points[i].x, 6);
				expect(p.y, `${name} y${i}`).toBeCloseTo(shape.points[i].y, 6);
			});
		}
	});

	it('never writes into the stroke', () => {
		const shape = ink('a', wavy());
		const before = JSON.stringify(shape);
		for (let t = 0; t < 2; t += 0.1) livingInkPoints(shape, inkFrameOf(on(), t), 0, 1, flat, 4000, 4000);
		expect(JSON.stringify(shape)).toBe(before);
	});

	it('is off by default, and a file without it opens with it off', () => {
		expect(initialState.postProcessingEnabled.livingInk).toBe(false);
		const old = diorOf(initialState) as { postProcessing: Record<string, unknown>; postProcessingEnabled: Record<string, unknown> };
		delete old.postProcessing.livingInk; delete old.postProcessing.livingInkRate; delete old.postProcessingEnabled.livingInk;
		const opened = run(on({ livingInk: 3.5, livingInkRate: 4 }), { type: 'LOAD_PROJECT', payload: old as never });
		expect(opened.postProcessingEnabled.livingInk).toBe(false);
		expect(opened.postProcessing.livingInk).toBe(2.5);
		expect(opened.postProcessing.livingInkRate).toBe(12);
	});

	it('its settings travel in the file', () => {
		const saved = diorOf(on({ livingInk: 3.1, livingInkRate: 4 }));
		const opened = run(initialState, { type: 'LOAD_PROJECT', payload: saved as never });
		expect(opened.postProcessingEnabled.livingInk).toBe(true);
		expect(opened.postProcessing.livingInk).toBe(3.1);
		expect(opened.postProcessing.livingInkRate).toBe(4);
	});
});

describe('Tinta viva · the line does not move', () => {
	it('each edge point moves only across the line, and the centre line stays between the two edges', () => {
		for (const [name, spine] of Object.entries(SPINES)) {
			const shape = ink(name, spine());
			const b = baseOf(shape);
			const n = shape.points.length;
			for (const force of [2.5, 3.5]) for (const phase of [0, 37, 211.5]) {
				const out = outlineOf(b, phase, force);
				for (let i = 0; i < b.m; i++) {
					const stillL = shape.points[CAP + i], stillR = shape.points[n - 1 - i];
					const l = out[CAP + i], r = out[n - 1 - i];
					// Along the line (perpendicular to the direction across) nothing moves.
					expect((l.x - stillL.x) * -b.ny[i] + (l.y - stillL.y) * b.nx[i], `${name} L${i}`).toBeCloseTo(0, 6);
					expect((r.x - stillR.x) * -b.ny[i] + (r.y - stillR.y) * b.nx[i], `${name} R${i}`).toBeCloseTo(0, 6);
					// And each edge stays on its side of the centre line, never closer than the floor (or than it was).
					const least = Math.min(0.035 * b.th, b.reach[i]) - 1e-6;
					expect((l.x - b.cx[i]) * b.nx[i] + (l.y - b.cy[i]) * b.ny[i], `${name} L${i} side`).toBeGreaterThanOrEqual(least);
					expect((b.cx[i] - r.x) * b.nx[i] + (b.cy[i] - r.y) * b.ny[i], `${name} R${i} side`).toBeGreaterThanOrEqual(least);
				}
			}
		}
	});

	it('the fixed part is read once and is the same every time', () => {
		const a = baseOf(ink('a', wavy())), b = baseOf(ink('a', wavy()));
		expect([...a.cx, ...a.cy, ...a.s, a.phase0, a.drift, a.seed]).toEqual([...b.cx, ...b.cy, ...b.s, b.phase0, b.drift, b.seed]);
	});
});

describe('Tinta viva · the marks travel, they do not tremble', () => {
	it('a mark at one point of the stroke is found further along once the marks have advanced that far', () => {
		const b = baseOf(ink('a', straight()));
		const free: InkBase = { ...b, limL: new Float64Array(b.m).fill(Infinity), limR: new Float64Array(b.m).fill(Infinity) };
		const before = widths(free, 50);
		let moved = 0;
		for (const [from, to] of [[3, 9], [10, 31], [20, 21], [5, b.m - 2]]) {
			const after = widths(free, 50 + (b.s[to] - b.s[from]));
			expect(after[to]).toBeCloseTo(before[from], 4);
			expect(after[b.m + to]).toBeCloseTo(before[b.m + from], 4);
			moved += Math.abs(after[from] - before[from]);
		}
		expect(moved).toBeGreaterThan(0.5);
	});

	it('it advances in the direction the stroke was drawn', () => {
		const b = baseOf(ink('a', straight()));
		const a = widths(b, 100).slice(0, b.m), later = widths(b, 100 + (b.s[12] - b.s[8])).slice(0, b.m);
		const shifted = (k: number) => { let d = 0; for (let i = 8; i < b.m - 8; i++) d += Math.abs(later[i + k] - a[i]); return d; };
		expect(shifted(4)).toBeLessThan(shifted(0));
		expect(shifted(4)).toBeLessThan(shifted(-4));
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
		expect(inkSpeed(b, 0)).toBeCloseTo(2.3 * 2.2 * b.th * b.drift, 9);
	});

	it('the differences are fixed: the same stroke, the same pace, with or without its saved seed', () => {
		const a = ink('a', wavy());
		const old = { ...a, inkSeed: undefined };
		expect(baseOf(old).drift).toBe(baseOf({ ...old }).drift);
		expect(baseOf(old).phase0).toBe(baseOf({ ...old }).phase0);
	});
});

describe('Tinta viva · loops close', () => {
	const loop = (state: AppState, count: number, fps: number, b: InkBase, layer = 0): number[][] =>
		Array.from({ length: count + 1 }, (_, i) => {
			const f = inkFrameOf(state, i / fps, { index: i, count, fps });
			const speed = inkSpeed(b, layer);
			return widths(b, b.phase0 + speed * f.time, f.force, f.fade, speed * f.turn);
		});

	it('the frame after the last is the first, at any length, speed and layer', () => {
		for (const [count, fps] of [[150, 30], [47, 24], [30, 12], [8, 10]]) for (const layer of [0, 1, 4]) {
			const b = baseOf(ink('a', spiral(), 24, layer));
			const frames = loop(on({ livingInkRate: 0 }), count, fps, b, layer);
			expect(meanDiff(frames[count], frames[0]), `${count}@${fps} layer ${layer}`).toBeLessThan(1e-4);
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
	it('a stroke thinner than the threshold stays still, and the effect comes in gradually', () => {
		expect(inkAmount(INK_THIN.from)).toBe(0);
		expect(inkAmount(INK_THIN.to)).toBe(1);
		const mid = inkAmount((INK_THIN.from + INK_THIN.to) / 2);
		expect(mid).toBeGreaterThan(0.3);
		expect(mid).toBeLessThan(0.7);
		const shape = ink('a', wavy());
		const frame = inkFrameOf(on(), 1);
		const th = baseOf(shape).th;
		expect(livingInkPoints(shape, frame, 0, INK_THIN.from / th * 0.99, flat, 4000, 4000)).toBeNull();
		expect(livingInkPoints(shape, frame, 0, INK_THIN.to / th, flat, 4000, 4000)).not.toBeNull();
	});

	it('a stroke out of frame is not computed', () => {
		const shape = ink('a', wavy());
		const far = (x: number, y: number, out: Projection) => { out.x = x + 90000; out.y = y; out.scale = 1; out.opacity = 1; };
		expect(livingInkPoints(shape, inkFrameOf(on(), 1), 0, 1, far, 1000, 1000)).toBeNull();
	});

	it('a stroke never breaks nor crosses itself on the inside of a bend, at full force', () => {
		const shape = ink('a', zigzag(), 30);
		const b = baseOf(shape);
		for (let phase = 0; phase < 600; phase += 17) {
			const w = widths(b, phase, 3.5);
			for (let i = 0; i < b.m; i++) {
				expect(w[i]).toBeGreaterThanOrEqual(0.035 * b.th - 1e-6);
				expect(w[b.m + i]).toBeGreaterThanOrEqual(0.035 * b.th - 1e-6);
				expect(w[i]).toBeLessThanOrEqual(b.limL[i] + 1e-4);
				expect(w[b.m + i]).toBeLessThanOrEqual(b.limR[i] + 1e-4);
			}
		}
	});
});
