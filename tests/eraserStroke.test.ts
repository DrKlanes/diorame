// The Eraser that works with a stroke (utils/eraserStroke.ts): it takes away what the Pincel would paint, with settings of its own,
// and what it leaves in the drawing is an eraser like any other, that a version without it opens the same.
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../src/utils/newInterface', () => ({ NEW_INTERFACE: true }));
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { drawCompositionGuide } from '../src/components/strata/canvas/drawCompositionGuide';
import { setDrawnLook, type DrawnLook } from '../src/components/strata/canvas/drawnLook';
import { withHand } from '../src/components/strata/canvas/drawnHand';
import { liveBrushShapes, liveHole } from '../src/components/strata/canvas/liveBrushShapes';
import { quickShapeStroke } from '../src/components/strata/canvas/quickShapeGesture';
import { ERASER_DEFAULTS, ERASER_STORAGE_KEY, eraserFrom, readEraser, type EraserSettings } from '../src/constants/eraser';
import { recognizeQuickShape } from '../src/utils/quickShape';
import { smoothOutline } from '../src/utils/closedSmoothing';
import { penOf } from '../src/utils/eraserStroke';
import { roundOutline } from '../src/utils/roundOutline';
import { pxPerWorldOf } from '../src/utils/strokeSmoothing';
import type { AppState, BrushMode, Point, Shape } from '../src/types/strataTypes';
import { base, diorOf, run } from './helpers/fixtures';

const MODES: BrushMode[] = ['ink', 'cleanInk', 'tapered', 'uniform'];
const eraser = (mode: BrushMode, more: Partial<EraserSettings> = {}, state: Partial<AppState> = {}): AppState =>
	({ ...base('tapered', 9), tool: 'eraser', eraser: { ...ERASER_DEFAULTS, as: 'stroke', mode, thickness: 30, ...more }, ...state });
/** The same hand with a Pincel set like it. */
const pincel = (mode: BrushMode, smooth = false, state: Partial<AppState> = {}): AppState =>
	({ ...base(mode, 30), brushSmoothing: { ...ERASER_DEFAULTS.smoothing, [mode]: smooth }, ...state });
const wave: Point[] = Array.from({ length: 70 }, (_, i) => ({ x: i * 4, y: 40 * Math.sin(i / 8) + 3 * Math.sin(i * 1.9), pressure: .5 }));
const shapes = (points: Point[], state: AppState) => { const { shapeOriginal, shapeMirrored } = withHand(buildStrokeShapes(points, state, 0), points, state, 0); return shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal]; };
const noId = (all: Shape[]) => all.map(({ id: _, ...rest }) => rest);
const ALLOWED = ['brushThickness', 'color', 'id', 'isDrawBehind', 'isDrawInside', 'isEraser', 'points', 'zIndex'];

afterEach(() => vi.unstubAllGlobals());

describe.each(MODES)('erasing with a stroke, %s', mode => {
	for (const smooth of [false, true]) it(`takes away what the Pincel would paint${smooth ? ', with Suavizado' : ''}`, () => {
		const [hole] = shapes(wave, eraser(mode, { smoothing: { ...ERASER_DEFAULTS.smoothing, [mode]: smooth } })), [ink] = shapes(wave, pincel(mode, smooth));
		expect(hole.points).toEqual(mode === 'uniform' ? roundOutline(ink.originalPoints!, 30) : ink.points);
	});

	it('is saved as an eraser like any other: only its outline', () => {
		for (const isSymmetryEnabled of [false, true]) for (const points of [wave, wave.slice(0, 1), wave.slice(0, 2)]) for (const shape of shapes(points, eraser(mode, {}, { isSymmetryEnabled }))) {
			expect(Object.keys(shape).filter(key => shape[key as keyof Shape] !== undefined).sort()).toEqual(ALLOWED);
			expect(shape.isEraser).toBe(true);
			expect(shape.points.length).toBeGreaterThan(4);
			expect(shape.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
		}
	});

	it('with Simetría, both sides', () => {
		const state = { isSymmetryEnabled: true }, [one, two] = shapes(wave, eraser(mode, {}, state)), [, ink] = shapes(wave, pincel(mode, false, state));
		expect(two.points).toEqual(mode === 'uniform' ? roundOutline(ink.originalPoints!, 30) : ink.points);
		expect(two.points).not.toEqual(one.points);
	});

	it('under the pen there is what will stay', () => {
		for (const n of [2, 5, 40, wave.length]) for (const isSymmetryEnabled of [false, true]) {
			const state = eraser(mode, {}, { isSymmetryEnabled }), points = wave.slice(0, n);
			expect(noId(liveBrushShapes(points, state, 0, null)!)).toEqual(noId(shapes(points, state)));
		}
	});

	it('Pintar dentro, Pintar detrás and Orgánico, that are of the others, do not reach it', () => {
		const state = eraser(mode), others = { ...state, isDrawInside: true, isDrawBehind: true, isOrganicMode: true };
		expect(noId(shapes(wave, others))).toEqual(noId(shapes(wave, state)));
	});
});

describe('what it is set to', () => {
	it('is its own: neither the Pincel nor the drawing hear of it', () => {
		const before = eraser('ink'), after = run(before, { type: 'SET_ERASER', payload: { mode: 'uniform', thickness: 77, smoothing: { ...ERASER_DEFAULTS.smoothing, uniform: true } } });
		expect({ ...after, eraser: before.eraser }).toEqual(before);
		expect(JSON.stringify(diorOf(after))).not.toMatch(/"eraser":/);
	});
	it('what is erased already stays as it is, and so does what the Pincel changes', () => {
		const state = eraser('ink'), cut = run(state, { type: 'ADD_SHAPES', payload: shapes(wave, state) });
		const later = run(cut, { type: 'SET_ERASER', payload: { mode: 'uniform', thickness: 90 } }, { type: 'TOGGLE_BLOB_SMOOTHING' }, { type: 'TOGGLE_ORGANIC_MODE' });
		expect(later.shapes).toBe(cut.shapes);
	});
	it('is remembered, and nonsense is not', () => {
		const kept: Record<string, string> = {};
		vi.stubGlobal('window', { localStorage: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; } } });
		expect(readEraser()).toEqual(ERASER_DEFAULTS);
		run(eraser('tapered'), { type: 'SET_ERASER', payload: { thickness: 44 } });
		expect(readEraser()).toEqual({ ...ERASER_DEFAULTS, as: 'stroke', mode: 'tapered', thickness: 44 });
		for (const bad of ['{', '3', 'null', '[]']) { kept[ERASER_STORAGE_KEY] = bad; expect(readEraser()).toEqual(ERASER_DEFAULTS); }
		expect(eraserFrom({ as: 'x', mode: 'y', thickness: 1e9, smoothing: { ink: 'yes' } })).toEqual(ERASER_DEFAULTS);
	});
	it('a patch is the hand of always, and any other tool too', () => {
		const patch = eraser('ink', { as: 'patch' });
		expect(penOf(patch)).toBe(patch);
		expect(penOf(pincel('ink')).tool).toBe('brush');
	});
});

describe('with a patch and Suavizado', () => {
	const round: Point[] = Array.from({ length: 60 }, (_, i) => { const a = i / 60 * 2 * Math.PI; return { x: 100 * Math.cos(a) + 3 * Math.sin(i * 1.7), y: 70 * Math.sin(a) + 3 * Math.cos(i * 2.1) }; });
	const state = eraser('ink', { as: 'patch' }, { blobSmoothing: true });
	it('it closes like Blob when it is let go', () => {
		expect(shapes(round, state)[0].points).toEqual(smoothOutline(round, pxPerWorldOf(state, 0)));
	});
	it('under the pen, what is drawn already does not move as the hand goes on', () => {
		const points = round.slice(0, 3);
		let before: Point[] = [];
		for (const next of round.slice(3)) {
			points.push(next);
			const seen = liveHole(points, state, 0);
			expect(seen.slice(0, before.length)).toEqual(before);
			before = seen.map(p => ({ ...p }));
		}
		expect(before).toEqual(round);
	});
	it('held into a shape, it is seen as it will stay', () => {
		expect(liveHole(round, state, 0, wave)).toEqual(shapes(round, state)[0].points);
		expect(liveHole(round, { ...state, blobSmoothing: false }, 0, wave)).toBe(round);
	});
});

describe('Formas al mantener with a stroke', () => {
	it('a line is a line, as with the Pincel', () => {
		const hand = Array.from({ length: 40 }, (_, i) => ({ x: i * 6, y: Math.sin(i) })), line = recognizeQuickShape(hand, { pxPerWorld: 1 })!;
		expect(line.fit.kind).toBe('line');
		expect(quickShapeStroke(line, wave, eraser('ink'), 0)).toEqual(quickShapeStroke(line, wave, pincel('ink'), 0));
	});
});

describe('the guide of the new interface', () => {
	it('has its dots 40 px apart or more, always counted from the centre', () => {
		const seen: { xs: number[]; ys: number[]; centre: { x: number; y: number } }[] = [];
		setDrawnLook({ guide: { apart: 40, draw: (_: unknown, xs: number[], ys: number[], centre: { x: number; y: number }) => seen.push({ xs, ys, centre }) } } as unknown as DrawnLook);
		for (const [zoom, step] of [[4, 200], [1, 50], [.8, 40], [.79, 79], [.5, 50], [.2, 40], [.05, 40]]) for (const pan of [0, 137.4, -911]) {
			drawCompositionGuide({} as CanvasRenderingContext2D, 1280, 800, zoom, pan, -pan / 2);
			const { xs, ys, centre } = seen.pop()!;
			expect(centre).toEqual({ x: 640 + pan, y: 400 - pan / 2 });
			for (const [all, at, end] of [[xs, centre.x, 1280], [ys, centre.y, 800]] as const) {
				expect(all[0]).toBeLessThanOrEqual(0);
				expect(all[all.length - 1]).toBeGreaterThanOrEqual(end);
				for (const p of all) expect(Math.abs((p - at) / step - Math.round((p - at) / step))).toBeLessThan(1e-6);
				expect(all[1] - all[0]).toBeCloseTo(step, 6);
			}
		}
	});
});
