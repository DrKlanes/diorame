// A loose dot (one tap of the Brush) is a two-point spine a hair long, and that hair is how the canvas and the SVG export
// know it is a dot and not a line (< 0.15: renderPathShape, renderUniformLineShape, svgGeometry). Enlarging it must not
// turn it into a line of no width, which paints nothing in Fluido.
import { describe, expect, it } from 'vitest';
import type { AppState, Shape } from '../src/types/strataTypes';
import { MODES, base, run, stroke, tap, type Action } from './helpers/fixtures';

const DOT = 0.15;
const span = (s: Shape) => { const [a, b] = s.originalPoints!; return Math.hypot(a.x - b.x, a.y - b.y); };
const dotOf = (s: AppState) => s.shapes.find(x => x.id === 'dot')!;
const withDot = (mode: (typeof MODES)[number], layer = 0) => run(base(mode, 20),
	...Array.from({ length: layer }, (): Action => ({ type: 'ADD_LAYER' })),
	{ type: 'ADD_SHAPE', payload: stroke('dot', mode, tap(), 20, layer) });
const T = { rotation: 0, scale: 1, dx: 0, dy: 0, centerX: 0, centerY: 0 };

describe.each(MODES)('un punto suelto sigue siendo un punto (%s)', (mode) => {
	it.each([
		['ampliar', { ...T, scale: 3 }, 60],
		['estirar', { ...T, scaleX: 4, scaleY: 1 }, 40],
		['girar y ampliar', { ...T, rotation: 1, scale: 1.2 }, 24],
	] as const)('al %s su capa, y toda la escena', (_n, transform, thickness) => {
		const before = withDot(mode);
		for (const after of [
			run(before, { type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform } }),
			run(before, { type: 'TRANSFORM_ALL_LAYERS', payload: transform }),
		]) {
			expect(span(dotOf(after))).toBeLessThan(DOT);
			expect(dotOf(after).brushThickness).toBeCloseTo(thickness, 9);
			expect(span(dotOf(run(after, { type: 'UNDO' })))).toBeCloseTo(span(dotOf(before)), 12);
		}
	});

	it('al acoplar capas abajo una y otra vez', () => {
		let s = withDot(mode, 8);
		for (let i = 0; i < 8; i++) s = run(s, { type: 'MERGE_LAYER_DOWN' });
		expect(s.totalLayers).toBe(1);
		expect(span(dotOf(s))).toBeLessThan(DOT);
		expect(dotOf(s).brushThickness).toBeGreaterThan(20);
	});
});

it('un trazo corto de verdad crece entero', () => {
	const short = [{ x: 0, y: 0 }, { x: 0.2, y: 0 }];
	const s = run(base('uniform', 20), { type: 'ADD_SHAPE', payload: stroke('dot', 'uniform', short, 20) });
	expect(span(dotOf(run(s, { type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { ...T, scale: 3 } } })))).toBeCloseTo(0.6, 12);
});
