// «Tinta limpia» (docs/suavizado-pincel.md): the thick and thin of Ink with a clean edge. A line mode like the others, which the
// file carries as an Ink with a mark. What it has in common with the other modes is in brushSmoothing.test.ts.
import { describe, expect, it } from 'vitest';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { inkBaseOf } from '../src/components/strata/canvas/livingInk';
import { cleanInkStroke } from '../src/utils/cleanInk';
import { modeOf } from '../src/utils/layerBrush';
import { generateInkStroke, inkSeedFor } from '../src/utils/strokeGenerators';
import { diorOf, maxDiff } from './helpers/fixtures';
import { LINES, hand } from './helpers/hand';
import type { AppState, Point, Shape } from '../src/types/strataTypes';

type P = { x: number; y: number };
const OFF = { uniform: false, tapered: false, ink: false, cleanInk: false }, ON = { ...OFF, cleanInk: true };
const pen = (state: Partial<AppState> = {}): AppState => ({ ...initialState, brushSmoothing: OFF, tool: 'brush', brushMode: 'cleanInk', currentBrushThickness: 14, isSymmetryEnabled: false, ...state });
const draw = (name: keyof typeof LINES, seed = 1, tremor = 1.1): Point[] => hand(LINES[name].points, { curved: LINES[name].curved, seed, tremor });
const drawn = (state = pen(), points = draw('ese')) => appReducer(state, { type: 'ADD_SHAPE', payload: buildStrokeShapes(points, state, 0).shapeOriginal });
const open = (state: AppState) => appReducer(initialState, { type: 'LOAD_PROJECT', payload: JSON.parse(JSON.stringify(diorOf(state))) as never });
const far = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
/** How many times an outline goes round a point: 0 is outside, or a hole. */
const winding = (outline: readonly P[], q: P) => outline.reduce((sum, a, i) => {
	const b = outline[(i + 1) % outline.length], side = (b.x - a.x) * (q.y - a.y) - (q.x - a.x) * (b.y - a.y);
	return sum + (a.y <= q.y && b.y > q.y && side > 0 ? 1 : b.y <= q.y && a.y > q.y && side < 0 ? -1 : 0);
}, 0);
/** The two edges of an outline, start to end: the caps are seven points each. */
const edges = (outline: readonly P[]) => {
	const n = (outline.length - 14) / 2;
	return { left: outline.slice(7, 7 + n), right: outline.slice(14 + n).reverse() };
};
/** How much an edge turns this way and that, in degrees by step. */
const rough = (edge: readonly P[]) => {
	const turns = edge.slice(2).map((c, i) => { const [a, b] = [edge[i], edge[i + 1]], d = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x); return (d - 2 * Math.PI * Math.round(d / 2 / Math.PI)) * 180 / Math.PI; });
	return turns.slice(1).reduce((sum, t, i) => sum + Math.abs(t - turns[i]), 0) / turns.length;
};

describe('its look', () => {
	it.each([4, 14, 40])('%i wide: a clean edge where Ink has a broken one', thickness => {
		for (const seed of [1, 2, 3, 4, 5]) {
			const points = draw('lenta', seed), clean = edges(cleanInkStroke(points, thickness, seed)), ink = edges(generateInkStroke(points, thickness, seed));
			for (const side of ['left', 'right'] as const) expect(rough(clean[side])).toBeLessThan(0.5 * rough(ink[side]));
		}
	});

	it('keeps the thick and thin of Ink', () => {
		const spread = [1, 2, 3, 4, 5, 6].map(seed => {
			const { left, right } = edges(cleanInkStroke(draw('ese', seed), 14, seed * 977)), widths = left.map((p, i) => far(p, right[i])).slice(6, -6);
			return Math.max(...widths) - Math.min(...widths);
		});
		expect(spread.reduce((a, b) => a + b) / spread.length).toBeGreaterThan(14 * 0.25);
	});

	it('is another deal with another seed, and the same with the same', () => {
		const points = draw('ese');
		expect(cleanInkStroke(points, 14, 7)).toEqual(cleanInkStroke(points, 14, 7));
		expect(cleanInkStroke(points, 14, 7)).not.toEqual(cleanInkStroke(points, 14, 8));
		expect(cleanInkStroke(points, 14)).toEqual(cleanInkStroke(points, 14, inkSeedFor(points)));
	});

	it.each(Object.keys(LINES) as (keyof typeof LINES)[])('%s: has no hole, not even in the corners', name => {
		for (const thickness of [14, 40]) for (const seed of [1, 5, 14, 17, 26]) {
			const points = draw(name, seed, 1.5), outline = cleanInkStroke(points, thickness, seed * 77);
			const holes = points.filter(p => [0, 1, 2, 3, 4, 5].some(a => [0, 0.1, 0.2].some(r => winding(outline, { x: p.x + r * thickness * Math.cos(a), y: p.y + r * thickness * Math.sin(a) }) === 0)));
			expect(holes).toEqual([]);
		}
	});
});

describe('a line mode of its own', () => {
	it('is the same stroke with «Suavizado» on or off, on another line', () => {
		for (const brushSmoothing of [ON, OFF]) {
			const { shapeOriginal } = buildStrokeShapes(draw('ese'), pen({ brushSmoothing }), 0);
			expect(modeOf(shapeOriginal)).toBe('cleanInk');
			expect(shapeOriginal.points).toEqual(cleanInkStroke(shapeOriginal.originalPoints!, 14, shapeOriginal.inkSeed));
		}
	});

	it('the file carries it as an Ink with a mark, for the versions that do not know it', () => {
		const file = JSON.parse(JSON.stringify(diorOf(drawn())));
		expect(file.shapes[0]).toMatchObject({ brushMode: 'ink', inkClean: true });
		expect(file.brushMode).toBe('cleanInk');
	});

	it('comes back from the file as it was, the pencil and the layer with it', () => {
		const state = drawn(), opened = open(state);
		const [was, is] = [state.shapes[0], opened.shapes[0]];
		expect({ ...is, points: 0, originalPoints: 0 }).toEqual({ ...was, points: 0, originalPoints: 0 });
		expect(maxDiff(is.points, was.points)).toBeLessThan(0.001);
		expect(maxDiff(is.originalPoints!, was.originalPoints!)).toBeLessThan(0.00001);
		expect(opened.brushMode).toBe('cleanInk');
		expect(opened.layerBrushSettings[0]).toMatchObject({ mode: 'cleanInk', thickness: 14 });
	});

	it('a mark that is not one is dropped: the stroke is Ink', () => {
		const file = diorOf(drawn()) as { shapes: Record<string, unknown>[] };
		const opened = appReducer(initialState, { type: 'LOAD_PROJECT', payload: { ...file, shapes: [{ ...file.shapes[0], inkClean: 'yes' }] } as never });
		expect(opened.shapes[0]).not.toHaveProperty('inkClean');
		expect(modeOf(opened.shapes[0])).toBe('ink');
	});

	it('another thickness keeps it clean, with the same deal', () => {
		const state = drawn(), shape = appReducer(state, { type: 'SET_BRUSH_THICKNESS', payload: 30 }).shapes[0];
		expect(shape).toMatchObject({ brushThickness: 30, inkClean: true, inkSeed: state.shapes[0].inkSeed });
		expect(shape.points).toEqual(cleanInkStroke(shape.originalPoints!, 30, shape.inkSeed));
	});

	it('to Ink and back: the same line and the same deal, and nothing of it is left on the way', () => {
		const state = drawn(), was = state.shapes[0];
		const ink = appReducer(state, { type: 'SET_BRUSH_MODE', payload: 'ink' }), fluid = appReducer(ink, { type: 'SET_BRUSH_MODE', payload: 'tapered' });
		expect(ink.shapes[0]).not.toHaveProperty('inkClean');
		expect(ink.shapes[0].points).toEqual(generateInkStroke(was.originalPoints!, 14, was.inkSeed));
		expect(fluid.shapes[0]).not.toHaveProperty('inkClean');
		expect(appReducer(fluid, { type: 'SET_BRUSH_MODE', payload: 'cleanInk' }).shapes[0]).toEqual(was);
	});

	it('undo brings the mode back to the stroke and to the bar', () => {
		const ink = appReducer(drawn(), { type: 'SET_BRUSH_MODE', payload: 'ink' }), back = appReducer(ink, { type: 'UNDO' });
		expect(modeOf(back.shapes[0])).toBe('cleanInk');
		expect(back.brushMode).toBe('cleanInk');
	});

	it('«Tinta viva» moves it as an Ink stroke, along its own line and with its own deal', () => {
		const shape = drawn().shapes[0], base = inkBaseOf(shape)!, { inkClean: _clean, ...ink } = shape;
		expect(base).toMatchObject({ th: 14, seed: shape.inkSeed });
		expect(base).toEqual(inkBaseOf(ink));
	});

	it('flipped, it is its own mirror image, also when it changes thickness afterwards', () => {
		const state = drawn(), flipped = appReducer(state, { type: 'FLIP_LAYER', payload: { layerIndex: 0, direction: 'horizontal', centerX: 0, centerY: 0 } }), shape: Shape = flipped.shapes[0];
		shape.points.forEach((p, i) => expect(p.x).toBeCloseTo(-state.shapes[0].points[i].x, 9));
		const same = appReducer(flipped, { type: 'SET_BRUSH_THICKNESS', payload: 14 }).shapes[0];
		same.points.forEach((p, i) => expect(far(p, shape.points[i])).toBeLessThan(1e-6));
	});
});
