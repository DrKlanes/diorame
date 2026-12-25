import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { composeOptions } from '../src/components/strata/canvas/composeLayer';
import { createLayerProjector } from '../src/components/strata/canvas/layerProjector';
import { MovingPictures } from '../src/components/strata/canvas/movingPictures';
import type { PerFrameComputed, RenderContext } from '../src/components/strata/canvas/renderContext';
import { createSettleFade } from '../src/components/strata/canvas/settleFade';
import { levelsFor, movingBlurs, pongBytes, softBytes, spreadAtRest, type LayerBlur } from '../src/components/strata/canvas/softLayer';
import { initialState } from '../src/constants/initialState';
import type { AppState, Shape } from '../src/types/strataTypes';

// The glow and the depth of field kept with a layer's picture while the view moves, where the browser cannot blur (Safari): how
// much they blur, when they are made again, the memory they take and that a failure leaves today's way. Pixels: tools/core-check.
vi.mock('../src/components/strata/canvas/postProcessing', async real => ({ ...await real<object>(), useNativeBlur: () => native }));
let native = false, broken: 'no' | 'context' = 'no', canvases: { width: number; height: number; calls: unknown[][] }[] = [];
const W = 1000, H = 800, MB = 1048576;

const contextOf = (calls: unknown[][]) => new Proxy({} as Record<string, unknown>, {
	get: (props, name: string) => name in props ? props[name] : name === 'isContextLost' ? () => false : (...args: unknown[]) => { calls.push([name, ...args, props.globalAlpha, props.globalCompositeOperation]); },
	set: (props, name: string, value) => { props[name] = value; return true; },
}) as unknown as CanvasRenderingContext2D;
const device = (userAgent: string) => vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 0, deviceMemory: 8 });

beforeEach(() => {
	native = false; broken = 'no'; canvases = [];
	device('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
	vi.stubGlobal('window', { location: { search: '' }, addEventListener: () => {}, removeEventListener: () => {} });
	vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {}, createElement: () => {
		const calls: unknown[][] = [], ctx = contextOf(calls), canvas = { width: 300, height: 150, calls, addEventListener: () => {}, getContext: () => broken === 'context' ? null : ctx };
		canvases.push(canvas);
		return canvas;
	} });
	vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });

const drawing = (size = 100): Shape[] => [{ id: 'a', type: 'stroke', color: '#112233', zIndex: 0, brushMode: 'ink', brushThickness: 20, points: [{ x: -size, y: -size * 0.8 }, { x: size, y: -size * 0.6 }, { x: size * 0.9, y: size * 0.8 }] }];
const view = (scale = 1, camX = 0) => createLayerProjector({ z: 0, isLocked3D: false, camX, camY: 0, layerScale: scale, layerOpacity: 1 }, {
	isCinematic: true, camera: { x: camX, y: 0, z: 0 }, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: W / 2, centerYScreen: H / 2, distortCenterX: W / 2, distortCenterY: H / 2,
	camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: 'yoyo', shake: { x: 0, y: 0 },
});
const tint = { color: [0, 0, 0] as [number, number, number], alpha: 0.02 };
const glow = (radius = 10): LayerBlur => ({ radius, mode: 'source-over', alpha: 0.5, isLayer: false, tint });
const dof = (radius = 15): LayerBlur => ({ radius, mode: 'source-over', alpha: 1, isLayer: true, tint });
let time = 0;
const context = (state: Partial<AppState> = {}, isStill = false, focus = {}) => ({
	state: { ...initialState, mode: 'cinematic', cinematicType: 'arc', ...state }, storyFocusRef: { current: null }, accumulatedHandheldTimeRef: { current: 0 },
	cameraRef: { current: { x: 0, y: 0, z: 0, rotation: 0 } }, lastShakeRef: { current: { x: 0, y: 0, z: 0 } }, accumulatedTimeRef: { current: isStill ? time : ++time }, ...focus,
}) as unknown as RenderContext;
const withFx = (on: Partial<AppState['postProcessingEnabled']>, more: Partial<AppState> = {}): Partial<AppState> => ({ fxMasterEnabled: true, postProcessingEnabled: { ...initialState.postProcessingEnabled, ...on }, ...more });
const moving = () => { const p = new MovingPictures(); p.follow(context(), false); p.follow(context(), false); return p; };
const next = (p: MovingPictures) => p.follow(context(), false);
const target = () => { const calls: unknown[][] = []; return { calls, ctx: contextOf(calls) }; };
const lay = (p: MovingPictures, key: number, shapes: Shape[], blurs: LayerBlur[], project = view(), ctx = target().ctx) => p.blur(ctx, key, initialState, shapes, project, W, H, blurs);

describe('how much a kept blur blurs', () => {
	it('as much as at rest, whatever the size of the picture, and without a step from one level to the next', () => {
		let last = 0;
		for (let radius = 1.4; radius < 70; radius *= 1.01) for (const k of [1, 1.25, 2.4]) {
			const wanted = spreadAtRest(radius) * k * k, { lo, mix } = levelsFor(wanted);
			expect(lo).toBeGreaterThanOrEqual(1);
			expect(mix).toBeGreaterThanOrEqual(0);
			expect(mix).toBeLessThanOrEqual(1);
			if (k === 1) { expect(lo + mix).toBeGreaterThanOrEqual(last - 0.12); last = lo + mix; }
		}
		// Twice the radius, four times the spread.
		expect(spreadAtRest(40) / spreadAtRest(20)).toBeCloseTo(4, 0);
	});
});

describe('which blurs a layer asks for', () => {
	const options = (state: Partial<AppState>, more: Partial<PerFrameComputed> = {}, depth = 4000) => composeOptions({ ...initialState, ...state }, { w: W, h: H, fxEnabled: true, isPixelArt: false, FL: 3840, fxFocusDist: 0, shapePattern: null, dofPrint: null, ...more } as PerFrameComputed, 1, depth, false);

	it('none where the browser blurs by itself, nor without effects, nor with the depth of field over Super Riso', () => {
		const both = withFx({ glow: true, dof: true });
		expect(movingBlurs(options(both)).map(b => b.isLayer)).toEqual([false, true]);
		expect(movingBlurs(options(both, { fxEnabled: false }))).toEqual([]);
		expect(movingBlurs(options(both, { dofPrint: {} as never }))).toEqual([]);
		expect(movingBlurs(options(withFx({})))).toEqual([]);
		native = true;
		expect(movingBlurs(options(both))).toEqual([]);
	});

	it('the glow goes on over a layer in focus, which stays sharp; the fog is in both', () => {
		const at = (depth: number, fog = false) => movingBlurs(options(withFx({ glow: true, dof: true, fog }), {}, depth));
		expect(at(0).map(b => b.isLayer)).toEqual([false]);
		expect(at(4000)[0].radius).toBe(20 * initialState.postProcessing.glow + at(4000)[1].radius);
		expect(at(9000, true).every(b => b.tint.alpha > 0.1)).toBe(true);
	});
});

describe('the blurs of a layer', () => {
	it('are made once and moved: one drawImage each', () => {
		const p = moving(), shapes = drawing(), soft = p.stats.soft;
		expect(lay(p, 0, shapes, [glow(25), dof()])).toBe('whole');
		const made = { ...soft };
		for (let i = 0; i < 20; i++) {
			next(p);
			const { ctx, calls } = target();
			expect(lay(p, 0, shapes, [glow(25), dof()], view(1, i * 9), ctx)).toBe('whole');
			expect(calls.filter(([name]) => name === 'drawImage')).toHaveLength(2);
		}
		expect(soft).toEqual(made);
		expect(p.stats.painted).toBe(1);
	});

	it('are mixed again only when the difference would be seen, and nothing is blurred again for it', () => {
		const p = moving(), shapes = drawing(), soft = p.stats.soft;
		lay(p, 0, shapes, [dof(12)]);
		const { levels, mixes } = soft;
		lay(p, 0, shapes, [dof(12.1)]);
		expect(soft.mixes).toBe(mixes);
		lay(p, 0, shapes, [dof(13)]);
		expect(soft).toEqual({ levels, mixes: mixes + 1 });
		lay(p, 0, shapes, [{ ...dof(13), tint: { color: [5, 5, 5], alpha: 0.4 } }]); // the fog, or the theme
		expect(soft.mixes).toBe(mixes + 2);
	});

	it('go with their picture: other strokes, other blurs', () => {
		const p = moving(), shapes = drawing(), soft = p.stats.soft;
		lay(p, 0, shapes, [dof()]);
		const { levels } = soft;
		next(p);
		lay(p, 0, [...shapes, { ...shapes[0], id: 'b' }], [dof()]);
		expect(p.stats.painted).toBe(2);
		expect(soft.levels).toBe(levels + 2);
		p.release();
		expect(p.bytes()).toBe(0);
		expect(canvases.every(c => c.width === 0)).toBe(true);
	});

	it('of a layer in focus go under it: the layer is still to be painted, from the same picture', () => {
		const p = moving(), shapes = drawing(), { ctx } = target();
		expect(lay(p, 0, shapes, [glow()])).toBe('glow');
		expect(p.draw(ctx, 0, initialState, shapes, view(), W, H, false)).toBe(true);
		expect(p.stats.painted).toBe(1);
	});

	it('are all there on the first frame that moves: waiting for them costs more', () => {
		const p = moving();
		for (let i = 0; i < 8; i++) expect(lay(p, i, drawing(), [dof()])).toBe('whole');
	});

	it('of an empty layer are nothing', () => {
		expect(lay(moving(), 0, [], [glow(), dof()])).toBeNull();
		expect(canvases).toHaveLength(0);
	});
});

describe('memory and failures', () => {
	it('ten large layers on an iPad stay under its limit, blurred all of them, and nothing is painted over and over', () => {
		device('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)');
		for (const blurs of [[glow()], [dof()], [glow(25), dof()], [dof(3)]]) {
			const p = moving(), layers = Array.from({ length: 10 }, () => drawing(620));
			let laid: unknown[] = [];
			const round = () => {
				next(p);
				laid = layers.map((shapes, i) => lay(p, i, shapes, blurs));
				if (!blurs.some(b => b.isLayer)) layers.forEach((shapes, i) => p.draw(target().ctx, i, initialState, shapes, view(), W, H, laid[i] === null));
				expect(p.bytes()).toBeLessThanOrEqual(96 * MB);
			};
			for (let i = 0; i < 40; i++) round();
			if (blurs[0].radius > 6) expect(laid).not.toContain(null);
			const { painted } = p.stats, { levels } = p.stats.soft;
			for (let i = 0; i < 5; i++) round();
			expect(p.stats.painted).toBe(painted);
			expect(p.stats.soft.levels).toBe(levels);
			expect(p.on).toBe(true);
			p.release();
		}
	});

	it('a very wide layer beside a very tall one do not leave the canvases of the way huge', () => {
		const p = moving(), line = (x: number, y: number): Shape[] => [{ ...drawing()[0], points: [{ x: -x, y: -y }, { x, y }] }];
		expect(lay(p, 0, line(3000, 1), [glow(25), dof()])).toBe('whole');
		expect(lay(p, 1, line(1, 3000), [glow(25), dof()])).toBe('whole');
		expect(pongBytes()).toBeLessThan(6 * MB);
		p.release();
	});

	it('softBytes says what they will take', () => {
		for (const blurs of [[glow(25), dof()], [dof(2)], [dof(5)], [glow(3)], [dof(30)]]) {
			const p = moving();
			p.release();
			canvases = [];
			lay(p, 0, drawing(300), blurs);
			const [{ width, height }] = canvases, taken = p.bytes() - width * height * 4;
			p.release();
			const said = softBytes(width, height, 1.25, blurs);
			expect(taken).toBeGreaterThan(0);
			expect(taken).toBeLessThanOrEqual(said);
			expect(said).toBeLessThan(width * height * 4 * 1.6);
		}
	});

	it('a canvas that cannot be had turns everything off, quietly', () => {
		const p = moving();
		lay(p, 0, drawing(), [dof()]);
		broken = 'context';
		next(p);
		expect(lay(p, 1, drawing(), [dof()])).toBeNull();
		expect(p.on).toBe(false);
		expect(p.bytes()).toBe(0);
		expect(console.warn).toHaveBeenCalledTimes(1);
	});
});

describe('when the view is made of kept blurs', () => {
	const fx = withFx({ glow: true, dof: true });
	it('a hand that stops for a moment has not stopped; without blurs, or where the browser makes them, it has', () => {
		vi.useFakeTimers();
		const stops = (state: Partial<AppState>) => {
			const p = new MovingPictures();
			p.follow(context(state), false); p.follow(context(state), false);
			const still = () => { vi.advanceTimersByTime(16); return p.follow(context(state, true), false); };
			return [still(), still(), still(), ...Array.from({ length: 7 }, still)].filter(Boolean).length;
		};
		expect(stops(fx)).toBeGreaterThanOrEqual(6);
		expect(stops(fx)).toBeLessThan(10);
		expect(stops({})).toBe(0);
		native = true;
		expect(stops(fx)).toBe(0);
	});

	it('the plane in focus moves it too, only there', () => {
		const pulls = () => {
			const p = new MovingPictures(), at = (focusDist: number) => p.follow(context({ ...fx, postProcessing: { ...initialState.postProcessing, focusDist } }, true), false);
			at(800);
			return at(900);
		};
		expect(pulls()).toBe(true);
		native = true;
		expect(pulls()).toBe(false);
	});
});

describe('from the last frame that moved to the one at rest', () => {
	const rc = (state = initialState) => ({ state }) as RenderContext;
	const start = () => {
		vi.useFakeTimers();
		const fade = createSettleFade(), calls: unknown[][] = [], ctx = Object.assign(contextOf(calls), { canvas: { width: W, height: H } });
		const alphas = () => calls.filter(([name]) => name === 'drawImage').map(c => c.at(-2) as number);
		return { fade, ctx, alphas };
	};
	it('goes little by little and ends on the frame at rest, whole', () => {
		const { fade, ctx, alphas } = start();
		expect(fade.step(ctx, rc(), true)).toBe(false);
		expect(fade.start(ctx, rc(), () => {})).toBe(true);
		let steps = 0;
		for (vi.advanceTimersByTime(16); fade.step(ctx, rc(), true); vi.advanceTimersByTime(16)) steps++;
		expect(steps).toBeGreaterThan(5);
		expect(alphas().at(-1)).toBe(1);
		// What is left of the last frame that moved.
		expect(alphas().reduce((left, a) => left * (1 - a), 1)).toBe(0);
		expect(canvases.every(c => c.width === 0)).toBe(true);
	});

	it('any change, or someone who copies the canvas, ends it there', () => {
		for (const how of ['moves', 'state', 'copy'] as const) {
			const { fade, ctx, alphas } = start();
			fade.start(ctx, rc(), () => {});
			vi.advanceTimersByTime(40);
			expect(how === 'copy' ? !fade.finish(ctx) : fade.step(ctx, rc(how === 'state' ? { ...initialState } : initialState), how !== 'moves')).toBe(false);
			expect(alphas()).toEqual([1]);
			expect(fade.step(ctx, rc(), true)).toBe(false);
		}
	});

	it('a canvas of another size never gets the old frame', () => {
		const { fade, ctx, alphas } = start();
		fade.start(ctx, rc(), () => {});
		vi.advanceTimersByTime(40);
		ctx.canvas.width = W / 2;
		expect(fade.step(ctx, rc(), true)).toBe(false);
		expect(alphas()).toEqual([]);
	});

	it('nor does it start when the view changes size just as it stops', () => {
		const { fade, ctx, alphas } = start();
		expect(fade.start(ctx, rc(), () => { canvases.at(-1)!.width = W / 2; })).toBe(false);
		expect(fade.step(ctx, rc(), true)).toBe(false);
		expect(alphas()).toEqual([]);
		expect(canvases.every(c => c.width === 0)).toBe(true);
	});

	it('does without where there is no canvas for it', () => {
		const { fade, ctx } = start();
		broken = 'context';
		expect(fade.start(ctx, rc(), () => {})).toBe(false);
		expect(fade.step(ctx, rc(), true)).toBe(false);
	});
});
