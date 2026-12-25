import { describe, expect, it } from 'vitest';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import type { AppState, Point, Shape } from '../src/types/strataTypes';
import { fluidWhileShort, isSmallStroke, smallStroke } from '../src/utils/smallStroke';
import { generateStrokeForMode, generateTaperedStroke } from '../src/utils/strokeGenerators';
import { SPINES, type P } from './helpers/fixtures';

// With the Suavizado of the Pincel off: what it does to a stroke is in brushSmoothing.test.ts.
const pen = (state: Partial<AppState> = {}): AppState => ({ ...initialState, brushSmoothing: { uniform: false, tapered: false, ink: false }, tool: 'brush', brushMode: 'tapered', currentBrushThickness: 25, isSymmetryEnabled: false, ...state });
const spine = (...xy: [number, number][]): Point[] => xy.map(([x, y]) => ({ x: 30 + x, y: 40 + y, pressure: 0.5 }));
const line = (dx: number, dy: number, n: number) => spine(...Array.from({ length: n }, (_, i) => [dx * i / (n - 1), dy * i / (n - 1)] as [number, number]));
const hook = spine(...Array.from({ length: 6 }, (_, i) => [9 - 9 * Math.cos(i * 0.55), 9 * Math.sin(i * 0.55)] as [number, number]));

/** Length and width of an outline, along and across a direction. */
const size = (outline: readonly P[], dx: number, dy: number) => {
	const d = Math.hypot(dx, dy), spread = (f: (p: P) => number) => Math.max(...outline.map(f)) - Math.min(...outline.map(f));
	return { long: spread(p => (p.x * dx + p.y * dy) / d), wide: spread(p => (p.y * dx - p.x * dy) / d) };
};
/** How many times an outline goes round a point: 0 is outside, or a hole. */
const winding = (outline: readonly P[], q: P) => outline.reduce((sum, a, i) => {
	const b = outline[(i + 1) % outline.length], side = (b.x - a.x) * (q.y - a.y) - (q.x - a.x) * (b.y - a.y);
	return sum + (a.y <= q.y && b.y > q.y && side > 0 ? 1 : b.y <= q.y && a.y > q.y && side < 0 ? -1 : 0);
}, 0);

describe('a small stroke of Fluido', () => {
	it.each([
		['two samples', line(5, 0, 2), 25, [5, 0], 25],
		['three samples', line(12, 6, 3), 25, [12, 6], 25],
		['a flick of two samples', line(70, 20, 2), 25, [70, 20], Math.hypot(70, 20)],
		['a flick of three', line(80, 14, 3), 8, [80, 14], Math.hypot(80, 14)],
		['shorter than wide, with many samples', line(18, 4, 6), 60, [18, 4], 60],
		['there and back', spine([0, 0], [9, 2], [1, 0]), 25, [9, 2], 25],
	] as const)('has the width of the line and is never shorter than it: %s', (_, points, thickness, [dx, dy], long) => {
		const { shapeOriginal } = buildStrokeShapes([...points], pen({ currentBrushThickness: thickness }), 0);
		const seen = size(shapeOriginal.points, dx, dy);
		expect(seen.wide).toBeCloseTo(thickness, 6);
		expect(seen.long).toBeCloseTo(long, 6);
	});

	it('is pointed at both ends', () => {
		const outline = smallStroke(line(5, 0, 2), 25), ends = outline.filter(p => Math.abs(p.y - 40) < 1e-9);
		expect(new Set(ends.map(p => p.x.toFixed(6)))).toEqual(new Set(['20.000000', '45.000000']));
	});

	it.each([8, 25, 60])('has no hole when it bends, %i wide', thickness => {
		const outline = smallStroke(hook, thickness), n = (outline.length - 1) / 2;
		for (let i = 1; i < n - 1; i++) {
			const a = outline[i], b = outline[2 * n - 1 - i];
			for (const k of [0.1, 0.5, 0.9]) expect(winding(outline, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })).not.toBe(0);
		}
	});

	it('has its mirror image with symmetry', () => {
		const { shapeOriginal, shapeMirrored } = buildStrokeShapes(line(5, 3, 2), pen({ isSymmetryEnabled: true }), 0);
		// The mirror goes round the other way, from the same tip.
		const mirror = shapeOriginal.points.slice(0, -1).reverse();
		shapeMirrored!.points.slice(0, -1).forEach((p, i) => {
			expect(p.x).toBeCloseTo(-mirror[i].x, 9);
			expect(p.y).toBeCloseTo(mirror[i].y, 9);
		});
	});

	it('is what was under the pen before letting go', () => {
		for (const points of [line(5, 0, 2), line(70, 20, 2), line(18, 4, 5), hook]) {
			expect(fluidWhileShort(points, 25)).toEqual({ outline: buildStrokeShapes(points, pen(), 0).shapeOriginal.points, line: 0 });
		}
	});
});

describe('every other stroke of Fluido', () => {
	it.each(Object.keys(SPINES))('leaves the outline it always left: %s', name => {
		const points = SPINES[name as keyof typeof SPINES]() as Point[];
		for (const currentBrushThickness of [1, 20, 70]) {
			if (points.length < 2 || isSmallStroke(points, currentBrushThickness)) continue;
			expect(buildStrokeShapes(points, pen({ currentBrushThickness }), 0).shapeOriginal.points).toEqual(generateTaperedStroke(points, currentBrushThickness));
		}
	});

	it('begins where the small ones end', () => {
		const [below, above] = [24.9, 25.1].map(l => size(buildStrokeShapes(line(l, 0, 9), pen(), 0).shapeOriginal.points, 1, 0));
		expect(Math.abs(above.long - below.long)).toBeLessThan(0.3);
		expect(Math.abs(above.wide - below.wide)).toBeLessThan(0.3);
	});

	it('shows the round-ended line little by little while it is drawn, and only that when twice as long as wide', () => {
		const shown = [26, 37.5, 49].map(l => fluidWhileShort(line(l, 0, 12), 25)!.line);
		expect(shown[0]).toBeCloseTo(0.04, 6);
		expect(shown[1]).toBeCloseTo(0.5, 6);
		expect(shown[2]).toBeCloseTo(0.96, 6);
		expect(fluidWhileShort(line(50, 0, 12), 25)).toBeNull();
		expect(fluidWhileShort(spine([0, 0]), 25)).toBeNull();
	});

	it('the eraser cuts as it always did', () => {
		const points = line(5, 0, 2), { shapeOriginal } = buildStrokeShapes(points, pen({ tool: 'eraser', blobSmoothing: false }), 0);
		expect(shapeOriginal.eraserPolygon).toEqual(generateTaperedStroke(shapeOriginal.points, 25));
	});
});

describe('when the layer takes another thickness or mode', () => {
	const on = (shape: Shape) => pen({ shapes: [shape], layerBrushSettings: { 0: { mode: 'tapered', thickness: shape.brushThickness! } } });
	const wide = (state: AppState) => size(state.shapes[0].points, 5, 0).wide;
	const drawn = buildStrokeShapes(line(5, 0, 2), pen(), 0).shapeOriginal;
	const old: Shape = { ...drawn, points: generateStrokeForMode('tapered', drawn.originalPoints!, 25) };

	it('a small stroke keeps its body', () => {
		expect(wide(appReducer(on(drawn), { type: 'SET_BRUSH_THICKNESS', payload: 40 }))).toBeCloseTo(40, 6);
	});

	it('one drawn before stays as it was: nothing appears in a finished drawing', () => {
		for (const payload of [10, 40]) {
			const { points } = appReducer(on(old), { type: 'SET_BRUSH_THICKNESS', payload }).shapes[0];
			expect(points).toEqual(generateTaperedStroke(old.originalPoints!, payload));
		}
	});

	it('a line of Uniforme turned to Fluido has a body', () => {
		const { shapeOriginal } = buildStrokeShapes(line(5, 0, 2), pen({ brushMode: 'uniform' }), 0);
		expect(wide(appReducer({ ...on(shapeOriginal), brushMode: 'uniform' }, { type: 'SET_BRUSH_MODE', payload: 'tapered' }))).toBeCloseTo(25, 6);
	});
});
