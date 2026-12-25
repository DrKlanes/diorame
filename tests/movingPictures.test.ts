import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLayerProjector } from '../src/components/strata/canvas/layerProjector';
import { MovingPictures } from '../src/components/strata/canvas/movingPictures';
import type { RenderContext } from '../src/components/strata/canvas/renderContext';
import type { FrameProjectionParams } from '../src/components/strata/canvas/transformPoint';
import { initialState } from '../src/constants/initialState';
import type { AppState, Shape } from '../src/types/strataTypes';

// The pictures CINEMA's live view moves instead of the strokes: where they fall, when they are painted again, the memory they
// may take, and that whatever goes wrong the caller is told to paint the strokes (null) and nothing is thrown.
const W = 1000, H = 800;
type Call = [name: string, ...args: unknown[]];
type FakeCanvas = { width: number; height: number; calls: Call[]; lose: () => void; getContext: () => CanvasRenderingContext2D | null };

let canvases: FakeCanvas[] = [];
let refuse: 'no' | 'context' | 'size' = 'no';
const contextOf = (calls: Call[], broken?: string) => new Proxy({} as Record<string, unknown>, {
	get: (props, name: string) => name in props ? props[name] : name === 'isContextLost' ? () => false : (...args: unknown[]) => {
		if (name === broken) throw new Error(`${name} failed`);
		calls.push([name, ...args]);
		if (name === 'createLinearGradient') return { addColorStop: () => {} };
	},
	set: (props, name: string, value) => { props[name] = value; return true; },
}) as unknown as CanvasRenderingContext2D;
const makeCanvas = (): FakeCanvas => {
	let lose = () => {}, width = 300;
	const calls: Call[] = [];
	const canvas = {
		get width() { return width; }, set width(v: number) { width = refuse === 'size' && v > 0 ? 0 : v; },
		height: 150, calls, lose: () => lose(),
		addEventListener: (type: string, run: () => void) => { if (type === 'contextlost') lose = run; },
		getContext: () => refuse === 'context' ? null : contextOf(calls),
	};
	canvases.push(canvas);
	return canvas;
};
const device = (userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', more = {}) => vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 0, deviceMemory: 8, ...more });

beforeEach(() => {
	canvases = [];
	refuse = 'no';
	device();
	vi.stubGlobal('window', { location: { search: '' }, addEventListener: () => {}, removeEventListener: () => {} });
	vi.stubGlobal('document', { createElement: makeCanvas, addEventListener: () => {}, removeEventListener: () => {} });
	vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const shape = (id: string, points: [number, number][], more: Partial<Shape> = {}): Shape =>
	({ id, type: 'stroke', color: '#112233', zIndex: 0, brushMode: 'ink', brushThickness: 20, points: points.map(([x, y]) => ({ x, y })), ...more });
const drawing = () => [shape('a', [[-100, -80], [120, -60], [90, 100]])];
const view = (scale = 1, more: Partial<FrameProjectionParams> = {}, camX = 0) => {
	const camRot = more.camRot ?? 0;
	return createLayerProjector({ z: 0, isLocked3D: false, camX, camY: 0, layerScale: scale, layerOpacity: 1 }, {
		isCinematic: true, camera: { x: camX, y: 0, z: 0 }, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: W / 2, centerYScreen: H / 2, distortCenterX: W / 2, distortCenterY: H / 2,
		camRot, cosR: Math.cos(camRot), sinR: Math.sin(camRot), poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: 'yoyo', shake: { x: 0, y: 0 }, ...more,
	});
};
let time = 0;
const context = (state: Partial<AppState> = {}, isStill = false) => ({
	state: { ...initialState, mode: 'cinematic', cinematicType: 'arc', ...state },
	cameraRef: { current: { x: 0, y: 0, z: 0, rotation: 0 } }, lastShakeRef: { current: { x: 0, y: 0, z: 0 } }, accumulatedTimeRef: { current: isStill ? time : ++time },
}) as unknown as RenderContext;
/** Pictures of a view already moving. */
const moving = () => { const p = new MovingPictures(); p.follow(context(), false); p.follow(context(), false); return p; };
const next = (p: MovingPictures, state?: Partial<AppState>) => p.follow(context(state), false);
const kept = () => canvases.filter(c => c.width > 0 && c.calls.length > 0);
const target = () => { const calls: Call[] = []; return { calls, ctx: contextOf(calls) }; };

describe('when the view is made of pictures', () => {
	it('only while CINEMA moves: not on its first frame, nor still, nor in Dibujar, nor covered, nor while something is exported', () => {
		const p = new MovingPictures();
		expect(p.follow(context(), false)).toBe(false);
		expect(p.follow(context(), false)).toBe(true);
		expect(p.follow(context({}, true), false)).toBe(false);
		expect(p.follow(context(), false)).toBe(true);
		for (const state of [{ mode: 'drawing' }, { isExporting: true }, { exportRequest: 'png' }] as Partial<AppState>[]) {
			p.draw(target().ctx, 0, initialState, drawing(), view(), W, H);
			expect(p.bytes()).toBeGreaterThan(0);
			expect(p.follow(context(state), false)).toBe(false);
			expect(p.bytes()).toBe(0);
			next(p); next(p);
		}
		p.draw(target().ctx, 0, initialState, drawing(), view(), W, H);
		expect(p.follow(context(), true)).toBe(false);
		expect(p.bytes()).toBe(0);
	});

	it('?pictures=0 leaves the strokes', () => {
		vi.stubGlobal('window', { location: { search: '?pictures=0' }, addEventListener: () => {}, removeEventListener: () => {} });
		const p = moving();
		expect(next(p)).toBe(false);
		expect(p.draw(target().ctx, 0, initialState, drawing(), view(), W, H)).toBeNull();
	});
});

describe('the picture of a layer', () => {
	it('falls where its strokes fall, to a hundredth of a pixel, whatever the camera does', () => {
		const views = [view(), view(0.4, {}, 70), view(2.2, { viewZoom: 1.3, viewPan: { x: 12, y: -40 } }), view(1, { camRot: 0.4 }), view(1.4, { isArcOrOrbit: true, arcPivotScale: 0.7, camera: { x: 90, y: 20, z: 0 } }, 90)];
		for (const project of views) {
			const p = moving(), shapes = drawing(), { ctx, calls } = target();
			expect(p.draw(ctx, 0, initialState, shapes, project, W, H)).toBe(true);
			const [, a, b, c, d, e, f] = calls.find(([name]) => name === 'setTransform') as [string, ...number[]];
			const [, x, y] = canvases.at(-1)!.calls.find(([name]) => name === 'moveTo') as [string, number, number];
			const there = project.point(shapes[0].points[0].x, shapes[0].points[0].y);
			expect(a * x + c * y + e).toBeCloseTo(there.x, 2);
			expect(b * x + d * y + f).toBeCloseTo(there.y, 2);
			expect(calls.map(([name]) => name)).toEqual(['save', 'setTransform', 'drawImage', 'restore']);
		}
	});

	it('is painted once and moved, and again when the view comes closer, when a stroke changes or when its colours do', () => {
		const p = moving(), shapes = drawing();
		const at = (project = view(), list = shapes, state: AppState = initialState) => { next(p); expect(p.draw(target().ctx, 0, state, list, project, W, H)).toBe(true); return p.stats.painted; };
		expect(at()).toBe(1);
		expect(at(view(1, {}, 30))).toBe(1);
		expect(at(view(1.2))).toBe(1);
		expect(at(view(1), [...shapes])).toBe(1); // the same strokes in another list
		expect(at(view(1.5))).toBe(2);
		expect(at(view(0.5))).toBe(3);
		expect(at(view(0.5), [...shapes, shape('b', [[0, 0], [9, 9], [0, 20]])])).toBe(4);
		expect(at(view(0.5), shapes, { ...initialState, layerRenderModes: { 0: 'grad' } })).toBe(5);
		expect(kept()).toHaveLength(1);
	});

	it('is painted one layer per frame: the others go on with their strokes', () => {
		const p = moving();
		expect(p.draw(target().ctx, 0, initialState, drawing(), view(), W, H)).toBe(true);
		expect(p.draw(target().ctx, -150, initialState, drawing(), view(), W, H)).toBeNull();
		next(p);
		expect(p.draw(target().ctx, -150, initialState, drawing(), view(), W, H)).toBe(true);
	});

	it('of an empty layer is nothing, and asks for no canvas', () => {
		const p = moving(), { ctx, calls } = target();
		expect(p.draw(ctx, 0, initialState, [], view(), W, H)).toBe(false);
		expect(calls).toEqual([]);
		expect(canvases).toHaveLength(0);
	});
});

describe('memory', () => {
	it('a layer much larger than the view keeps only what is around it, also turned; off the view, its strokes', () => {
		const p = moving(), huge = [shape('a', [[-9000, -9000], [9000, -9000], [9000, 9000]])];
		for (const project of [view(), view(3), view(1, { camRot: 0.5 })]) {
			next(p);
			expect(p.draw(target().ctx, 0, initialState, huge, project, W, H)).toBe(true);
			expect(p.bytes()).toBeLessThanOrEqual(3 * W * H * 4);
		}
		const { painted } = p.stats;
		next(p);
		p.draw(target().ctx, 0, initialState, huge, view(1, { camRot: 0.5 }, 50), W, H);
		expect(p.stats.painted).toBe(painted);
		const far = [shape('a', [[70000, 0], [90000, 0], [90000, 9000]])];
		next(p);
		expect(p.draw(target().ctx, -150, initialState, far, view(), W, H)).toBeNull();
		expect(p.on).toBe(true);
	});

	it('all together stay under what is set aside, less on a tablet, and the layers that do not fit go on with their strokes', () => {
		const sizes = [['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 384], ['Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', 96]] as const;
		for (const [agent, mb] of sizes) {
			device(agent);
			const p = moving(), w = 2600, h = 1400, wide = () => [shape('a', [[-1200, -600], [1200, -600], [1200, 600]])];
			const layers = Array.from({ length: 30 }, wide);
			let strokes = 0;
			for (let round = 0; round < 60; round++) {
				next(p);
				strokes = layers.filter((shapes, i) => p.draw(target().ctx, -150 * i, initialState, shapes, view(), w, h) === null).length;
				expect(p.bytes()).toBeLessThanOrEqual(mb * 1048576);
			}
			expect(p.bytes()).toBeGreaterThan(mb * 1048576 / 2);
			expect(strokes).toBeGreaterThan(0);
			expect(strokes).toBeLessThan(30);
			expect(p.on).toBe(true);
			// Settled: nothing is painted over and over to make room for the rest.
			const { painted } = p.stats;
			next(p);
			layers.forEach((shapes, i) => p.draw(target().ctx, -150 * i, initialState, shapes, view(), w, h));
			expect(p.stats.painted).toBe(painted);
		}
	});

	it('a picture nobody uses goes', () => {
		const p = moving();
		p.draw(target().ctx, 0, initialState, drawing(), view(), W, H);
		for (let i = 0; i < 95; i++) next(p);
		expect(p.bytes()).toBe(0);
	});
});

describe('when something fails, the strokes', () => {
	const failsQuietly = (p: MovingPictures, draw: () => boolean | null) => {
		expect(draw()).toBeNull();
		expect(p.on).toBe(false);
		expect(p.bytes()).toBe(0);
		expect(next(p)).toBe(false);
		const { length } = canvases;
		expect(p.draw(target().ctx, 0, initialState, drawing(), view(), W, H)).toBeNull();
		expect(canvases).toHaveLength(length); // it does not try again
		expect(console.warn).toHaveBeenCalledTimes(1);
	};

	for (const how of ['context', 'size'] as const) it(`the browser has no memory for the canvas (no ${how})`, () => {
		const p = moving();
		p.draw(target().ctx, -150, initialState, drawing(), view(), W, H);
		next(p);
		refuse = how;
		failsQuietly(p, () => p.draw(target().ctx, 0, initialState, drawing(), view(), W, H));
	});

	it('the browser takes a canvas back', () => {
		const p = moving();
		p.draw(target().ctx, 0, initialState, drawing(), view(), W, H);
		kept()[0].lose();
		failsQuietly(p, () => p.draw(target().ctx, 0, initialState, drawing(), view(), W, H));
	});

	it('moving the picture throws: the canvas of the frame is left as it was', () => {
		const p = moving(), calls: Call[] = [];
		failsQuietly(p, () => p.draw(contextOf(calls, 'drawImage'), 0, initialState, drawing(), view(), W, H));
		expect(calls.map(([name]) => name)).toEqual(['save', 'setTransform', 'restore']);
	});

	it('a canvas already let go says nothing', () => {
		const p = moving();
		p.draw(target().ctx, 0, initialState, drawing(), view(), W, H);
		const old = kept()[0];
		p.release();
		old.lose();
		expect(p.on).toBe(true);
	});
});
