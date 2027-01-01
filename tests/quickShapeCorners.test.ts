// The corners of a rectangle of «Formas al mantener» in the new interface: with a patch (Blob, and the Eraser) they are alive in what is painted,
// and Suavizado, Orgánico, the Pincel, the ellipses and today's interface give what they always gave.
import { beforeEach, describe, expect, it, vi } from 'vitest';
const isNew = vi.hoisted(() => ({ value: true }));
vi.mock('../src/utils/newInterface', () => ({ get NEW_INTERFACE() { return isNew.value; } }));
import { drawSmoothLine } from '../src/utils/canvasUtils';
import { perfectQuickShape, recognizeQuickShape, type QuickShape } from '../src/utils/quickShape';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { outlinePathData } from '../src/components/strata/canvas/holePaths';
import { quickShapeStroke } from '../src/components/strata/canvas/quickShapeGesture';
import { ellipsePath, rectPath, rotate, sample, PX1 } from './helpers/quickShapeStrokes';
import { base } from './helpers/fixtures';
import type { AppState, Point } from '../src/types/strataTypes';

type P = { x: number; y: number };
const hand = sample(rotate(rectPath(240, 140), 20), { noise: 1 }), shape = recognizeQuickShape(hand, PX1)!;
const round = recognizeQuickShape(sample(ellipsePath(110, 60)), PX1)!;
const pen = (more: Partial<AppState> = {}): AppState => ({ ...base('ink', 14), tool: 'blob', ...more });
const made = (s: QuickShape, state: AppState) => buildStrokeShapes(quickShapeStroke(s, hand, state, 12.3), state, 0);
const asToday = <T>(make: () => T): T => { isNew.value = false; const was = make(); isNew.value = true; return was; };

/** Where the four corners are. */
const cornersOf = ({ fit }: QuickShape): P[] => {
	if (fit.kind !== 'rect') throw new Error(fit.kind);
	const c = Math.cos(fit.angle), s = Math.sin(fit.angle);
	return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => ({ x: fit.cx + (u * fit.w * c - v * fit.h * s) / 2, y: fit.cy + (u * fit.w * s + v * fit.h * c) / 2 }));
};
/** How near the line that is painted comes to a point. */
const painted = (points: P[], to: P): number => {
	let at: P = { x: 0, y: 0 }, least = Infinity;
	const see = (p: P) => { least = Math.min(least, Math.hypot(p.x - to.x, p.y - to.y)); };
	const ctx = {
		beginPath: () => {}, moveTo: (x: number, y: number) => { at = { x, y }; see(at); }, lineTo: (x: number, y: number) => { at = { x, y }; see(at); },
		quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => {
			for (let k = 1; k <= 20; k++) { const t = k / 20, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; see({ x: a * at.x + b * cx + c * x, y: a * at.y + b * cy + c * y }); }
			at = { x, y };
		},
	};
	drawSmoothLine(ctx as unknown as CanvasRenderingContext2D, points);
	return least;
};

beforeEach(() => { isNew.value = true; });

describe('a rectangle with a patch', () => {
	const ways: [string, AppState, QuickShape][] = [['Blob', pen(), shape], ['Blob, Forma perfecta', pen(), perfectQuickShape(shape)], ['Borrador, Mancha', pen({ tool: 'eraser' }), shape], ['Borrador, Mancha, Forma perfecta', pen({ tool: 'eraser' }), perfectQuickShape(shape)]];
	it.each(ways)('%s: what is painted goes through its four corners, also on the other side of the symmetry', (_, state, s) => {
		const { shapeOriginal, shapeMirrored } = made(s, { ...state, isSymmetryEnabled: true });
		for (const corner of cornersOf(s)) {
			expect(painted(shapeOriginal.points, corner)).toBeLessThan(1e-9);
			expect(painted(shapeMirrored!.points, { x: -corner.x, y: corner.y })).toBeLessThan(1e-9);
			expect(painted(asToday(() => made(s, state)).shapeOriginal.points, corner), 'before').toBeGreaterThan(0.5);
		}
	});

	it('its outline is the one it was, with each corner twice; and an SVG takes it as one outline, not as one with holes', () => {
		const is = made(shape, pen()).shapeOriginal.points, was = asToday(() => made(shape, pen())).shapeOriginal.points;
		expect(is).toHaveLength(was.length + 4);
		expect(is.filter((p, i) => !i || p.x !== is[i - 1].x || p.y !== is[i - 1].y)).toEqual(was);
		expect(outlinePathData(is)).toBeNull();
	});
});

describe('the rest, to the number', () => {
	const rest: [string, AppState, QuickShape][] = [
		['Blob with Suavizado', pen({ blobSmoothing: true }), shape], ['Blob with Orgánico', pen({ isOrganicMode: true }), shape], ['Blob, an ellipse', pen(), round],
		['the Pincel', pen({ tool: 'brush' }), shape], ['the Pincel, Fluido', pen({ tool: 'brush', brushMode: 'tapered' }), shape],
	];
	it.each(rest)('%s', (_, state, s) => {
		const points = (): Point[] => made(s, state).shapeOriginal.points;
		expect(points()).toEqual(asToday(points));
	});
});
