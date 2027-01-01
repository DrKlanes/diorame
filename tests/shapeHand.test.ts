// Suavizado and Orgánico on the shapes of «Formas al mantener», when drawing and afterwards (utils/strokeHand.ts, docs/trazo-vivo.md): their hand is
// their clean outline. Put on and taken off, a shape is the one it was, and the one it would have been drawn that way.
import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/utils/newInterface', () => ({ NEW_INTERFACE: true }));
import { appReducer } from '../src/components/strata/StrataContext';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { withHand } from '../src/components/strata/canvas/drawnHand';
import { quickShapeStroke } from '../src/components/strata/canvas/quickShapeGesture';
import { asTheLayerHasIt } from '../src/utils/layerSwitches';
import { perfectQuickShape, recognizeQuickShape, type QuickShape } from '../src/utils/quickShape';
import { roundCorners } from '../src/utils/roundCorners';
import { handThatHolds } from '../src/utils/strokeHand';
import { brushSmoothingFor } from '../src/utils/strokeSmoothing';
import { ellipsePath, rectPath, rotate, sample, PX1 } from './helpers/quickShapeStrokes';
import { base, diorOf, maxDiff, run, setThickness, zOf, type Action } from './helpers/fixtures';
import type { AppState, BrushMode, Point, Shape } from '../src/types/strataTypes';

const LINES: BrushMode[] = ['uniform', 'tapered', 'ink', 'cleanInk'];
const OFF = { uniform: false, tapered: false, ink: false, cleanInk: false };
const held = (path: { x: number; y: number }[]): [QuickShape, Point[]] => { const hand = sample(path, { noise: 1 }); return [recognizeQuickShape(hand, PX1)!, hand]; };
const SHAPES = { rectangle: held(rotate(rectPath(240, 140), 20)), ellipse: held(ellipsePath(110, 60)), line: held([{ x: -120, y: 30 }, { x: 140, y: -20 }]) };
type Name = keyof typeof SHAPES;

const pencil = (mode: BrushMode, on = false): AppState => ({ ...base(mode, 14), brushSmoothing: { ...OFF, [mode]: on }, drawingZoom: 1.3 });
const blob = (on?: 'smooth' | 'organic'): AppState => ({ ...base(), tool: 'blob', isOrganicMode: on === 'organic', blobSmoothing: on === 'smooth', drawingZoom: 1.3 });
/** What the release of a shape gives to the drawing. */
const built = (state: AppState, [shape, hand]: [QuickShape, Point[]]): Shape[] => {
	const z = zOf(state.currentLayerIndex), points = quickShapeStroke(shape, hand, state, 321.5);
	const { shapeOriginal, shapeMirrored } = withHand(buildStrokeShapes(points, state, z, brushSmoothingFor(state, z, hand)), points, state, z);
	return [{ ...shapeOriginal, id: 'a' }, ...(shapeMirrored ? [{ ...shapeMirrored, id: 'a-m' }] : [])];
};
const draw = (kept: AppState, name: Name): AppState => run(kept, { type: 'ADD_SHAPES', payload: built(asTheLayerHasIt(kept), SHAPES[name]) });
const again = (state: AppState): AppState => ({ ...appReducer(base(), { type: 'LOAD_PROJECT', payload: diorOf(state) as never }), tool: state.tool });

const press = { brush: { type: 'TOGGLE_BRUSH_SMOOTHING' }, smooth: { type: 'TOGGLE_BLOB_SMOOTHING' }, organic: { type: 'TOGGLE_ORGANIC_MODE' } } satisfies Record<string, Action>;
const apart = (a: Shape, b: Shape): number => Math.max(maxDiff(a.points, b.points), a.originalPoints || b.originalPoints ? maxDiff(a.originalPoints ?? [], b.originalPoints ?? []) : 0);
const expectSame = (a: AppState, b: AppState, within: number) => {
	expect(a.shapes.map(s => [s.id, s.points.length])).toEqual(b.shapes.map(s => [s.id, s.points.length]));
	a.shapes.forEach((s, i) => expect(apart(s, b.shapes[i])).toBeLessThanOrEqual(within));
};
const by = (rotation: number, scale: number, more = {}): Action => ({ type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { rotation, scale, dx: 5.4321, dy: -1.2345, centerX: 10, centerY: 20, ...more } } });
const MOVES: Action[][] = [
	[{ type: 'MOVE_LAYER', payload: { layerIndex: 0, deltaX: 12.3456789, deltaY: -98.7654321 } }],
	[by(0.7, 1.4), { type: 'FLIP_LAYER', payload: { layerIndex: 0, direction: 'vertical', centerX: 7.7, centerY: -3.3 } }, by(-0.4, 1, { scaleX: 1.7, scaleY: 0.35 })],
];

const cases: [string, AppState, AppState, Action, Name][] = [
	...LINES.flatMap((m): [string, AppState, AppState, Action, Name][] => (['rectangle', 'ellipse', 'line'] as const).map(n => [`Pincel ${m}, ${n}`, pencil(m), pencil(m, true), press.brush, n])),
	...(['rectangle', 'ellipse'] as const).flatMap((n): [string, AppState, AppState, Action, Name][] => [[`Blob, Suavizado, ${n}`, blob(), blob('smooth'), press.smooth, n], [`Blob, Orgánico, ${n}`, blob(), blob('organic'), press.organic, n]]),
];

describe.each(cases)('%s', (_, plainTool, onTool, toggle, name) => {
	const plain = draw({ ...plainTool, isSymmetryEnabled: true }, name), on = draw({ ...onTool, isSymmetryEnabled: true }, name);

	it('has its hand, also the one on the other side', () => {
		for (const s of [...plain.shapes, ...on.shapes]) expect(handThatHolds(s)).not.toBeNull();
		expect(plain.shapes).toHaveLength(2);
	});

	it('drawn with it and taken off, it is the one drawn without; and put on again, the one drawn with it', () => {
		const off = run(on, toggle);
		expectSame(off, plain, 1e-9);
		expectSame(run(off, toggle), on, 0);
		// Only the rounding of a file is between them: and the tremor leaves a point here and there where the pen would not.
		if (toggle !== press.organic) expectSame(run(plain, toggle), on, 1e-9);
		expectSame(run(plain, toggle, toggle), plain, 1e-9);
	});

	it.each(MOVES)('the same after it is taken elsewhere, and after saving and opening', (...moves) => {
		const there = run(on, ...moves), bare = run(plain, ...moves);
		expectSame(run(there, toggle), bare, 1e-6);
		expectSame(run(there, toggle, toggle), there, 1e-6);
		expectSame(run(again(there), toggle), bare, 0.002);
		expectSame(run(again(there), toggle, toggle), there, 0.002);
		expectSame(run(again(run(there, toggle)), toggle), there, 0.002);
		expectSame(again(there), there, 0.002);
	});
});

/** The sharpest turn of a line. */
const sharpest = (points: readonly { x: number; y: number }[]) => {
	const line = points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 1e-6);
	return Math.max(...line.slice(1, -1).map((p, i) => { const a = line[i], b = line[i + 2], d = Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI; }));
};
const lineOf = (s: AppState) => s.shapes[0].originalPoints ?? s.shapes[0].points;

describe('the corners', () => {
	it.each([...LINES.map(m => [m, pencil(m), press.brush] as const), ['Blob', blob(), press.smooth] as const])('%s: Suavizado rounds them, and without it they are live again', (_, tool, toggle) => {
		const first = draw(tool, 'rectangle'), on = run(first, toggle);
		expect(sharpest(lineOf(first))).toBeGreaterThan(89);
		expect(sharpest(lineOf(on))).toBeLessThan(50);
		expect(sharpest(lineOf(run(on, toggle)))).toBeGreaterThan(89);
	});

	it('of the Pincel: what is far from a corner stays, the corner comes in as an arc, and a small shape keeps some of its sides', () => {
		const side = (ax: number, ay: number, bx: number, by: number) => Array.from({ length: 20 }, (_, i) => ({ x: ax + (bx - ax) * i / 20, y: ay + (by - ay) * i / 20 }));
		const box = (w: number, h: number) => [...side(w / 2, 0, w, 0), ...side(w, 0, w, h), ...side(w, h, 0, h), ...side(0, h, 0, 0), ...side(0, 0, w / 2, 0), { x: w / 2, y: 0 }];
		const big = roundCorners(box(200, 100), 20), centre = { x: 180, y: 20 };
		big.forEach((p, i) => { if (p.x > 180 + 1e-9 && p.y < 20 - 1e-9) expect(Math.hypot(p.x - centre.x, p.y - centre.y)).toBeCloseTo(20, 9); else if (i < 15) expect(p).toEqual(box(200, 100)[i]); });
		const small = roundCorners(box(200, 20), 500);
		expect(small.filter(p => p.x === 200)).not.toHaveLength(0);
		for (const path of [ellipsePath(110, 9), ellipsePath(40, 40)]) expect(roundCorners(path, 20)).toEqual(path);
	});

	it('a shape as small as its stroke is wide is left as it is, and so it stays', () => {
		const tool = { ...pencil('uniform', true), currentBrushThickness: 2000 };
		expect(draw(tool, 'rectangle').shapes[0]).not.toHaveProperty('hand');
	});
});

it('the line and the thickness changed in between: the shape goes on being itself', () => {
	const steps: Action[] = [...setThickness(31), by(0.6, 1.3), { type: 'SET_BRUSH_MODE', payload: 'ink' }, ...setThickness(9)];
	let was = draw(pencil('tapered'), 'rectangle'), on = run(was, press.brush);
	for (const step of steps) {
		was = run(was, step);
		on = run(on, step);
		expect(maxDiff(lineOf(run(on, press.brush)), lineOf(was))).toBeLessThan(1e-6);
		expect(maxDiff(lineOf(run(was, press.brush)), lineOf(on))).toBeLessThan(1e-6);
		expectSame(run(again(on), press.brush, press.brush), on, 0.002);
	}
});

it('the tap that makes it perfect takes the hand of the perfect one', () => {
	for (const [tool, toggle] of [[pencil('uniform'), press.brush], [blob(), press.smooth]] as const) {
		const [shape, hand] = SHAPES.rectangle, free = draw(tool, 'rectangle');
		const perfect = run(free, { type: 'PERFECT_QUICKSHAPE', payload: built(tool, [perfectQuickShape(shape), hand]) });
		expect(handThatHolds(perfect.shapes[0])).not.toBeNull();
		expect(apart(run(perfect, toggle, toggle).shapes[0], perfect.shapes[0])).toBe(0);
		expect(apart(run(perfect, toggle).shapes[0], perfect.shapes[0])).toBeGreaterThan(1);
	}
});

it('a shape from before, without a hand, stays as it is; and the Eraser has none', () => {
	for (const [tool, toggle] of [[pencil('ink'), press.brush], [blob(), press.smooth], [blob(), press.organic]] as const) {
		const first = draw(tool, 'rectangle'), old = { ...first, shapes: first.shapes.map(({ hand: _hand, ...s }) => s as Shape) };
		expect(run(old, toggle).shapes[0]).toBe(old.shapes[0]);
	}
	for (const way of ['patch', 'stroke'] as const) expect(draw({ ...blob('smooth'), tool: 'eraser', eraser: { ...base().eraser, way } as never }, 'rectangle').shapes[0]).not.toHaveProperty('hand');
});
