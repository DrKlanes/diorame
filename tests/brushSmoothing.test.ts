// «Suavizado» of the Pincel (docs/suavizado-pincel.md): what it does to a stroke in each line mode, what it leaves alone, and
// that what is seen under the pen is what stays. The look is Moisés's to judge, in tools/suavizado.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SMOOTHING_PX, brushSmoothingKey, readBrushSmoothing } from '../src/constants/brushSmoothing';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { liveBrushShapes } from '../src/components/strata/canvas/liveBrushShapes';
import { diorOf, maxDiff } from './helpers/fixtures';
import { brushSmoothingFor, smoothSpine } from '../src/utils/strokeSmoothing';
import { generateInkStroke, generateTaperedStroke, generateUniformStroke, inkCentreLine } from '../src/utils/strokeGenerators';
import { LINES, hand, type HandOptions } from './helpers/hand';
import type { AppState, BrushMode, Point, Shape } from '../src/types/strataTypes';

type P = { x: number; y: number };
const MODES: BrushMode[] = ['uniform', 'tapered', 'ink', 'cleanInk'];
const ALL_ON = { uniform: true, tapered: true, ink: true, cleanInk: true }, ALL_OFF = { uniform: false, tapered: false, ink: false, cleanInk: false };
const pen = (state: Partial<AppState> = {}): AppState => ({ ...initialState, brushSmoothing: ALL_ON, tool: 'brush', brushMode: 'ink', currentBrushThickness: 14, isSymmetryEnabled: false, ...state });
const draw = (name: keyof typeof LINES, o: HandOptions = {}): Point[] => hand(LINES[name].points, { curved: LINES[name].curved, ...o });
const how = (reachPx: number = SMOOTHING_PX.medium, pxPerWorld = 1) => ({ pxPerWorld, reachPx }), OFF = how(0);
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

describe('switched off', () => {
	it('Uniforme is drawn on the line Ink has under its thick and thin', () => {
		for (const name of ['ese', 'estrella', 'bucles'] as const) for (const thickness of [3, 14, 60]) {
			const points = draw(name);
			expect(xy(smoothSpine(points, 'uniform', thickness, OFF))).toEqual(xy(inkCentreLine(points, thickness)));
		}
	});

	it('Fluido runs along it, with its belly where it was', () => {
		const points = draw('ese', { speed: 1500 }), line = inkCentreLine(points, 14), smooth = smoothSpine(points, 'tapered', 14, OFF);
		for (const p of smooth) expect(off(p, line)).toBeLessThan(1e-6);
		const split = (smooth.length - 1) / (points.length - 1);
		expect(split % 1).toBe(0);
		points.forEach((p, i) => expect(far(p, smooth[i * split])).toBeLessThan(2.5));
	});

	it('both inks are drawn on the hand’s own points, and Ink with the generator of always', () => {
		const points = draw('ese');
		for (const mode of ['ink', 'cleanInk'] as const) expect(smoothSpine(points, mode, 14, OFF)).toBe(points);
		const { shapeOriginal } = buildStrokeShapes(points, pen({ brushSmoothing: ALL_OFF }), 0);
		expect(shapeOriginal.originalPoints).toEqual(points);
		expect(shapeOriginal.points).toEqual(generateInkStroke(points, 14, shapeOriginal.inkSeed));
	});
});

describe('switched on', () => {
	it('there are three strengths', () => {
		expect(SMOOTHING_PX.soft).toBeLessThan(SMOOTHING_PX.medium);
		expect(SMOOTHING_PX.medium).toBeLessThan(SMOOTHING_PX.strong);
	});

	it.each(['ese', 'lenta', 'bucles', 'circulo'] as const)('%s: takes the tremor away in every mode, and stays near the hand', name => {
		for (const mode of MODES) for (const seed of [1, 2, 3, 4]) {
			const points = draw(name, { seed, tremor: 1.4 }), without = unrest(inkCentreLine(points, 14));
			for (const reach of Object.values(SMOOTHING_PX)) {
				const line = smoothSpine(points, mode, 14, how(reach));
				expect(unrest(inkCentreLine(line, 14))).toBeLessThan(0.6 * without);
				for (const p of line) expect(off(p, points)).toBeLessThan(0.5 * reach);
			}
		}
	});

	it('each strength goes farther from the hand than the one before', () => {
		for (const mode of MODES) {
			const away = Object.values(SMOOTHING_PX).map(reach => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => {
				const points = draw('ese', { seed, tremor: 1.6 }), line = smoothSpine(points, mode, 14, how(reach));
				return sum + points.reduce((d, p) => d + off(p, line), 0) / points.length;
			}, 0));
			expect(away[1]).toBeGreaterThan(1.1 * away[0]);
			expect(away[2]).toBeGreaterThan(1.1 * away[1]);
		}
	});

	it('leaves straight lines and round shapes as they are', () => {
		const straight = hand([[0, 0], [300, 120]], { tremor: 0 }), circle = draw('circulo', { tremor: 0 });
		for (const mode of MODES) {
			for (const p of smoothSpine(straight, mode, 14, how())) expect(Math.abs(p.x * 120 - p.y * 300) / Math.hypot(300, 120)).toBeLessThan(0.05);
			for (const p of smoothSpine(circle, mode, 14, how())) expect(Math.abs(Math.hypot(p.x, p.y) - 55)).toBeLessThan(2.2);
		}
	});

	it('Ink keeps its finish: the generator of always, with as many points of its grain as without it', () => {
		for (const name of ['ese', 'lenta', 'bucles'] as const) for (const thickness of [4, 14, 40]) {
			const points = draw(name), [on, without] = [ALL_ON, ALL_OFF].map(brushSmoothing => buildStrokeShapes(points, pen({ brushSmoothing, currentBrushThickness: thickness }), 0).shapeOriginal);
			expect(on.points).toEqual(generateInkStroke(on.originalPoints!, thickness, on.inkSeed));
			expect(on.inkSeed).toBe(without.inkSeed);
			// Its wobble goes by point: with as many, it is as fine as without the switch.
			const [now, before] = [on, without].map(s => inkCentreLine(s.originalPoints!, thickness).length);
			expect(Math.abs(now / before - 1)).toBeLessThan(0.12);
		}
	});

	it.each(MODES)('%s: a recognized shape is left as it is', mode => {
		const drawn = draw('circulo'), shape = Array.from({ length: 90 }, (_, i) => ({ x: 55 * Math.cos(i / 14), y: 55 * Math.sin(i / 14), pressure: 0.5 }));
		expect(smoothSpine(shape, mode, 14, { ...how(), hand: drawn })).toBe(shape);
	});
});

describe.each([['on', ALL_ON, SMOOTHING_PX.medium], ['off', ALL_OFF, 0]] as const)('in every mode, switched %s', (_, brushSmoothing, reach) => {
	it.each(MODES)('%s: begins and ends where the hand did, and carries its pressure', mode => {
		const points = draw('ese').map((p, i, all) => ({ ...p, pressure: i / (all.length - 1) })), before = structuredClone(points);
		const line = smoothSpine(points, mode, 14, how(reach));
		expect(points).toEqual(before);
		expect(line[0]).toEqual(points[0]);
		expect(line[line.length - 1]).toEqual(points[points.length - 1]);
		line.forEach((p, i) => { if (i) expect(p.pressure!).toBeGreaterThanOrEqual(line[i - 1].pressure!); });
	});

	it.each(MODES)('%s: the line of a dot, a flick and a stroke shorter than it is wide is the hand’s', mode => {
		const short = hand([[0, 0], [9, 5], [16, 2]], { tremor: 0.3, speed: 200 });
		for (const points of [[short[0]], short.slice(0, 2), draw('ese', { speed: 9000 }).slice(0, 3), short]) {
			const [now, before] = [brushSmoothing, undefined].map(b => buildStrokeShapes(points, { ...pen({ brushMode: mode, currentBrushThickness: 25 }), brushSmoothing: b }, 0).shapeOriginal);
			expect(now.originalPoints).toEqual(before.originalPoints);
			if (mode === 'uniform' || mode === 'tapered') expect(now.points).toEqual(before.points);
		}
	});

	it.each(['ele', 'pico', 'estrella', 'zigzag'] as const)('%s: the corners stay corners', name => {
		for (const mode of MODES) for (const r of reach ? Object.values(SMOOTHING_PX) : [0]) for (const seed of [1, 2, 3, 4, 5]) {
			const points = draw(name, { seed, tremor: 0.8 }), line = smoothSpine(points, mode, 10, how(r));
			// As near to each corner as the hand itself went.
			for (const [x, y] of LINES[name].points) expect(off({ x, y }, line)).toBeLessThan(off({ x, y }, points) + 1.2);
		}
	});

	it('is the same at any zoom: the drawing twice as big on the screen, half as big on the layer', () => {
		for (const mode of MODES) {
			const far1 = draw('ese').map(p => ({ ...p, x: p.x * 8, y: p.y * 8 })), near = far1.map(p => ({ ...p, x: p.x / 4, y: p.y / 4 }));
			const a = smoothSpine(far1, mode, 80, how(reach, 1 / 8)), b = smoothSpine(near, mode, 20, how(reach, 1 / 2));
			expect(b).toHaveLength(a.length);
			a.forEach((p, i) => expect(far(p, { x: b[i].x * 4, y: b[i].y * 4 })).toBeLessThan(1e-3));
		}
	});

	it.each(MODES)('%s: symmetry gives the same line on the other side', mode => {
		const { shapeOriginal, shapeMirrored } = buildStrokeShapes(draw('ese'), pen({ brushMode: mode, isSymmetryEnabled: true, brushSmoothing }), 0);
		expect(shapeMirrored!.originalPoints).toEqual(shapeOriginal.originalPoints!.map(p => ({ ...p, x: -p.x })));
		if (shapeOriginal.brushMode === 'ink') expect(shapeMirrored!.inkSeed).not.toBe(shapeOriginal.inkSeed);
		else expect(shapeOriginal).not.toHaveProperty('inkSeed');
	});

	it.each(MODES)('%s: what is seen under the pen are the very shapes the release commits', mode => {
		for (const isSymmetryEnabled of [false, true]) {
			const state = pen({ brushMode: mode, isSymmetryEnabled, brushSmoothing }), points = draw('ese');
			for (const n of [2, 3, 7, 40, points.length]) {
				const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points.slice(0, n), state, 0);
				expect(withoutId(liveBrushShapes(points.slice(0, n), state, 0, null)!)).toEqual(withoutId([shapeOriginal, shapeMirrored]));
			}
		}
	});

	it('the thick and thin of both inks are dealt once, with the first two points', () => {
		for (const brushMode of ['ink', 'cleanInk'] as const) {
			const points = draw('ese'), seeds = [2, 9, 40, points.length].map(n => liveBrushShapes(points.slice(0, n), pen({ brushMode, brushSmoothing }), 0, null)![0].inkSeed);
			expect(new Set(seeds).size).toBe(1);
			expect(seeds[0]).toBeTypeOf('number');
		}
	});

	it('the line reaches the pen, and what is already drawn does not dance', () => {
		for (const name of ['ese', 'circulo', 'estrella'] as const) for (const mode of MODES) {
			const points = draw(name);
			for (let n = 5; n <= points.length; n++) {
				const before = smoothSpine(points.slice(0, n - 1), mode, 14, how(reach)), now = smoothSpine(points.slice(0, n), mode, 14, how(reach)), at = points[n - 2];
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

describe('the strength of each device', () => {
	const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
	const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
	const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
	const { soft, medium } = SMOOTHING_PX, COMPUTER = { uniform: medium, tapered: medium, ink: medium, cleanInk: medium }, TABLET = { uniform: soft, tapered: soft, ink: medium, cleanInk: soft };
	const on = (userAgent: string, maxTouchPoints: number, touchFirst = false) => {
		vi.stubGlobal('navigator', { userAgent, maxTouchPoints });
		vi.stubGlobal('window', { matchMedia: () => ({ matches: touchFirst }) });
	};
	const reaches = (state: Partial<AppState> = {}) => Object.fromEntries(MODES.map(brushMode => [brushMode, brushSmoothingFor(pen({ brushMode, ...state }), 0)!.reachPx]));
	afterEach(() => { vi.unstubAllGlobals(); });

	it.each([['Windows', WINDOWS, 0], ['Windows with a touch screen or a pen display', WINDOWS, 10], ['a Mac', MAC, 0]] as const)('%s: the medium one in every mode', (_, ua, touches) => {
		on(ua, touches);
		expect(reaches()).toEqual(COMPUTER);
	});

	it.each([['an iPad, which says it is a Mac', MAC, 5, false], ['Android', ANDROID, 5, true], ['a tablet that says it is a computer', WINDOWS, 10, true]] as const)('%s: the soft one, and in Ink the medium', (_, ua, touches, touchFirst) => {
		on(ua, touches, touchFirst);
		expect(reaches()).toEqual(TABLET);
		expect(reaches({ brushSmoothing: ALL_OFF })).toEqual({ uniform: 0, tapered: 0, ink: 0, cleanInk: 0 });
	});

	it('on an iPad too, what is seen under the pen are the very shapes the release commits', () => {
		const points = draw('ese', { tremor: 1.4 }), lineOf = (brushMode: BrushMode) => buildStrokeShapes(points, pen({ brushMode }), 0).shapeOriginal.originalPoints;
		on(WINDOWS, 0);
		const computer = MODES.map(lineOf);
		on(MAC, 5);
		for (const brushMode of MODES) {
			const state = pen({ brushMode }), { shapeOriginal } = buildStrokeShapes(points, state, 0);
			expect(withoutId(liveBrushShapes(points, state, 0, null)!)).toEqual(withoutId([shapeOriginal]));
		}
		MODES.forEach((mode, i) => (mode === 'ink' ? expect(lineOf(mode)).toEqual(computer[i]) : expect(lineOf(mode)).not.toEqual(computer[i])));
	});
});

describe('under the pen', () => {
	it('a single point shows nothing yet, and the other tools are not its business', () => {
		const points = draw('ese');
		expect(liveBrushShapes(points.slice(0, 1), pen(), 0, null)).toEqual([]);
		for (const tool of ['blob', 'eraser'] as const) expect(liveBrushShapes(points, pen({ tool }), 0, null)).toBeNull();
	});
});

describe('the switch', () => {
	const kept: Record<string, string> = {};
	beforeEach(() => {
		for (const key of Object.keys(kept)) delete kept[key];
		vi.stubGlobal('window', { localStorage: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } } });
	});
	afterEach(() => { vi.unstubAllGlobals(); });

	it('comes off in every mode', () => {
		expect(readBrushSmoothing()).toEqual(ALL_OFF);
	});

	it('each line mode remembers its own, and Blob’s is another one', () => {
		let state = pen({ brushMode: 'uniform', brushSmoothing: readBrushSmoothing(), isDirty: false });
		state = appReducer(state, { type: 'TOGGLE_BRUSH_SMOOTHING' });
		state = appReducer({ ...state, brushMode: 'ink' }, { type: 'TOGGLE_BRUSH_SMOOTHING' });
		expect(state.brushSmoothing).toEqual({ ...ALL_OFF, uniform: true, ink: true });
		state = appReducer(state, { type: 'TOGGLE_BRUSH_SMOOTHING' });
		expect(state.brushSmoothing).toEqual({ ...ALL_OFF, uniform: true });
		expect(state.blobSmoothing).toBe(false);
		expect(state.isDirty).toBe(false);
		expect(kept).toEqual({ [brushSmoothingKey('uniform')]: 'true', [brushSmoothingKey('ink')]: 'false' });
		expect(readBrushSmoothing()).toEqual(state.brushSmoothing);
		expect(appReducer(state, { type: 'TOGGLE_BLOB_SMOOTHING' }).brushSmoothing).toBe(state.brushSmoothing);
	});

	it('a value that is not one, or a browser that keeps nothing, leaves it off', () => {
		kept[brushSmoothingKey('tapered')] = 'maybe';
		expect(readBrushSmoothing()).toEqual(ALL_OFF);
		vi.stubGlobal('window', { get localStorage() { throw new Error('blocked'); } });
		expect(readBrushSmoothing()).toEqual(ALL_OFF);
		expect(() => appReducer(pen(), { type: 'TOGGLE_BRUSH_SMOOTHING' })).not.toThrow();
	});
});

describe('the drawing that is kept', () => {
	const drawn = (mode: BrushMode, brushSmoothing: AppState['brushSmoothing'] = ALL_ON) => {
		const state = pen({ brushMode: mode, brushSmoothing });
		return appReducer(state, { type: 'ADD_SHAPE', payload: buildStrokeShapes(draw('ese'), state, 0).shapeOriginal });
	};
	const restyled = (state: AppState, thickness: number) => appReducer(appReducer(state, { type: 'SET_BRUSH_THICKNESS', payload: thickness }), { type: 'COMMIT_BRUSH_THICKNESS' }).shapes[0];

	it('the switch does not go into the file', () => {
		expect(JSON.stringify(diorOf(drawn('ink')))).not.toContain('brushSmoothing');
	});

	it('another thickness keeps the long clean line, also after saving and opening', () => {
		const state = drawn('ink'), opened = appReducer(initialState, { type: 'LOAD_PROJECT', payload: diorOf(state) as never });
		const shape = restyled({ ...opened, brushSmoothing: ALL_OFF }, 30);
		expect(maxDiff(shape.originalPoints!, state.shapes[0].originalPoints!)).toBeLessThan(0.00001);
		expect(shape.points).toEqual(generateInkStroke(shape.originalPoints!, 30, shape.inkSeed));
	});

	// What a drawing made before all this carries: the hand's points and, in Ink, no seed.
	const GENERATE = { uniform: generateUniformStroke, tapered: generateTaperedStroke, ink: generateInkStroke } as const;
	const THREE = ['uniform', 'tapered', 'ink'] as const;
	it.each(THREE)('a stroke of %s from before opens, and changes thickness and mode, as always: whatever the switches say', mode => {
		const points = draw('estrella'), old: Shape = { id: 'a', color: '#000000', zIndex: 0, brushMode: mode, brushThickness: 14, points: GENERATE[mode](points, 14), originalPoints: points, isEraser: false, isDrawInside: false, isDrawBehind: false };
		for (const brushSmoothing of [ALL_ON, ALL_OFF]) {
			const state = { ...appReducer(initialState, { type: 'LOAD_PROJECT', payload: diorOf(pen({ brushMode: mode, shapes: [old] })) as never }), brushSmoothing };
			// The file holds the outline to the thousandth and the line to the millionth (utils/diorFile.ts).
			expect(maxDiff(state.shapes[0].points, old.points)).toBeLessThan(0.001);
			expect(maxDiff(restyled(state, 30).points, GENERATE[mode](points, 30))).toBeLessThan(0.001);
			for (const payload of THREE) {
				const shape = appReducer(state, { type: 'SET_BRUSH_MODE', payload }).shapes[0];
				expect(maxDiff(shape.points, GENERATE[payload](points, 14))).toBeLessThan(0.001);
				expect(maxDiff(shape.originalPoints!, points)).toBeLessThan(0.00001);
				expect(shape).not.toHaveProperty('inkClean');
			}
		}
	});
});
