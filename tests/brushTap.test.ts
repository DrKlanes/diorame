import { describe, expect, it } from 'vitest';
import { createLayerProjector } from '../src/components/strata/canvas/layerProjector';
import { renderPathShape } from '../src/components/strata/canvas/renderPathShape';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { initialState } from '../src/constants/initialState';
import type { AppState, Point, Shape } from '../src/types/strataTypes';
import { fluidDot } from '../src/utils/brushTap';
import { appReducer } from '../src/state/appReducer';

const stroke = (points: Point[], pen: Partial<AppState> = {}): Shape =>
	buildStrokeShapes(points, { ...initialState, tool: 'brush', brushMode: 'tapered', currentBrushThickness: 30, isSymmetryEnabled: false, ...pen }, 0).shapeOriginal;
const at = (x: number, y: number): Point => ({ x, y, pressure: 0.5 });
const tap = [at(40, 20)];
const loop = Array.from({ length: 61 }, (_, i) => at(100 * Math.cos(i * Math.PI / 30), 100 * Math.sin(i * Math.PI / 30)));

/** What a shape asks of the canvas: the calls, in order. */
const calls = (shape: Shape, isPixelArt = false): [string, ...number[]][] => {
	const seen: [string, ...number[]][] = [];
	const ctx = new Proxy({}, { get: (_, k: string) => (...a: number[]) => { seen.push([k, ...a]); }, set: () => true }) as CanvasRenderingContext2D;
	const project = createLayerProjector({ z: 0, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 }, {
		isCinematic: false, camera: { x: 0, y: 0, z: 0 }, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: 400, centerYScreen: 300, distortCenterX: 400, distortCenterY: 300,
		camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: 'yoyo', shake: { x: 0, y: 0 },
	});
	renderPathShape(ctx, shape, shape.points, project, 0, 0, { isPixelArt, pSize: 8, pixelArtSize: 8, layerRenderModes: {}, layerGradParams: {}, w: 800, h: 600 });
	return seen;
};

describe('a tap of the brush', () => {
	it('of Fluido is a dot as wide as the line', () => {
		expect(fluidDot(stroke(tap))).toEqual({ x: 40, y: 20, r: 15 });
	});

	it('is only of Fluido, and never an eraser', () => {
		expect(fluidDot(stroke(tap, { brushMode: 'uniform' }))).toBeNull();
		expect(fluidDot(stroke(tap, { brushMode: 'ink' }))).toBeNull();
		expect(fluidDot(stroke(tap, { tool: 'eraser' }))).toBeNull();
	});

	it('is still a dot when its layer is made larger', () => {
		const shape = stroke(tap), drawn: AppState = { ...initialState, shapes: [shape] };
		const { shapes } = appReducer(drawn, { type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { dx: 0, dy: 0, scale: 3, rotation: 0.4, centerX: 0, centerY: 0 } } });
		expect(fluidDot(shapes[0])?.r).toBeCloseTo(45, 6);
	});

	// Chrome and Edge paint nothing for a line from a point to itself.
	it.each([['Fluido', stroke(tap), false], ['Uniforme in pixel art', stroke(tap, { brushMode: 'uniform' }), true]])('paints a line with some length: %s', (_, shape, isPixelArt) => {
		const [, from, to, last] = calls(shape, isPixelArt);
		expect([from[0], to[0], last[0]]).toEqual(['moveTo', 'lineTo', 'stroke']);
		expect(to[1]).toBeGreaterThan(from[1]);
		expect(to[2]).toBe(from[2]);
	});

	it('is not a stroke that ends where it began: that one is painted whole', () => {
		const shape = stroke(loop);
		expect(fluidDot(shape)).toBeNull();
		const seen = calls(shape).map(c => c[0]);
		expect(seen).toContain('fill');
		expect(seen).not.toContain('stroke');
	});
});
