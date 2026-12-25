// A drawing with everything a tap can be: loose dots, a face with two eyes, dots of several widths, one behind and one inside.
import { buildStrokeShapes } from '../../src/components/strata/canvas/commitStroke';
import { initialState } from '../../src/constants/initialState';
import type { AppState, Point, Shape } from '../../src/types/strataTypes';

const curve = (f: (t: number) => [number, number], n: number): Point[] => Array.from({ length: n + 1 }, (_, i) => { const [x, y] = f(i / n); return { x, y, pressure: 0.5 }; });

export function sample(): object {
	const shapes: Shape[] = [];
	const put = (points: Point[], pen: Partial<AppState>) => {
		const { shapeOriginal } = buildStrokeShapes(points, { ...initialState, brushSmoothing: { uniform: false, tapered: false, ink: false }, tool: 'brush', brushMode: 'tapered', currentBrushThickness: 14, isSymmetryEnabled: false, ...pen }, 0);
		shapes.push({ ...shapeOriginal, id: `tap-${shapes.length}` });
	};
	const tap = (x: number, y: number, pen: Partial<AppState>) => put([{ x, y, pressure: 0.5 }], pen); // what a tap leaves: one point
	put(curve(t => [150 * Math.cos(t * 6.1), 130 * Math.sin(t * 6.1)], 90), { currentColorIndex: 8 });
	put(curve(t => [-60 + 120 * t, 50 + 28 * Math.sin(t * Math.PI)], 40), { currentColorIndex: 8 });
	tap(-50, -30, { currentBrushThickness: 26, currentColorIndex: 8 });
	tap(50, -30, { currentBrushThickness: 26, currentColorIndex: 8 });
	for (let i = 0; i < 9; i++) tap(-260 + i * 65, 200, { currentBrushThickness: 4 + i * 6, currentColorIndex: 8 });
	put(curve(t => [230 + 90 * t, -110 + 60 * Math.sin(t * 9)], 60), { brushMode: 'ink', currentBrushThickness: 34, currentColorIndex: 9 });
	tap(275, -90, { currentBrushThickness: 40, currentColorIndex: 1, isDrawInside: true });
	tap(300, -60, { currentBrushThickness: 60, currentColorIndex: 5, isDrawBehind: true });
	// A drop that ends exactly where it began: not a tap, and today it does not show either.
	put(curve(t => [-290 + 38 * Math.sin(t * 2 * Math.PI) * Math.sin(t * Math.PI), 45 * Math.cos(t * 2 * Math.PI) - 60], 60).map((p, i, all) => i === all.length - 1 ? all[0] : p), { currentColorIndex: 9 });
	return { shapes, totalLayers: 1, currentLayerIndex: 0, mode: 'drawing' };
}
