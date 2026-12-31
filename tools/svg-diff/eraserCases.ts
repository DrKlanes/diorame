// The Eraser that works with a stroke (utils/eraserStroke.ts), in the four lines it has: each scene is made by the app's own code for a
// finished gesture, as the hand would leave it. E1 to E11, and a letter for the line: i Tinta, l Tinta limpia, f Fluido, u Uniforme.
import { buildStrokeShapes } from '../../src/components/strata/canvas/commitStroke';
import { ERASER_DEFAULTS } from '../../src/constants/eraser';
import { initialState } from '../../src/constants/initialState';
import type { AppState, BrushMode, Point, Shape } from '../../src/types/strataTypes';

const LINES: readonly (readonly [string, BrushMode, string])[] = [['i', 'ink', 'Tinta'], ['l', 'cleanInk', 'Tinta limpia'], ['f', 'tapered', 'Fluido'], ['u', 'uniform', 'Uniforme']];

/** A hand along a path: a sample every 5 units or so, a little shaky and never the same. */
const hand = (corners: readonly (readonly [number, number])[], shake = 1.2): Point[] => corners.slice(1).flatMap(([x, y], i) => {
	const [ax, ay] = corners[i], n = Math.max(1, Math.round(Math.hypot(x - ax, y - ay) / 5));
	return Array.from({ length: n + (i === corners.length - 2 ? 1 : 0) }, (_, k) => {
		const q = i * 17 + k;
		return { x: ax + (x - ax) * k / n + shake * Math.sin(q * 1.7), y: ay + (y - ay) * k / n + shake * Math.cos(q * 2.3), pressure: .5 };
	});
});
const curve = (n: number, at: (u: number) => [number, number]) => hand(Array.from({ length: n + 1 }, (_, i) => at(i / n)), .6);

const drawn = (state: Partial<AppState>, points: Point[]): Shape[] => {
	const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, { ...initialState, currentColor: '#000000', isSymmetryEnabled: false, ...state } as AppState, 0);
	return shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal];
};
const erased = (mode: BrushMode, points: Point[], thickness = 40, more: Partial<AppState> = {}, smooth = false) =>
	drawn({ tool: 'eraser', eraser: { as: 'stroke', mode, thickness, smoothing: { ...ERASER_DEFAULTS.smoothing, [mode]: smooth } }, ...more }, points);
const painted = (mode: BrushMode, points: Point[], thickness: number, more: Partial<AppState> = {}) => drawn({ tool: 'brush', brushMode: mode, currentBrushThickness: thickness, ...more }, points);
const patch = (x: number, y: number, r: number, more: Partial<Shape> = {}): Shape =>
	({ id: `patch-${x}-${y}-${r}`, zIndex: 0, color: '#000000', points: Array.from({ length: 65 }, (_, i) => ({ x: x + r * Math.cos(i * Math.PI / 32), y: y + r * Math.sin(i * Math.PI / 32) })), ...more });
const word = (text: string, fontSize = 170): Shape => ({ id: 'word', type: 'text', text, font: 'mansion', align: 'center', fontSize, zIndex: 0, color: '#000000', points: [{ x: 0, y: 0 }] });

const wave = curve(60, u => [-240 + 420 * u, 90 * Math.sin(u * 7)]), across = curve(40, u => [-380 + 760 * u, 60 * Math.sin(u * 5)]);
const loop = curve(90, u => [-190 + 360 * u + 90 * Math.sin(u * 13), 110 * Math.cos(u * 13)]);
const rub = hand(Array.from({ length: 11 }, (_, i) => [-190 + i * 34, i % 2 ? -130 : 130] as const));
const tap: Point[] = [{ x: 20, y: 10 }], nearly: Point[] = [{ x: -120, y: 60 }, { x: -119.8, y: 60.1 }];

export type Case = { id: string; label: string; shapes: Shape[]; scale?: number };

export const ERASER_CASES: readonly Case[] = LINES.flatMap(([letter, mode, name]): Case[] => ([
	['E1', 'un trazo', [patch(0, 0, 300), ...erased(mode, wave)]],
	['E2', 'frotar en zigzag', [patch(0, 0, 300), ...erased(mode, rub)]],
	['E3', 'un trazo que se cruza', [patch(0, 0, 300), ...erased(mode, loop)]],
	['E4', 'toques sueltos', [patch(0, 0, 300), ...erased(mode, tap), ...erased(mode, nearly, 70)]],
	['E5', 'parte la forma en dos', [patch(0, 0, 300), ...erased(mode, across)]],
	['E6', 'borrados superpuestos', [patch(0, 0, 300), ...erased(mode, wave), ...erased(mode, rub, 14), ...erased(mode, across, 60), ...erased(mode, wave.map(p => ({ ...p, y: p.y + 12 })), 40, {}, true)]],
	['E7', 'sobre trazos de Tinta', [...painted('ink', hand([[-300, -120], [280, -60]]), 90), ...painted('ink', curve(50, u => [-300 + 600 * u, 90 + 60 * Math.sin(u * 9)]), 60), ...erased(mode, rub, 26)]],
	['E8', 'sobre una letra', [word('BOA'), ...erased(mode, wave, 30), ...erased(mode, hand([[60, -90], [130, 90]]), 12)]],
	['E9', 'sobre algo pintado con Dentro', [patch(0, 0, 230), patch(180, 0, 190, { isDrawInside: true }), ...painted('uniform', rub, 24, { isDrawInside: true }), ...erased(mode, across), patch(-40, 0, 90, { isDrawInside: true })]],
	// Letters that are only crossed: until v3.86.0 some of them went away whole, or left a crumb.
	['E11', 'cruza una palabra', [word('Diorame', 150), ...erased(mode, curve(70, u => [-360 + 720 * u, 14 + 30 * Math.sin(u * 11)]), 9), ...erased(mode, curve(50, u => [-340 + 640 * u, -34 + 12 * Math.sin(u * 6)]), 16)]],
	['E10', 'con Simetría', [patch(0, 0, 300), ...erased(mode, hand([[-40, -200], [120, -60], [30, 40], [170, 160]]), 40, { isSymmetryEnabled: true })]],
] as [string, string, Shape[]][]).map(([id, label, shapes]) => ({ id: `${id}${letter}`, label: `borrar con trazo, ${name}: ${label}`, shapes })));

/** The same hand painted with the Pincel, and taken out of a patch: to compare how many nodes each one takes. */
export const NODE_PAIRS = LINES.flatMap(([, mode, line]) => ([['un trazo', wave], ['frotar en zigzag', rub], ['un trazo que se cruza', loop]] as const).map(([gesture, points]) => ({
	line, gesture, ink: painted(mode, points, 40), ground: [patch(0, 0, 420)], hole: [patch(0, 0, 420), ...erased(mode, points)],
})));
