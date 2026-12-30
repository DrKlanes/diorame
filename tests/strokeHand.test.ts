// Suavizado and Orgánico after drawing (utils/strokeHand.ts, docs/trazo-vivo.md): put on and taken off, a stroke is the one it was,
// wherever it has been taken since; and a hand that is not (or is no longer) of its stroke moves nothing.
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/utils/newInterface', () => ({ NEW_INTERFACE: true }));
import { appReducer } from '../src/components/strata/StrataContext';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { noteSample, withHand } from '../src/components/strata/canvas/drawnHand';
import { organicWiggle } from '../src/components/strata/canvas/pointerMath';
import { diorText } from '../src/utils/diorFile';
import { DIOR_FORMAT_VERSION } from '../src/utils/projectMeta';
import { asTheLayerHasIt } from '../src/utils/layerSwitches';
import { pack, unpack } from '../src/utils/packedNumbers';
import { handPoints } from '../src/utils/handWeight';
import { handThatHolds } from '../src/utils/strokeHand';
import { base, byId, diorOf, maxDiff, picture, run, setThickness, zOf, type Action } from './helpers/fixtures';
import type { AppState, BrushMode, Point, Shape } from '../src/types/strataTypes';

const LINES: BrushMode[] = ['uniform', 'tapered', 'ink', 'cleanInk'];
const OFF = { uniform: false, tapered: false, ink: false, cleanInk: false };
const load = (json: unknown): AppState => appReducer(base(), { type: 'LOAD_PROJECT', payload: json as never });
const again = (state: AppState): AppState => ({ ...load(diorOf(state)), tool: state.tool });

/** A wavering hand, a sample every few px, as the handlers take them. */
const drawn = (state: AppState, at = 0, turns = 1): Point[] => {
	const points: Point[] = [];
	let phase = 123.456 + at;
	for (let i = 0; i < 90; i++) {
		const a = i / 90 * Math.PI * 2 * turns, x = 140 * Math.cos(a) + 6 * Math.sin(i * 1.7) + at, y = 90 * Math.sin(a) + 5 * Math.cos(i * 2.3);
		let px = x, py = y;
		if (i && state.isOrganicMode && state.tool === 'blob') ({ phase, finalX: px, finalY: py } = organicWiggle(phase, x, y, points[points.length - 1]));
		const sample = { x: px, y: py, pressure: 0.5 };
		points.push(sample);
		noteSample(sample, x, y, phase);
	}
	return points;
};
const draw = (kept: AppState, id: string, at = 0): AppState => {
	const state = asTheLayerHasIt(kept), points = drawn(state, at), z = zOf(state.currentLayerIndex);
	const { shapeOriginal, shapeMirrored } = withHand(buildStrokeShapes(points, state, z), points, state, z);
	const shapes = [{ ...shapeOriginal, id }, ...(shapeMirrored ? [{ ...shapeMirrored, id: id + '-m' }] : [])];
	return run(kept, { type: 'ADD_SHAPES', payload: shapes });
};
const brush = (mode: BrushMode, on = false, more: Partial<AppState> = {}): AppState => ({ ...base(mode, 14), brushSmoothing: { ...OFF, [mode]: on }, drawingZoom: 1.3, ...more });
const blob = (on?: 'smooth' | 'organic', more: Partial<AppState> = {}): AppState => ({ ...base(), tool: 'blob', isOrganicMode: on === 'organic', blobSmoothing: on === 'smooth', drawingZoom: 1.3, ...more });

const press = { brush: { type: 'TOGGLE_BRUSH_SMOOTHING' }, smooth: { type: 'TOGGLE_BLOB_SMOOTHING' }, organic: { type: 'TOGGLE_ORGANIC_MODE' } } satisfies Record<string, Action>;
/** How far two versions of a shape are, in its outline and in its line. */
const apart = (a: Shape, b: Shape): number => Math.max(maxDiff(a.points, b.points), a.originalPoints || b.originalPoints ? maxDiff(a.originalPoints ?? [], b.originalPoints ?? []) : 0);
const expectSame = (a: AppState, b: AppState, within: number) => {
	expect(a.shapes.map(s => s.id)).toEqual(b.shapes.map(s => s.id));
	a.shapes.forEach((s, i) => expect(apart(s, b.shapes[i])).toBeLessThanOrEqual(within));
};
const expectOther = (a: AppState, b: AppState) => a.shapes.forEach((s, i) => expect(apart(s, b.shapes[i])).toBeGreaterThan(0.01));

const at = (layerIndex = 0) => ({ layerIndex });
const by = (rotation: number, scale: number, more = {}): Action => ({ type: 'TRANSFORM_LAYER', payload: { ...at(), transform: { rotation, scale, dx: 5.4321, dy: -1.2345, centerX: 10, centerY: 20, ...more } } });
const flip = (direction: 'horizontal' | 'vertical'): Action => ({ type: 'FLIP_LAYER', payload: { ...at(), direction, centerX: 7.7, centerY: -3.3 } });
const MOVES: [string, Action[]][] = [
	['moved', [{ type: 'MOVE_LAYER', payload: { ...at(), deltaX: 12.3456789, deltaY: -98.7654321 } }]],
	['turned', [by(0.7, 1)]],
	['larger', [by(-0.2, 3.7)]],
	['smaller', [by(0, 0.2)]],
	['stretched', [by(-0.4, 1, { scaleX: 1.7, scaleY: 0.35 })]],
	['flipped', [flip('horizontal')]],
	['all of it', [by(0.7, 1.4), flip('vertical'), by(-0.4, 1, { scaleX: 1.7, scaleY: 0.35 }), { type: 'MOVE_LAYER', payload: { ...at(), deltaX: 3, deltaY: 4 } }, flip('horizontal'), by(1.1, 0.6)]],
	['all the layers at once', [{ type: 'TRANSFORM_ALL_LAYERS', payload: { rotation: 0.3, scale: 1.2, dx: 4, dy: 5, centerX: 1, centerY: 2 } }, { type: 'FLIP_ALL_LAYERS', payload: { direction: 'horizontal', centerX: 3, centerY: 0 } }]],
];

afterEach(() => { vi.restoreAllMocks(); });

describe('drawing', () => {
	it.each([...LINES.flatMap(m => [brush(m), brush(m, true)]), blob(), blob('smooth'), blob('organic')].map(s => [s.tool + ' ' + s.brushMode + ' ' + (s.brushSmoothing[s.brushMode] || s.blobSmoothing || s.isOrganicMode), s] as const))('%s: the same stroke as today, and the hand beside it', (_, state) => {
		for (const isSymmetryEnabled of [false, true]) {
			const points = drawn({ ...state, isSymmetryEnabled }), today = buildStrokeShapes(points, { ...state, isSymmetryEnabled }, 0), is = withHand(today, points, { ...state, isSymmetryEnabled }, 0);
			for (const key of ['shapeOriginal', 'shapeMirrored'] as const) {
				if (!today[key]) { expect(is[key]).toBeUndefined(); continue; }
				const { hand, ...rest } = is[key]!;
				expect(rest).toEqual(today[key]);
				expect(hand).toBeDefined();
			}
		}
	});

	it('when the line is the hand it is not kept twice; and a tap, a very short stroke and the eraser get none', () => {
		expect(byId(draw(brush('ink'), 'a'), 'a').hand).not.toHaveProperty('xy');
		expect(byId(draw(blob(), 'a'), 'a').hand).not.toHaveProperty('xy');
		for (const [state, n] of [[brush('ink'), 3], [{ ...brush('uniform'), currentBrushThickness: 9000 }, 90], [{ ...blob('organic'), tool: 'eraser' as const }, 90]] as const) {
			const points = drawn(state as AppState).slice(0, n);
			expect(withHand(buildStrokeShapes(points, state as AppState, 0), points, state as AppState, 0).shapeOriginal).not.toHaveProperty('hand');
		}
	});

	it('a shape that was recognized gets none: its points are not of a hand', () => {
		const state = brush('uniform', true), points = drawn(state).map(p => ({ ...p }));
		expect(withHand(buildStrokeShapes(points, state, 0), points, state, 0).shapeOriginal).not.toHaveProperty('hand');
	});
});

describe('there and back', () => {
	const cases: [string, AppState, Action][] = [
		...LINES.flatMap((m): [string, AppState, Action][] => [[m, brush(m), press.brush], [m + ', drawn smooth', brush(m, true), press.brush]]),
		['blob, Suavizado', blob(), press.smooth], ['blob, Orgánico', blob(), press.organic],
		['blob drawn smooth', blob('smooth'), press.smooth], ['blob drawn organic', blob('organic'), press.organic],
	];
	describe.each(cases)('%s', (_, tool, toggle) => {
		const first = draw(draw({ ...tool, isSymmetryEnabled: true }, 'a'), 'b', 40);

		it('as it was, point by point; and the second time, as the first', () => {
			const on = run(first, toggle), off = run(on, toggle), twice = run(off, toggle);
			expectOther(on, first);
			expectSame(off, first, 0);
			expectSame(twice, on, 0);
		});

		it('what it becomes is what it would have been, drawn that way', () => {
			if (toggle === press.organic && !tool.isOrganicMode) return;   // its tremor is another one: today it is by chance
			const other = asTheLayerHasIt(run(tool, toggle));
			const wanted = draw(draw({ ...other, isSymmetryEnabled: true }, 'a'), 'b', 40);
			if (toggle === press.organic) return;
			expectSame(run(first, toggle), wanted, 1e-9);
		});

		it.each(MOVES)('%s', (_name, moves) => {
			const on = run(first, toggle);
			// Pressed before or after it is taken elsewhere, it is the same; and what was there comes back.
			const there = run(first, ...moves), pressed = run(there, toggle);
			expectOther(pressed, there);
			if (toggle !== press.organic || tool.isOrganicMode) expectSame(pressed, run(on, ...moves), 1e-6);
			expectSame(run(on, ...moves, toggle), there, 1e-6);
			expectSame(run(pressed, toggle), there, 1e-9);
			expectSame(run(pressed, toggle, toggle), pressed, 1e-9);
			// And saved and opened in between, to what a file rounds.
			expectSame(run(again(there), toggle, toggle), there, 0.002);
			expectSame(run(again(run(on, ...moves)), toggle), there, 0.002);
			expectSame(run(again(run(on, ...moves)), toggle, toggle), run(on, ...moves), 0.002);
			expectSame(run(again(run(pressed, toggle)), toggle), pressed, 0.002);
		});

		it('put onto the layer below', () => {
			const two = run({ ...first, isSymmetryEnabled: false }, { type: 'ADD_LAYER' });
			const upper = draw(two, 'c', 15), merged = run(upper, { type: 'MERGE_LAYER_DOWN' });
			expect(merged.totalLayers).toBe(upper.totalLayers - 1);
			const on = run(merged, toggle);
			expectOther(on, merged);
			expectSame(run(on, toggle), merged, 1e-9);
		});

		it('copied and pasted, also through the store of the clipboard', () => {
			const copy = (s: AppState, shapes = s.shapes): Action => ({ type: 'PASTE_LAYERS', payload: { layers: [{ index: 0, position: 0, shapes, renderMode: 'flat', gradParams: s.layerGradParams[0] }] as never, images: {}, dx: 33.3, dy: -7 } });
			const pasted = run(first, { type: 'ADD_LAYER' }, copy(first, structuredClone(first.shapes))), n = first.shapes.length;
			expect(pasted.shapes).toHaveLength(2 * n);
			const on = run(pasted, toggle), off = run(on, toggle);
			pasted.shapes.forEach((s, i) => {
				if (i < n) { expect(on.shapes[i]).toBe(s); return; }
				expect(apart(on.shapes[i], s)).toBeGreaterThan(0.01);
				expect(apart(off.shapes[i], s)).toBeLessThan(1e-9);
			});
		});
	});

	it.each(LINES)('%s, with its line and its thickness changed, before and after being turned, and saved', mode => {
		const first = draw({ ...brush(mode), isSymmetryEnabled: true }, 'a');
		const steps: Action[] = [...setThickness(31), by(0.6, 1.3), { type: 'SET_BRUSH_MODE', payload: mode === 'ink' ? 'tapered' : 'ink' }, flip('horizontal'), by(0.2, 1, { scaleX: 1.4, scaleY: 0.8 }), ...setThickness(9), flip('vertical')];
		let was = first, on = run(first, press.brush);
		for (const step of steps) {
			was = run(was, step);
			on = run(on, step);
			expectSame(run(on, press.brush, press.brush), on, 1e-6);
			// The noise of a stroke that becomes Ink comes from its line as it is then, as always: smooth or not, it is another one.
			const isSameNoise = was.shapes[0].inkSeed === on.shapes[0].inkSeed;
			const line = (s: AppState): AppState => (isSameNoise ? s : { ...s, shapes: s.shapes.map(x => ({ ...x, points: [] })) });
			expectSame(line(run(on, press.brush)), line(was), 1e-6);
			expectSame(line(run(was, press.brush)), line(on), 1e-6);
			expectSame(run(again(was), press.brush, press.brush), was, 0.002);
		}
	});
});

describe('the button', () => {
	const shown = (s: AppState) => { const is = asTheLayerHasIt(s); return is.tool === 'brush' ? is.brushSmoothing[is.brushMode] : is.isOrganicMode ? 'organic' : is.blobSmoothing; };

	it('says how the last one of the layer is, and with none of them what was chosen', () => {
		let s = draw(brush('uniform', true), 'a');
		s = { ...s, brushSmoothing: OFF };
		expect(shown(s)).toBe(true);
		const below = run(s, { type: 'ADD_LAYER' });
		expect(shown(below)).toBe(false);
		expect(asTheLayerHasIt(below)).toBe(below);
		expect(shown(run(below, { type: 'SET_CURRENT_LAYER', payload: 0 }))).toBe(true);
		expect(shown({ ...again(s), brushMode: 'uniform' })).toBe(true);
		expect(shown(draw({ ...draw(blob(), 'x'), isOrganicMode: true }, 'y', 9))).toBe(false);
	});

	it('is one step that comes and goes with undo; without strokes to change it is a choice, and no step', () => {
		const s = draw(draw(brush('tapered'), 'a'), 'b', 30), on = run(s, press.brush);
		expect(on.historyIndex).toBe(s.historyIndex + 1);
		expect(on.isDirty).toBe(true);
		const back = run(on, { type: 'UNDO' });
		expect(back.shapes).toBe(s.shapes);
		expect([shown(on), shown(back), shown(run(back, { type: 'REDO' }))]).toEqual([true, false, true]);
		for (const [state, toggle] of [[brush('ink'), press.brush], [blob(), press.organic]] as const) {
			const chosen = run(state, toggle);
			expect(chosen.history).toBe(state.history);
			expect(chosen.isDirty).toBe(state.isDirty);
			expect(shown(chosen)).toBe(toggle === press.brush ? true : 'organic');
		}
	});

	it('with some of each, it makes them all like the last one is not', () => {
		const one = draw(brush('uniform', true), 'a'), mixed: AppState = { ...one, shapes: [...one.shapes, ...draw(brush('uniform'), 'b', 30).shapes] };
		expect(shown(mixed)).toBe(false);
		const on = run(mixed, press.brush);
		expect(on.shapes.map(s => s.hand!.on)).toEqual(['smooth', 'smooth']);
		expect(on.shapes[0]).toBe(mixed.shapes[0]);
		expect(run(on, press.brush).shapes.map(s => s.hand!.on)).toEqual([undefined, undefined]);
	});

	it('changes only what the tool in hand drew, in the active layer', () => {
		const lines = draw(brush('uniform'), 'line'), both = draw({ ...lines, tool: 'blob' }, 'blob');
		const s = run({ ...both, shapes: [...both.shapes, picture('i', 'pic', 1, 2)] }, { type: 'ADD_LAYER' });
		const other = draw({ ...s, tool: 'brush' }, 'other'), same = (a: AppState, b: AppState) => a.shapes.filter((x, i) => x !== b.shapes[i]).map(x => x.id);
		expect(same(run(other, press.brush), other)).toEqual(['other']);
		const first = run(other, { type: 'SET_CURRENT_LAYER', payload: 0 });
		expect(same(run({ ...first, tool: 'blob' }, press.organic), first)).toEqual(['blob']);
		expect(same(run({ ...first, tool: 'brush' }, press.brush), first)).toEqual(['line']);
		expect(same(run({ ...first, tool: 'eraser' }, press.smooth, press.organic), first)).toEqual([]);
	});

	it('Suavizado and Orgánico are never together', () => {
		const s = run(draw(blob(), 'a'), press.smooth);
		expect([shown(s), s.isOrganicMode]).toEqual([true, false]);
		const t = run(s, press.organic);
		expect([shown(t), t.blobSmoothing, t.shapes[0].hand!.on]).toEqual(['organic', false, 'organic']);
		expectSame(run(run(t, press.smooth), press.smooth), draw(blob(), 'a'), 0);
	});
});

describe('a hand that is not of its stroke', () => {
	const file = (s: AppState) => diorOf(s) as unknown as { shapes: Shape[] };
	const tools: [string, AppState, Action][] = [...LINES.flatMap((m): [string, AppState, Action][] => [[m, brush(m), press.brush], [m + ' smooth', brush(m, true), press.brush]]), ['blob smooth', blob('smooth'), press.smooth], ['blob organic', blob('organic'), press.organic]];

	it.each(tools)('%s: moved in an older app, which left the hand behind, it stays where it is', (_, tool, toggle) => {
		const json = file(draw(tool, 'a')), move = (p: Point) => ({ ...p, x: p.x + 60, y: p.y - 25 });
		const s = json.shapes[0], ownLine = !s.hand!.xy;
		json.shapes[0] = { ...s, points: s.points.map(move), ...(s.originalPoints && { originalPoints: s.originalPoints.map(move) }) };
		const opened = { ...load(json), tool: tool.tool };
		if (ownLine) {
			// Its line is the hand, and it went with it: smoothed, it is smoothed where it is.
			const on = run(opened, toggle);
			expect(maxDiff(on.shapes[0].originalPoints!, run(draw(tool, 'a'), toggle).shapes[0].originalPoints!, -60, 25)).toBeLessThan(0.01);
			return;
		}
		expect(handThatHolds(opened.shapes[0])).toBeNull();
		expect(run(opened, toggle).shapes[0]).toBe(opened.shapes[0]);
	});

	it.each(tools)('%s: damaged or made up, the stroke is the one in the file', (_, tool, toggle) => {
		const good = file(draw(tool, 'a')).shapes[0], hand = good.hand! as Record<string, unknown>;
		const bad: unknown[] = [null, 7, 'x', [], {}, { px: 1 }, { ...hand, px: 0 }, { ...hand, px: 'a' }, { ...hand, on: 'other' }, { ...hand, xy: '!!' }, { ...hand, xy: '____________________' }, { ...hand, xy: 'AAAA' },
			{ ...hand, xy: [1, 2, 3] }, { ...hand, xy: [0, 0, 1e9, 1e9, 2e9, 0, 5, 5, 9, 9] }, { ...hand, on: tool.tool === 'brush' ? 'organic' : 'smooth', xy: 'AAAAAAAAAA' }, { ...hand, moved: [0, 0, 0, 0, 0, 0] }, { ...hand, made: [1, 2] }, { ...hand, moved: [1, 0, 0, 1, 40, 0] }];
		for (const h of bad) {
			const opened = { ...load({ ...file(draw(tool, 'a')), shapes: [{ ...good, hand: h }] }), tool: tool.tool };
			expect(opened.shapes).toHaveLength(1);
			const pressed = run(opened, toggle);
			if (pressed.shapes[0] !== opened.shapes[0]) expect(maxDiff([pressed.shapes[0].points[0]], [opened.shapes[0].points[0]])).toBeLessThan(40);
			expect(apart(opened.shapes[0], good)).toBe(0);
		}
	});
});

describe('the file', () => {
	it('opening makes nothing again, and saved again it is the same', () => {
		for (const tool of [brush('uniform'), brush('ink'), brush('cleanInk', true), blob(), blob('organic'), blob('smooth')]) {
			const once = diorOf(run(draw({ ...tool, isSymmetryEnabled: true }, 'a'), by(0.3, 1.1))) as { shapes: Shape[] };
			let file = once;
			for (let i = 0; i < 5; i++) { file = diorOf(load(file)) as { shapes: Shape[] }; expect(file.shapes).toEqual(once.shapes); }
		}
	});

	it('without the hand it is the file of today, but for the blob whose outline is the hand', () => {
		const data = { formatVersion: DIOR_FORMAT_VERSION, shapes: draw(draw(brush('tapered', true), 'a'), 'b', 20).shapes };
		const bare = { ...data, shapes: data.shapes.map(({ hand: _hand, ...s }) => s) };
		expect(diorText(data, false)).toBe(diorText(bare));
		expect(diorText(data)).not.toBe(diorText(bare));
	});

	it('it counts for what it weighs, in the drawing and in a file', () => {
		const [shape] = draw(brush('uniform', true), 'a').shapes, [written] = (diorOf(draw(brush('uniform', true), 'a')) as { shapes: Shape[] }).shapes;
		expect(handPoints(shape.hand)).toBe(90);
		expect(handPoints(written.hand)).toBeGreaterThan(20);
		for (const none of [undefined, null, 7, {}, draw(blob(), 'a').shapes[0].hand]) expect(handPoints(none)).toBe(0);
	});

	it('numbers packed and unpacked are the same, and anything else is not read', () => {
		const values = Array.from({ length: 400 }, (_, i) => Math.round(1e9 * Math.sin(i * 7.3)) / 1e6);
		expect(unpack(pack(values, 2, 1e6), 2, 1e6)).toEqual(values);
		for (const text of ['*', '_', 'A', '____________A']) expect(unpack(text, 2, 1e6)).toBeNull();
	});
});
