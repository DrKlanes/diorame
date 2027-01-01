// The gradient of a layer in the SVG (canvas/svgPaint.ts): the same light and the same colours as on the canvas, written so that
// Illustrator and Figma edit them. That it looks the same, pixel by pixel: tools/svg-diff, «Degradados».
import { describe, expect, it } from 'vitest';
import { GRADIENT_DEFAULTS } from '../src/constants/palette';
import { overBox } from '../src/components/strata/canvas/light';
import { gradientsOf, svgPaints } from '../src/components/strata/canvas/svgPaint';
import { getVibrantVariant } from '../src/utils/colorUtils';
import type { GeometryPiece } from '../src/components/strata/canvas/svgGeometry';
import type { LayerGradParams, Shape } from '../src/types/strataTypes';

const box = (x: number, y: number, side: number, color = '#d8433b', extra: Partial<Shape> = {}): Shape => ({ id: `${x},${y}`, zIndex: 0, color, points: [{ x, y }, { x: x + side, y }, { x: x + side, y: y + side }, { x, y: y + side }], ...extra });
/** What is left of a shape once it has been cut, which says nothing of its light. */
const piece = (from: Shape, d = 'M0,0h1v1z'): GeometryPiece => ({ from, d, color: from.color, maskErasers: [] });
const linear: LayerGradParams = { angle: 0, intensity: 0.5, gradType: 'solid' };
const paint = (shapes: Shape[], params: LayerGradParams | null, pieces = shapes.map(s => piece(s)), scale = 1) => {
	const paints = svgPaints(), fillOf = paints.ofLayer(pieces, shapes, params, 10, 20, scale);
	return { fills: pieces.map(p => fillOf(p)), defs: paints.defs() };
};
const numbers = (defs: string, name: string) => Number(defs.match(new RegExp(` ${name}="([^"]+)"`))![1]);

describe('the gradient of a layer in the SVG', () => {
	it('without one, the plain colour and nothing else', () => {
		expect(paint([box(0, 0, 100)], null)).toEqual({ fills: ['#d8433b'], defs: '' });
		const of = gradientsOf({ layerRenderModes: { 1: 'grad', 2: 'flat' }, layerGradParams: { 2: linear } });
		expect([of(0), of(1), of(2)]).toEqual([null, GRADIENT_DEFAULTS, null]);
	});

	it('is where the canvas puts it, with its colours, on the plane of the layer as it is seen', () => {
		const { fills, defs } = paint([box(0, 0, 100)], linear, undefined, 0.5), { ax, ay, bx, by } = overBox(10, 60, 20, 70, linear);
		expect(fills).toEqual(['url(#gradient-1)']);
		[['x1', ax], ['y1', ay], ['x2', bx], ['y2', by]].forEach(([name, v]) => expect(numbers(defs, name as string)).toBeCloseTo(v as number, 1));
		expect([...defs.matchAll(/offset="([^"]+)" stop-color="([^"]+)"/g)].map(m => m.slice(1))).toEqual([['0', getVibrantVariant('#d8433b', 0.5, 'light')], ['0.5', '#d8433b'], ['1', getVibrantVariant('#d8433b', 0.5, 'dark')]]);
		expect(defs).toContain('gradientUnits="userSpaceOnUse"');
	});

	it('from a point: its circle, and the light in its place', () => {
		const { defs } = paint([box(0, 0, 100)], { ...linear, radial: true, lightX: -0.5, lightY: 0.25 }), r = Math.hypot(50, 50);
		expect([numbers(defs, 'cx'), numbers(defs, 'cy')]).toEqual([60, 70]);
		expect(numbers(defs, 'r')).toBeCloseTo(r, 1);
		expect(numbers(defs, 'fx')).toBeCloseTo(60 - r / 2, 1);
		expect(numbers(defs, 'fy')).toBeCloseTo(70 + r / 4, 1);
	});

	it('two pieces of a shape, or two shapes lit alike, share it', () => {
		const a = box(0, 0, 100), b = box(200, 0, 50, '#3f9a6b'), c = box(300, 0, 20);
		expect(paint([a, b], linear, [piece(a), piece(a, 'M5,5h1v1z'), piece(b)]).fills).toEqual(['url(#gradient-1)', 'url(#gradient-1)', 'url(#gradient-2)']);
		expect(paint([a, b, c], { ...linear, whole: true }).fills).toEqual(['url(#gradient-1)', 'url(#gradient-2)', 'url(#gradient-1)']);
	});

	it('one that fades says how solid it is', () => {
		const { defs } = paint([box(0, 0, 100)], { ...linear, gradType: 'fade' });
		expect([...defs.matchAll(/<stop [^>]+>/g)].map(m => m[0])).toEqual(['<stop offset="0" stop-color="#d8433b"/>', '<stop offset="1" stop-color="#d8433b" stop-opacity="0.4"/>']);
	});

	it('a tap has no light of its own, and takes that of the layer', () => {
		const spine = [{ x: 5, y: 5 }, { x: 5.1, y: 5.1 }], tap = box(0, 0, 10, '#2f5fa8', { brushMode: 'tapered', brushThickness: 30, originalPoints: spine, points: spine });
		expect(paint([tap], linear).fills).toEqual(['#2f5fa8']);
		expect(paint([tap, box(0, 0, 90)], { ...linear, whole: true }).fills[0]).toBe('url(#gradient-1)');
	});
});
