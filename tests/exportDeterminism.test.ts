// Two exports of the same drawing are the same file (v3.28.5, Moisés's decision A): what the render draws from chance
// comes from fixed seeds, never from Math.random. Static look (ink texture, grain noise) → a fixed seed, the same live and
// in every export; animation (grain jitter, grunge step, particles) → derived from the exported frame's number.
// Math.random is left free here: a test that seeded it would prove nothing.
// Not covered here: the pixels of a whole renderFrame (browser check: example scene → Cine → Super Riso → PNG twice).
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { createInkTexture, createGrainNoise } from '../src/utils/canvasUtils';
import { seededRandom, INK_TEXTURE_SEED, GRAIN_FRAME_SEED } from '../src/utils/seededRandom';
import { applyGrain, applyGrunge } from '../src/components/strata/canvas/postProcessing';
import { createParticles } from '../src/components/strata/canvas/renderParticles';

type FakeCanvas = { width: number; height: number; pixels: Uint32Array | null; getContext: () => unknown };

const fakeCanvas = (): FakeCanvas => {
	const c: FakeCanvas = {
		width: 0, height: 0, pixels: null,
		getContext: () => ({
			createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
			putImageData: (img: { data: Uint8ClampedArray }) => { c.pixels = new Uint32Array(img.data.slice().buffer); },
			drawImage: (src: FakeCanvas) => { c.pixels = src.pixels; },
			imageSmoothingEnabled: true,
		}),
	};
	return c;
};

// Every call and every assignment on the context, in order: the «fingerprint» of a post-process.
const recordingCtx = () => {
	const log: string[] = [];
	const ctx = new Proxy({} as Record<string, unknown>, {
		get: (_t, k) => (...args: unknown[]) => { log.push(`${String(k)}(${args.map(a => typeof a === 'number' ? a.toFixed(9) : typeof a).join(',')})`); return {}; },
		set: (_t, k, v) => { log.push(`${String(k)}=${typeof v === 'number' ? v.toFixed(9) : String(v)}`); return true; },
	});
	return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
};

const bytes = (c: unknown) => Array.from((c as FakeCanvas).pixels!);

beforeAll(() => {
	vi.stubGlobal('document', { createElement: () => fakeCanvas() });
});
afterEach(() => vi.restoreAllMocks());

describe('ink texture and grain noise: fixed seeds', () => {
	it('the ink texture is the same on every call, without reading Math.random', () => {
		const spy = vi.spyOn(Math, 'random');
		const a = bytes(createInkTexture());
		Math.random(); Math.random(); // the free stream moves: the texture must not care
		const b = bytes(createInkTexture());
		expect(b).toEqual(a);
		expect(spy).toHaveBeenCalledTimes(2); // only the two calls above
	});

	it('the ink texture is mulberry32 under seed 1, the seed the Lab passes to renderDior', () => {
		const r = seededRandom(INK_TEXTURE_SEED);
		const expected = Array.from({ length: 256 * 256 }, () => (r() < 0.3 ? (15 << 24) >>> 0 : 0));
		expect(bytes(createInkTexture())).toEqual(expected);
	});

	it('an HQ export (cell 2) upscales the same texture', () => {
		expect(bytes(createInkTexture(2))).toEqual(bytes(createInkTexture(1)));
	});

	it('the grain noise is the same on every call, without reading Math.random', () => {
		const spy = vi.spyOn(Math, 'random');
		const a = bytes(createGrainNoise(300, 200));
		const b = bytes(createGrainNoise(300, 200));
		expect(b).toEqual(a);
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('animated FX in an export: derived from the frame number', () => {
	const grain = (frame: number) => {
		const { ctx, log } = recordingCtx();
		applyGrain(ctx, {} as HTMLCanvasElement, 1000, 750, 0.4, seededRandom(GRAIN_FRAME_SEED + frame));
		return log;
	};
	const grunge = (step: number) => {
		const { ctx, log } = recordingCtx();
		applyGrunge(ctx, { width: 1024, height: 1024 } as HTMLImageElement, 1000, 750, 0.5, step);
		return log;
	};

	it('the same frame exported twice draws the same grain and grunge', () => {
		const spy = vi.spyOn(Math, 'random');
		expect(grain(0)).toEqual(grain(0));
		expect(grain(7)).toEqual(grain(7));
		expect(grunge(3)).toEqual(grunge(3));
		expect(spy).not.toHaveBeenCalled();
	});

	it('the instrument sees a change: another frame jitters elsewhere', () => {
		expect(grain(1)).not.toEqual(grain(0));
		expect(grunge(4)).not.toEqual(grunge(3));
	});

	it('the particle field starts the same every time', () => {
		const spy = vi.spyOn(Math, 'random');
		expect(createParticles(50)).toEqual(createParticles(50));
		expect(spy).not.toHaveBeenCalled();
	});
});
