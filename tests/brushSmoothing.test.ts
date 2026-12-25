// «Suavizado» of the Pincel (docs/suavizado-pincel.md): what it does to a stroke in each line mode, what it leaves alone, and
// that what is seen under the pen is what stays. The look is Moisés's to judge, in tools/suavizado.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BRUSH_SMOOTHING_DEFAULTS, INK_EXTRA, INK_EXTRA_PX, brushSmoothingKey, readBrushSmoothing } from '../src/constants/brushSmoothing';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { smoothedLiveShapes } from '../src/components/strata/canvas/smoothedLiveStroke';
import { diorOf } from './helpers/fixtures';
import { smoothSpine } from '../src/utils/strokeSmoothing';
import { generateInkStroke, generateTaperedStroke, inkCentreLine } from '../src/utils/strokeGenerators';
import { LINES, hand, type HandOptions } from './helpers/hand';
import type { AppState, BrushMode, Point, Shape } from '../src/types/strataTypes';

type P = { x: number; y: number };
const MODES: BrushMode[] = ['uniform', 'tapered', 'ink'];
const ALL_ON = { uniform: true, tapered: true, ink: true }, ALL_OFF = { uniform: false, tapered: false, ink: false };
const pen = (state: Partial<AppState> = {}): AppState => ({ ...initialState, brushSmoothing: ALL_ON, tool: 'brush', brushMode: 'ink', currentBrushThickness: 14, isSymmetryEnabled: false, ...state });
const draw = (name: keyof typeof LINES, o: HandOptions = {}): Point[] => hand(LINES[name].points, { curved: LINES[name].curved, ...o });
const how = (inkExtra: number = INK_EXTRA, pxPerWorld = 1) => ({ pxPerWorld, inkExtra });
const xy = (line: readonly P[]) => line.map(({ x, y }) => ({ x, y }));
const far = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
/** How far a point is from a line. */
const off = (p: P, line: readonly P[]) => Math.min(...line.slice(1).map((b, i) => {
	const a = line[i], l = far(a, b) ** 2, t = l ? Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l)) : 0;
	return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
}));
/** How much the bend of a line changes from one step to the next, in degrees: a tremor is all change, a clean curve hardly any. */
const unrest = (line: readonly P[], step = 4) => {
	const even: P[] = [line[0]];
	for (let i = 1, left = step; i < line.length;) {
		const from = even[even.length - 1], d = far(from, line[i]);
		if (d < left) { i++; continue; }
		even.push({ x: from.x + (line[i].x - from.x) * left / d, y: from.y + (line[i].y - from.y) * left / d });
	}
	const heading = even.slice(1).map((p, i) => Math.atan2(p.y - even[i].y, p.x - even[i].x));
	const turn = heading.slice(1).map((a, i) => { const d = a - heading[i]; return (d - 2 * Math.PI * Math.round(d / 2 / Math.PI)) * 180 / Math.PI; });
	return turn.slice(1).reduce((sum, a, i) => sum + Math.abs(a - turn[i]), 0) / (turn.length - 1);
};
const withoutId = (shapes: readonly (Shape | undefined)[]) => shapes.filter(Boolean).map(s => ({ ...s, id: '' }));

describe('Uniforme and Fluido: the line Ink has under its thick and thin', () => {
	it('Uniforme is that very line', () => {
		for (const name of ['ese', 'estrella', 'bucles'] as const) for (const thickness of [3, 14, 60]) {
			const points = draw(name);
			expect(xy(smoothSpine(points, 'uniform', thickness, how()))).toEqual(xy(inkCentreLine(points, thickness)));
		}
	});

	it('Fluido runs along it, with its belly where it was', () => {
		const points = draw('ese', { speed: 1500 }), line = inkCentreLine(points, 14), smooth = smoothSpine(points, 'tapered', 14, how());
		for (const p of smooth) expect(off(p, line)).toBeLessThan(1e-6);
		const split = (smooth.length - 1) / (points.length - 1);
		expect(split % 1).toBe(0);
		points.forEach((p, i) => expect(far(p, smooth[i * split])).toBeLessThan(2.5));
	});

	it('the strength of Ink’s extra does not touch them', () => {
		for (const mode of ['uniform', 'tapered'] as const) expect(smoothSpine(draw('ese'), mode, 14, how(INK_EXTRA_PX.strong))).toEqual(smoothSpine(draw('ese'), mode, 14, how(INK_EXTRA_PX.soft)));
	});
});

describe('Ink’s extra', () => {
	it('the default is the medium one of three', () => {
		expect(INK_EXTRA).toBe(INK_EXTRA_PX.medium);
		expect(INK_EXTRA_PX.soft).toBeLessThan(INK_EXTRA_PX.medium);
		expect(INK_EXTRA_PX.medium).toBeLessThan(INK_EXTRA_PX.strong);
	});

	it.each(['ese', 'lenta', 'bucles', 'circulo'] as const)('%s: takes the tremor away, and stays near the hand', name => {
		for (const seed of [1, 2, 3, 4]) {
			const points = draw(name, { seed, tremor: 1.4 }), today = unrest(inkCentreLine(points, 14));
			for (const extra of Object.values(INK_EXTRA_PX)) {
				const line = smoothSpine(points, 'ink', 14, how(extra));
				expect(unrest(inkCentreLine(line, 14))).toBeLessThan(0.6 * today);
				for (const p of line) expect(off(p, points)).toBeLessThan(0.5 * extra);
			}
		}
	});

	it('each strength goes farther from the hand than the one before', () => {
		const away = Object.values(INK_EXTRA_PX).map(extra => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => {
			const points = draw('ese', { seed, tremor: 1.6 }), line = smoothSpine(points, 'ink', 14, how(extra));
			return sum + points.reduce((d, p) => d + off(p, line), 0) / points.length;
		}, 0));
		expect(away[1]).toBeGreaterThan(1.1 * away[0]);
		expect(away[2]).toBeGreaterThan(1.1 * away[1]);
	});

	it('leaves straight lines and round shapes as they are', () => {
		const straight = hand([[0, 0], [300, 120]], { tremor: 0 }), circle = draw('circulo', { tremor: 0 });
		for (const p of smoothSpine(straight, 'ink', 14, how())) expect(Math.abs(p.x * 120 - p.y * 300) / Math.hypot(300, 120)).toBeLessThan(0.05);
		for (const p of smoothSpine(circle, 'ink', 14, how())) expect(Math.abs(Math.hypot(p.x, p.y) - 55)).toBeLessThan(2.2);
	});

	it('keeps the thick and thin, and loses the wobble', () => {
		const { shapeOriginal } = buildStrokeShapes(draw('lenta'), pen(), 0), n = shapeOriginal.originalPoints!.length;
		expect(shapeOriginal.inkWobble).toBe(0);
		expect(shapeOriginal.points).toEqual(generateInkStroke(shapeOriginal.originalPoints!, 14, shapeOriginal.inkSeed, false, 0));
		const widths = Array.from({ length: n - 20 }, (_, i) => far(shapeOriginal.points[i + 10], shapeOriginal.points[shapeOriginal.points.length - 8 - (i + 10)]));
		expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(14 * 0.15);
	});
});

describe('in every mode', () => {
	it.each(MODES)('%s: off, the stroke is the one it always was', mode => {
		for (const name of ['ese', 'estrella'] as const) {
			const points = draw(name), before = buildStrokeShapes(points, { ...pen({ brushMode: mode, isSymmetryEnabled: true }), brushSmoothing: undefined }, 0);
			const now = buildStrokeShapes(points, pen({ brushMode: mode, isSymmetryEnabled: true, brushSmoothing: ALL_OFF }), 0);
			expect(withoutId([now.shapeOriginal, now.shapeMirrored])).toEqual(withoutId([before.shapeOriginal, before.shapeMirrored]));
			expect(now.shapeOriginal.originalPoints).toEqual(points);
			expect(now.shapeOriginal).not.toHaveProperty('inkWobble');
			expect(now.shapeOriginal).not.toHaveProperty('inkSeed');
		}
	});

	it.each(MODES)('%s: begins and ends where the hand did, and carries its pressure', mode => {
		const points = draw('ese').map((p, i, all) => ({ ...p, pressure: i / (all.length - 1) })), before = structuredClone(points);
		const line = smoothSpine(points, mode, 14, how());
		expect(points).toEqual(before);
		expect(line[0]).toEqual(points[0]);
		expect(line[line.length - 1]).toEqual(points[points.length - 1]);
		line.forEach((p, i) => { if (i) expect(p.pressure!).toBeGreaterThanOrEqual(line[i - 1].pressure!); });
	});

	it.each(MODES)('%s: a dot, a flick and a stroke shorter than it is wide do not change', mode => {
		const short = hand([[0, 0], [9, 5], [16, 2]], { tremor: 0.3, speed: 200 });
		for (const points of [[short[0]], short.slice(0, 2), draw('ese', { speed: 9000 }).slice(0, 3), short]) {
			const [on, now] = [ALL_ON, ALL_OFF].map(brushSmoothing => buildStrokeShapes(points, pen({ brushMode: mode, brushSmoothing, currentBrushThickness: 25 }), 0).shapeOriginal);
			expect(on.originalPoints).toEqual(now.originalPoints);
			if (mode !== 'ink') expect(on.points).toEqual(now.points);
		}
	});

	it.each(['ele', 'pico', 'estrella', 'zigzag'] as const)('%s: the corners stay corners', name => {
		for (const mode of MODES) for (const extra of Object.values(INK_EXTRA_PX)) for (const seed of [1, 2, 3, 4, 5]) {
			const points = draw(name, { seed, tremor: 0.8 }), line = smoothSpine(points, mode, 10, how(extra));
			// As near to each corner as the hand itself went.
			for (const [x, y] of LINES[name].points) expect(off({ x, y }, line)).toBeLessThan(off({ x, y }, points) + 1.2);
		}
	});

	it('is the same at any zoom: the drawing twice as big on the screen, half as big on the layer', () => {
		for (const mode of MODES) {
			const far1 = draw('ese').map(p => ({ ...p, x: p.x * 8, y: p.y * 8 })), near = far1.map(p => ({ ...p, x: p.x / 4, y: p.y / 4 }));
			const a = smoothSpine(far1, mode, 80, how(INK_EXTRA, 1 / 8)), b = smoothSpine(near, mode, 20, how(INK_EXTRA, 1 / 2));
			expect(b).toHaveLength(a.length);
			a.forEach((p, i) => expect(far(p, { x: b[i].x * 4, y: b[i].y * 4 })).toBeLessThan(1e-3));
		}
	});

	it.each(MODES)('%s: symmetry gives the same line on the other side', mode => {
		const { shapeOriginal, shapeMirrored } = buildStrokeShapes(draw('ese'), pen({ brushMode: mode, isSymmetryEnabled: true }), 0);
		expect(shapeMirrored!.originalPoints).toEqual(shapeOriginal.originalPoints!.map(p => ({ ...p, x: -p.x })));
		if (mode === 'ink') expect(shapeMirrored!.inkSeed).not.toBe(shapeOriginal.inkSeed);
	});

	it.each(MODES)('%s: a recognized shape is left as it is', mode => {
		const drawn = draw('circulo'), shape = Array.from({ length: 90 }, (_, i) => ({ x: 55 * Math.cos(i / 14), y: 55 * Math.sin(i / 14), pressure: 0.5 }));
		expect(smoothSpine(shape, mode, 14, { ...how(), hand: drawn })).toBe(shape);
	});
});

describe('what is seen is what stays', () => {
	it.each(MODES)('%s: under the pen, the very shapes the release commits', mode => {
		for (const isSymmetryEnabled of [false, true]) {
			const state = pen({ brushMode: mode, isSymmetryEnabled }), points = draw('ese');
			for (const n of [2, 3, 7, 40, points.length]) {
				const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points.slice(0, n), state, 0);
				expect(withoutId(smoothedLiveShapes(points.slice(0, n), state, 0, null)!)).toEqual(withoutId([shapeOriginal, shapeMirrored]));
			}
		}
	});

	it('Ink’s thick and thin are dealt once, with the first two points', () => {
		const points = draw('ese'), seeds = [2, 9, 40, points.length].map(n => smoothedLiveShapes(points.slice(0, n), pen(), 0, null)![0].inkSeed);
		expect(new Set(seeds).size).toBe(1);
	});

	it('nothing to say with the switch off, with another tool or with a single point', () => {
		const points = draw('ese');
		expect(smoothedLiveShapes(points, pen({ brushSmoothing: ALL_OFF }), 0, null)).toBeNull();
		expect(smoothedLiveShapes(points, pen({ tool: 'blob' }), 0, null)).toBeNull();
		expect(smoothedLiveShapes(points.slice(0, 1), pen(), 0, null)).toBeNull();
	});

	it('the line reaches the pen, and what is already drawn does not dance', () => {
		for (const name of ['ese', 'circulo', 'estrella'] as const) for (const mode of MODES) {
			const points = draw(name);
			for (let n = 5; n <= points.length; n++) {
				const before = smoothSpine(points.slice(0, n - 1), mode, 14, how()), now = smoothSpine(points.slice(0, n), mode, 14, how()), at = points[n - 2];
				expect(now[now.length - 1]).toEqual(points[n - 1]);
				for (const p of before) {
					const moved = off(p, now);
					expect(moved).toBeLessThan(2.6);
					if (far(p, at) > 90) expect(moved).toBeLessThan(0.4);
				}
			}
		}
	});
});

describe('the switch', () => {
	const kept: Record<string, string> = {};
	beforeEach(() => {
		for (const key of Object.keys(kept)) delete kept[key];
		vi.stubGlobal('window', { localStorage: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } } });
	});
	afterEach(() => { vi.unstubAllGlobals(); });

	it('comes on in Uniforme and Fluido, off in Ink', () => {
		expect(readBrushSmoothing()).toEqual({ uniform: true, tapered: true, ink: false });
		expect(BRUSH_SMOOTHING_DEFAULTS).toEqual(readBrushSmoothing());
	});

	it('each line mode remembers its own, and Blob’s is another one', () => {
		let state = pen({ brushMode: 'uniform', brushSmoothing: readBrushSmoothing(), isDirty: false });
		state = appReducer(state, { type: 'TOGGLE_BRUSH_SMOOTHING' });
		state = appReducer({ ...state, brushMode: 'ink' }, { type: 'TOGGLE_BRUSH_SMOOTHING' });
		expect(state.brushSmoothing).toEqual({ uniform: false, tapered: true, ink: true });
		expect(state.blobSmoothing).toBe(false);
		expect(state.isDirty).toBe(false);
		expect(kept).toEqual({ [brushSmoothingKey('uniform')]: 'false', [brushSmoothingKey('ink')]: 'true' });
		expect(readBrushSmoothing()).toEqual(state.brushSmoothing);
		expect(appReducer(state, { type: 'TOGGLE_BLOB_SMOOTHING' }).brushSmoothing).toBe(state.brushSmoothing);
	});

	it('a value that is not one, or a browser that keeps nothing, gives the default', () => {
		kept[brushSmoothingKey('tapered')] = 'maybe';
		expect(readBrushSmoothing()).toEqual(BRUSH_SMOOTHING_DEFAULTS);
		vi.stubGlobal('window', { get localStorage() { throw new Error('blocked'); } });
		expect(readBrushSmoothing()).toEqual(BRUSH_SMOOTHING_DEFAULTS);
		expect(() => appReducer(pen(), { type: 'TOGGLE_BRUSH_SMOOTHING' })).not.toThrow();
	});
});

describe('the drawing that is kept', () => {
	const drawn = (mode: BrushMode, brushSmoothing = ALL_ON) => {
		const state = pen({ brushMode: mode, brushSmoothing });
		return appReducer(state, { type: 'ADD_SHAPE', payload: buildStrokeShapes(draw('ese'), state, 0).shapeOriginal });
	};
	const restyled = (state: AppState, thickness: number) => appReducer(appReducer(state, { type: 'SET_BRUSH_THICKNESS', payload: thickness }), { type: 'COMMIT_BRUSH_THICKNESS' }).shapes[0];

	it('the switch does not go into the file', () => {
		expect(JSON.stringify(diorOf(drawn('ink')))).not.toContain('brushSmoothing');
	});

	it('another thickness keeps the clean line of Ink, also after saving and opening', () => {
		const state = drawn('ink'), opened = appReducer(initialState, { type: 'LOAD_PROJECT', payload: diorOf(state) as never });
		expect(opened.shapes[0].inkWobble).toBe(0);
		const shape = restyled(opened, 30);
		expect(shape.points).toEqual(generateInkStroke(shape.originalPoints!, 30, shape.inkSeed, false, 0));
	});

	it('one drawn without it changes thickness and mode as always, whatever the switch says now', () => {
		const state = { ...drawn('ink', ALL_OFF), brushSmoothing: ALL_ON }, points = draw('ese');
		const thick = restyled(state, 30), fluid = appReducer(state, { type: 'SET_BRUSH_MODE', payload: 'tapered' }).shapes[0];
		expect(thick.originalPoints).toEqual(points);
		expect(thick.points).toEqual(generateInkStroke(points, 30, thick.inkSeed));
		expect(fluid.originalPoints).toEqual(points);
		expect(fluid.points).toEqual(generateTaperedStroke(points, 14));
	});
});
