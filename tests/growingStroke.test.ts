// A long stroke of the Pincel under the pen (canvas/growingStroke.ts): painted by stretches it is the stroke the release
// leaves, what is settled stays still, and a frame costs the same however long it has been going. And the samples a slow frame
// swallows (canvas/penSamples.ts). Pixels and time: docs/suavizado-pincel.md.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SMOOTHING_PX } from '../src/constants/brushSmoothing';
import { initialState } from '../src/constants/initialState';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { paintLiveBrush } from '../src/components/strata/canvas/growingStroke';
import { createLayerProjector } from '../src/components/strata/canvas/layerProjector';
import { lostSamples } from '../src/components/strata/canvas/penSamples';
import { layerLight } from '../src/components/strata/canvas/light';
import { renderPathShape } from '../src/components/strata/canvas/renderPathShape';
import { growLine, type GrowingLine } from '../src/utils/strokeSmoothing';
import type { AppState, BrushMode, LayerGradParams, Point } from '../src/types/strataTypes';

const MODES: BrushMode[] = ['uniform', 'tapered', 'ink', 'cleanInk'];
const W = 1600, H = 1200;

/** A canvas that writes down its curves: each one, the point it goes round and the one where it ends. */
type Curve = [x: number, y: number, endX: number, endY: number];
type Sheet = { curves: Curve[]; touched: number; copied: Sheet[]; ctx: CanvasRenderingContext2D };
function sheet(): Sheet {
	const s = { curves: [], touched: 0, copied: [] } as unknown as Sheet, canvas = { width: 0, height: 0, sheet: s, getContext: () => s.ctx };
	const known: Record<string, unknown> = {
		canvas,
		quadraticCurveTo: (...curve: Curve) => { s.curves.push(curve); },
		clearRect: () => { s.curves = []; s.copied = []; },
		fill: () => { s.touched++; },
		stroke: () => { s.touched++; },
		drawImage: (from: { sheet: Sheet }) => { s.copied.push(from.sheet); },
		createLinearGradient: (...line: number[]) => { laid.push(line); return { addColorStop: () => {} }; },
		createRadialGradient: (...circles: number[]) => { laid.push(circles); return { addColorStop: () => {} }; },
	};
	s.ctx = new Proxy(known, { get: (o, key: string) => (key in o ? o[key] : () => {}), set: (o, key: string, value) => { o[key] = value; return true; } }) as unknown as CanvasRenderingContext2D;
	return s;
}
/** Everything seen on it: its curves and those of the pictures copied. */
const seen = (s: Sheet): Curve[] => [...s.curves, ...s.copied.flatMap(seen)];

const none = { x: 0, y: 0 };
const project = createLayerProjector({ z: 0, isLocked3D: false, camX: 0, camY: 0, layerScale: 1, layerOpacity: 1 }, {
	isCinematic: false, camera: { x: 0, y: 0, z: 0 }, viewZoom: 2, viewPan: none, centerXScreen: W / 2, centerYScreen: H / 2, distortCenterX: W / 2, distortCenterY: H / 2,
	camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: '', shake: none,
} as unknown as Parameters<typeof createLayerProjector>[1]);
const params = { isPixelArt: false, pSize: 1, pixelArtSize: 4, layerRenderModes: {}, layerGradParams: {}, w: W, h: H } as Parameters<typeof renderPathShape>[6];
const pen = (brushMode: BrushMode, isOn: boolean, more: Partial<AppState> = {}): AppState => ({ ...initialState, tool: 'brush', brushMode, brushSmoothing: { uniform: isOn, tapered: isOn, ink: isOn, cleanInk: isOn }, currentBrushThickness: 20, isSymmetryEnabled: false, ...more });
/** A hand that goes round and round, fast, without lifting: a sample per frame. */
const scribble = (seconds: number): Point[] => Array.from({ length: seconds * 60 }, (_, i) => {
	const a = i * 2500 / 60 / 260;
	return { x: 260 * Math.cos(a) * (1 + 0.4 * Math.sin(a / 7)) + Math.sin(i * 1.7), y: 260 * Math.sin(a) + 60 * Math.cos(a / 5) + Math.cos(i * 2.3), pressure: 0.5 };
});
const whole = (points: Point[], state: AppState): Curve[] => {
	const s = sheet(), { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state, 0);
	for (const shape of shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal]) renderPathShape(s.ctx, shape, shape.points, project, 0, 0, params, true);
	return s.curves;
};

let made: Sheet[] = [];
/** The gradients asked for: where each one begins and ends. */
let laid: number[][] = [];
beforeEach(() => {
	vi.useFakeTimers();
	made = [];
	laid = [];
	vi.stubGlobal('document', { createElement: () => { const s = sheet(); made.push(s); return s.ctx.canvas; } });
});
afterEach(() => {
	// The canvases are given back after a while without painting: the next test makes its own.
	vi.runAllTimers();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

/** Draws it sample by sample, and says what each frame painted. */
function live(all: Point[], state: AppState, after: (points: Point[], view: Sheet, i: number) => void, look = params): void {
	const points: Point[] = [], view = sheet();
	all.forEach((p, i) => {
		points.push(p);
		view.curves = [];
		view.copied = [];
		paintLiveBrush(view.ctx, points, state, 0, null, project, look);
		after(points, view, i);
	});
}

describe('a long stroke under the pen', () => {
	for (const mode of ['uniform', 'ink', 'cleanInk'] as const) for (const isOn of [false, true]) it(`${mode}, Suavizado ${isOn ? 'on' : 'off'}: every curve of the released stroke is painted, and no other`, () => {
		const cell = (x: number, y: number) => `${Math.round(x / 0.01)},${Math.round(y / 0.01)}`, state = pen(mode, isOn, { isSymmetryEnabled: isOn });
		live(scribble(9), state, (points, view, i) => {
			if (i !== 200 && i !== 539) return;
			// Stretches can be traced backwards: a curve is told by the point it goes round.
			const painted = seen(view), left = whole(points, state), near = new Set<string>(), all = new Set<string>();
			for (const [curves, set] of [[painted, near], [left, all]] as const) for (const [x, y] of curves) for (const dx of [-0.01, 0, 0.01]) for (const dy of [-0.01, 0, 0.01]) set.add(cell(x + dx, y + dy));
			expect(left.length).toBeGreaterThan(1000);
			expect(left.filter(([x, y]) => !near.has(cell(x, y)))).toEqual([]);
			expect(painted.filter(([x, y]) => !all.has(cell(x, y)))).toEqual([]);
		});
	});

	for (const mode of ['uniform', 'ink', 'cleanInk', 'tapered'] as const) it(`${mode}, with the axis of the symmetry moved and tilted: both sides are where the released stroke leaves them`, () => {
		const state = pen(mode, true, { isSymmetryEnabled: true, symmetryAxis: { angle: 0.6, offset: -70 } }), key = (x: number, y: number) => `${Math.floor(x / 4)},${Math.floor(y / 4)}`;
		live(scribble(9), state, (points, view, i) => {
			if (i !== 300 && i !== 539) return;
			const grid = new Map<string, Curve[]>();
			for (const c of seen(view)) grid.set(key(c[0], c[1]), [...(grid.get(key(c[0], c[1])) ?? []), c]);
			let worst = 0;
			for (const [x, y] of whole(points, state)) {
				let best = Infinity;
				for (const dx of [-4, 0, 4]) for (const dy of [-4, 0, 4]) for (const c of grid.get(key(x + dx, y + dy)) ?? []) best = Math.min(best, Math.hypot(c[0] - x, c[1] - y));
				worst = Math.max(worst, best);
			}
			expect(view.copied.length).toBe(1);
			expect(worst).toBeLessThan(mode === 'tapered' ? 0.5 : 0.02);
		});
	});

	for (const mode of ['uniform', 'ink', 'cleanInk', 'tapered'] as const) for (const isSymmetryEnabled of [false, true]) it(`${mode} in a layer with a gradient, symmetry ${isSymmetryEnabled ? 'on' : 'off'}: it is by stretches too, and each side has the gradient of the released stroke`, () => {
		const state = pen(mode, true, { isSymmetryEnabled, symmetryAxis: { angle: 0.6, offset: -70 } }), graded = { ...params, layerRenderModes: { 0: 'grad' } } as typeof params, sides = isSymmetryEnabled ? 2 : 1;
		live(scribble(9), state, (points, view, i) => {
			const live = laid;
			laid = [];
			expect(live).toHaveLength(i ? sides : 0);
			if (i !== 100 && i !== 300 && i !== 539) return;
			expect(view.copied.length).toBe(i === 100 ? 0 : sides);
			const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state, 0);
			for (const shape of shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal]) renderPathShape(sheet().ctx, shape, shape.points, project, 0, 0, graded, true);
			live.flat().forEach((v, k) => expect(Math.abs(v - laid.flat()[k])).toBeLessThan(0.5));
			laid = [];
		}, graded);
	});

	for (const mode of ['uniform', 'ink', 'tapered'] as const) for (const look of [{ radial: true, lightX: .3, lightY: -.4 }, { whole: true }, { whole: true, radial: true, lightX: -.5 }]) it(`${mode}, symmetric, the first of its layer, with a gradient ${JSON.stringify(look)}: it is lit as the released stroke`, () => {
		const grad = { angle: 30, intensity: 0.5, gradType: 'solid', ...look } as LayerGradParams, state = pen(mode, true, { isSymmetryEnabled: true, symmetryAxis: { angle: 0.6, offset: -70 } });
		const graded = { ...params, layerRenderModes: { 0: 'grad' }, layerGradParams: { 0: grad } } as typeof params, sides = grad.whole ? 1 : 2;
		live(scribble(9), state, (points, _view, i) => {
			const live = laid;
			laid = [];
			if (i !== 300 && i !== 539) return;
			expect(live).toHaveLength(sides);
			const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state, 0), both = [shapeOriginal, shapeMirrored!], light = layerLight(both, grad, project);
			for (const shape of both) renderPathShape(sheet().ctx, shape, shape.points, project, 0, 0, { ...graded, light }, true);
			// Where a line is laid does not matter, only how far along it each point is. A round one is measured in thirty-two directions:
			// half a hundredth of its radius.
			const along = ([ax, ay, bx, by]: number[], x: number, y: number) => ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
			live.forEach((of, k) => {
				if (grad.radial) of.forEach((v, j) => expect(Math.abs(v - laid[k][j])).toBeLessThan(6));
				else for (const [x, y] of [[0, 0], [900, 100], [300, 1100]]) expect(Math.abs(along(of, x, y) - along(laid[k], x, y))).toBeLessThan(0.001);
			});
			laid = [];
		}, graded);
	});

	it('over a layer with a light of its own, the stroke takes that one from the first sample to the last', () => {
		const graded = { ...params, layerRenderModes: { 0: 'grad' }, layerGradParams: { 0: { angle: 30, intensity: 0.5, gradType: 'solid', whole: true } }, light: { ax: 1, ay: 2, bx: 30, by: 40 } } as typeof params;
		for (const tool of ['brush', 'blob'] as const) live(scribble(6), pen('ink', true, { tool, isSymmetryEnabled: true }), (_points, _view, i) => {
			if (i) for (const line of laid) expect(line).toEqual([1, 2, 30, 40]);
			expect(laid.length).toBeGreaterThan(i ? 0 : -1);
			laid = [];
		}, graded);
	});

	it('Blob in a layer with a gradient: on every frame it is the shape it would leave, with its gradient, on both sides. In a flat layer it is as always', () => {
		const state = pen('ink', false, { tool: 'blob', blobSmoothing: false, isSymmetryEnabled: true }), graded = { ...params, layerRenderModes: { 0: 'grad' } } as typeof params;
		live(scribble(3), state, (points, view, i) => {
			if (i % 40) return;
			const live = laid, left = sheet(), { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state, 0);
			laid = [];
			if (i) for (const shape of [shapeOriginal, shapeMirrored!]) renderPathShape(left.ctx, shape, shape.points, project, 0, 0, graded, true);
			expect(view.curves).toEqual(left.curves);
			expect(live.slice(-2)).toEqual(laid);
			laid = [];
		}, graded);
		expect(paintLiveBrush(sheet().ctx, scribble(1), state, 0, null, project, params)).toBeNull();
		expect(paintLiveBrush(sheet().ctx, scribble(1), { ...state, tool: 'eraser' }, 0, null, project, graded)).toBeNull();
	});

	it('Blob with Suavizado: under the pen, the outline of the hand; held into a shape, what will stay', () => {
		const state = pen('ink', false, { tool: 'blob', blobSmoothing: true }), graded = { ...params, layerRenderModes: { 0: 'grad' } } as typeof params, points = scribble(1);
		const curvesOf = (hand: Point[] | null) => { const s = sheet(); paintLiveBrush(s.ctx, points, state, 0, hand, project, graded); return s.curves; };
		expect(curvesOf(null)).toHaveLength(points.length - 2);
		expect(curvesOf(points)).toEqual(whole(points, state));
	});

	it('Ink, thick and slow, with samples it passes over: every curve of the released stroke is painted, and no other', () => {
		// 2.2 to 6.2 units from one sample to the next, and at this thickness Ink wants them 4.05 apart.
		let a = 0;
		const slow = Array.from({ length: 2600 }, (_, i): Point => {
			a += (4.2 + 2 * Math.sin(i / 40)) / 260;
			return { x: 260 * Math.cos(a) * (1 + 0.4 * Math.sin(a / 7)), y: 260 * Math.sin(a) + 60 * Math.cos(a / 5), pressure: 0.5 };
		}), state = pen('ink', false, { currentBrushThickness: 45, isSymmetryEnabled: true }), cell = (x: number, y: number) => `${Math.round(x / 0.01)},${Math.round(y / 0.01)}`;
		live(slow, state, (points, view, i) => {
			if (i !== 1900 && i !== 2251 && i !== 2599) return;
			expect(view.copied.length).toBe(1);
			const painted = seen(view), left = whole(points, state), near = new Set<string>(), all = new Set<string>();
			for (const [curves, set] of [[painted, near], [left, all]] as const) for (const [x, y] of curves) for (const dx of [-0.01, 0, 0.01]) for (const dy of [-0.01, 0, 0.01]) set.add(cell(x + dx, y + dy));
			expect(left.filter(([x, y]) => !near.has(cell(x, y)))).toEqual([]);
			expect(painted.filter(([x, y]) => !all.has(cell(x, y)))).toEqual([]);
		});
	});

	it('Fluido is never more than a fraction of a pixel off its thickness', () => {
		live(scribble(11), pen('tapered', true), (points, view, i) => {
			if (i < 400 || i % 53) return;
			const grid = new Map<string, Curve[]>(), key = (x: number, y: number) => `${Math.floor(x / 4)},${Math.floor(y / 4)}`;
			for (const c of seen(view)) grid.set(key(c[0], c[1]), [...(grid.get(key(c[0], c[1])) ?? []), c]);
			let worst = 0;
			for (const [x, y] of whole(points, pen('tapered', true))) {
				let best = Infinity;
				for (const dx of [-4, 0, 4]) for (const dy of [-4, 0, 4]) for (const c of grid.get(key(x + dx, y + dy)) ?? []) best = Math.min(best, Math.hypot(c[0] - x, c[1] - y));
				worst = Math.max(worst, best);
			}
			expect(worst).toBeLessThan(0.5);
		});
	});

	it('Fluido is exact as soon as the pen stops', () => {
		const all = scribble(9), state = pen('tapered', true), cell = ([x, y]: Curve) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
		live(all, state, (points, view, i) => {
			if (i < all.length - 1) return;
			for (let frame = 0; frame < 20; frame++) {
				view.curves = [];
				view.copied = [];
				paintLiveBrush(view.ctx, points, state, 0, null, project, params);
			}
			expect(view.copied.length).toBe(1);
			const painted = new Set(seen(view).map(cell)), left = whole(points, state).map(cell);
			// But for the odd one that rounds to the other side.
			expect(left.filter(c => !painted.has(c)).length).toBeLessThan(left.length / 100);
		});
	});

	for (const mode of MODES) it(`${mode}: a frame after twenty seconds paints no more than one after eight seconds, and the picture is hardly touched`, () => {
		const frames: number[] = [];
		let touched = 0, last = 0;
		live(scribble(20), pen(mode, true), (_, view, i) => {
			const now = made.reduce((sum, s) => sum + s.touched, 0);
			frames.push(view.curves.length);
			if (i >= 480 && now > last) touched++;
			last = now;
		});
		const most = (from: number, to: number) => Math.max(...frames.slice(from, to));
		expect(most(1000, 1200)).toBeLessThan(1.35 * most(300, 480));
		expect(touched / (1200 - 480)).toBeLessThan(mode === 'tapered' ? 0.5 : 0.05);
	});

	it('the canvases are given back when nothing is painted for a while', () => {
		live(scribble(9), pen('uniform', true), () => {});
		expect(made.map(s => s.ctx.canvas.width)).toEqual([W]);
		vi.runAllTimers();
		expect(made.map(s => s.ctx.canvas.width)).toEqual([0]);
	});
});

describe('the line of a growing stroke', () => {
	const how = (reachPx: number) => ({ pxPerWorld: 1, reachPx });
	for (const mode of MODES) for (const reach of [0, SMOOTHING_PX.medium]) it(`${mode}, reach ${reach}: sample by sample it is the line of the whole, and what is settled stays`, () => {
		const all = scribble(9), points: Point[] = [];
		let was = null as GrowingLine | null, line: Point[] | null = null, still: Point[] = [];
		all.forEach((p, i) => {
			points.push(p);
			const now = growLine(points, mode, 20, how(reach), was);
			was = now;
			if (now.line === line && i % 20) return;
			if (now.line === line) expect(now.line.slice(0, still.length)).toEqual(still);
			({ line } = now);
			still = now.line.slice(0, now.settled).map(q => ({ ...q }));
		});
		expect(was!.line).toEqual(growLine(all, mode, 20, how(reach)).line);
		if (reach || mode === 'uniform') expect(was!.settled).toBeGreaterThan(was!.line.length / 2);
	});
});

describe('the samples a slow frame swallows', () => {
	const at = (timeStamp: number) => ({ timeStamp, clientX: timeStamp, clientY: 0 });
	const move = (timeStamp: number, inside: number[] = [timeStamp]) => ({ ...at(timeStamp), getCoalescedEvents: () => inside.map(at) });

	it('on time there is nothing to add', () => {
		const stroke = {};
		for (let t = 0; t < 200; t += 16) expect(lostSamples(move(t, [t - 8, t - 4, t]), stroke)).toEqual([]);
	});

	it('a late move gives back what it carries, as far apart as on time', () => {
		const stroke = {};
		lostSamples(move(100), stroke);
		const inside = Array.from({ length: 30 }, (_, i) => 104 + 4 * i);
		const times = lostSamples(move(220, inside), stroke).map(m => m.timeStamp);
		expect(times.length).toBeGreaterThan(6);
		[100, ...times, 220].reduce((a, b) => { expect(b - a).toBeGreaterThanOrEqual(12); expect(b - a).toBeLessThanOrEqual(24); return b; });
	});

	it('nothing where the browser does not have them, nor from the stroke before', () => {
		const stroke = {};
		lostSamples(at(0), stroke);
		expect(lostSamples(at(500), stroke)).toEqual([]);
		expect(lostSamples(move(5000, [4990, 5000]), {})).toEqual([]);
	});
});
