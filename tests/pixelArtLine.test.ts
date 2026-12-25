import { describe, expect, it } from 'vitest';
import { createLayerProjector } from '../src/components/strata/canvas/layerProjector';
import { renderPathShape } from '../src/components/strata/canvas/renderPathShape';
import type { Point, Shape } from '../src/types/strataTypes';

const CELL = 8;
const line = (spine: Point[], brushThickness: number, color = '#0055ff', extra: Partial<Shape> = {}): Shape =>
	({ id: 'a', color, zIndex: 0, points: spine, originalPoints: spine, brushThickness, brushMode: 'uniform', isEraser: false, isDrawInside: false, isDrawBehind: false, ...extra });
const within: Point[] = [{ x: 0.4, y: 0.2 }, { x: 1.5, y: 0.9 }, { x: 2.2, y: 1.4 }];
const longer: Point[] = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 60, y: 5 }];

/** What a shape asks of the canvas, each call with the colours at that moment. */
const paint = (shape: Shape, layerRenderModes: Record<number, 'flat' | 'grad'> = {}, isPixelArt = true) => {
	const style: Record<string, unknown> = {}, seen: { call: string; args: number[]; fill: unknown; stroke: unknown }[] = [];
	const ctx = new Proxy({}, {
		get: (_, k: string) => (...args: number[]) => { seen.push({ call: k, args, fill: style.fillStyle, stroke: style.strokeStyle }); return { addColorStop: () => {} }; },
		set: (_, k: string, v) => { style[k] = v; return true; },
	}) as CanvasRenderingContext2D;
	const project = createLayerProjector({ z: 0, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 }, {
		isCinematic: false, camera: { x: 0, y: 0, z: 0 }, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: 400, centerYScreen: 304, distortCenterX: 400, distortCenterY: 304,
		camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: 'yoyo', shake: { x: 0, y: 0 },
	});
	renderPathShape(ctx, shape, shape.points, project, 0, 0, { isPixelArt, pSize: CELL, pixelArtSize: CELL, layerRenderModes, layerGradParams: {}, w: 800, h: 608 });
	return seen;
};

describe('pixel art · a line of Uniforme within one cell', () => {
	it.each([2, 8])('fills its cell, in its colour, when it is thin: %i px', thickness => {
		expect(paint(line(within, thickness))).toEqual([{ call: 'fillRect', args: [400, 304, CELL, CELL], fill: '#0055ff', stroke: undefined }]);
	});

	it('is a dot as wide as the line, on the cells, when it is thick', () => {
		const seen = paint(line(within, 25));
		expect(seen.map(s => s.call)).toEqual(['beginPath', 'moveTo', 'lineTo', 'stroke']);
		expect(seen[1].args).toEqual([400, 304]);
		expect(seen[3].stroke).toBe('#0055ff');
	});

	// Chrome paints nothing with a gradient from a point to itself.
	it('has its flat colour in a layer in gradient mode', () => {
		for (const thickness of [2, 25]) {
			const last = paint(line(within, thickness), { 0: 'grad' }).at(-1)!;
			expect(last.call === 'fillRect' ? last.fill : last.stroke).toBe('#0055ff');
		}
	});

	it.each([['a line', line(within, 25)], ['a thin line', line(within, 2)], ['a tap', line(within.slice(0, 1).concat({ x: 0.5, y: 0.3 }), 2)]])('never strokes without a path of its own: that paints the line before it again: %s', (_, shape) => {
		let hasPath = false;
		for (const { call } of paint(shape)) {
			if (call === 'beginPath') hasPath = true;
			if (call === 'stroke') expect(hasPath).toBe(true);
		}
	});

	it('leaves the longer ones, and the picture without pixel art, as they were', () => {
		expect(paint(line(longer, 6)).map(s => s.call)).toEqual(['beginPath', 'moveTo', 'lineTo', 'lineTo', 'stroke']);
		expect(paint(line(within, 6), {}, false).map(s => s.call)).toEqual(['beginPath', 'moveTo', 'quadraticCurveTo', 'lineTo', 'stroke']);
	});
});

describe('pixel art · an outline thinner than a cell', () => {
	const outline = (points: Point[], extra: Partial<Shape> = {}) => line(points, 3, '#0055ff', { brushMode: 'tapered', ...extra });
	/** A sliver as long and as tall as told, from a corner. */
	const sliver = (x: number, y: number, long: number, tall: number): Point[] =>
		[{ x, y: y + tall / 2 }, { x: x + long / 2, y }, { x: x + long, y: y + tall / 2 }, { x: x + long / 2, y: y + tall }, { x, y: y + tall / 2 }];

	it.each(['tapered', 'ink'] as const)('fills the cell it is in: %s', brushMode => {
		expect(paint(outline(sliver(1, 1, 4, 2), { brushMode }))).toEqual([{ call: 'fillRect', args: [400, 304, CELL, CELL], fill: '#0055ff', stroke: undefined }]);
		// Also when the nearest corner of the grid is that of another cell.
		expect(paint(outline(sliver(5, 5, 2, 2), { brushMode }))[0].args).toEqual([400, 304, CELL, CELL]);
	});

	it('is a row of cells, or a column, when it is longer', () => {
		expect(paint(outline(sliver(1, 1, 30, 2)))[0]).toMatchObject({ call: 'fillRect', args: [400, 304, 4 * CELL, CELL] });
		expect(paint(outline(sliver(1, 1, 30, 2).map(({ x, y }) => ({ x: y, y: x }))))[0]).toMatchObject({ call: 'fillRect', args: [400, 304, CELL, 4 * CELL] });
	});

	it('leaves the wider ones, the eraser, and the picture without pixel art, as they were', () => {
		for (const calls of [paint(outline(sliver(0, 0, 30, 20))), paint(outline(sliver(1, 1, 4, 2), { isEraser: true })), paint(outline(sliver(1, 1, 4, 2)), {}, false)]) {
			expect(calls.map(s => s.call)).not.toContain('fillRect');
			expect(calls.at(-1)!.call).toBe('fill');
		}
	});
});
