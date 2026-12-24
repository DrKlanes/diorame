// «Tinta viva» in the exports that render their own frames (docs/tinta-viva.md, phase 3): the clock each one hands to
// the painting, which is the instant of the ink. The painting itself is put aside here (renderFrame is a stand-in that
// notes what it was given); the pixels of the real exports are tools/living-ink/exports.mjs.
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { renderAnimationFrames, type AnimationExportRenderOptions } from '../src/components/strata/canvas/animationExportRender';
import { renderSnapshot } from '../src/components/strata/canvas/drawSnapshot';
import { inkFrameOf, type InkFrame } from '../src/components/strata/canvas/livingInkFrame';
import type { RenderContext } from '../src/components/strata/canvas/renderContext';
import type { AppState } from '../src/types/strataTypes';
import { stroke, wavy } from './helpers/fixtures';

const painted: { clock: number; ink: InkFrame; layer: number }[] = [];
vi.mock('../src/components/strata/canvas/renderPipeline', () => ({
	renderFrame: (_ctx: unknown, rc: RenderContext) => {
		const clock = rc.accumulatedHandheldTimeRef.current;
		painted.push({ clock, ink: inkFrameOf(rc.state, clock, rc.exportFrame), layer: rc.state.currentLayerIndex });
	},
}));

beforeAll(() => {
	vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ getImageData: () => ({}) }) }) });
});
beforeEach(() => { painted.length = 0; });

const FRAMES = 5, FPS = 8;
const options = (rate: number, extra: Partial<AnimationExportRenderOptions> = {}): AnimationExportRenderOptions => {
	const state: AppState = {
		...initialState,
		mode: 'cinematic',
		totalLayers: FRAMES,
		animationFramerate: FPS,
		shapes: Array.from({ length: FRAMES }, (_, i) => stroke(`s${i}`, 'ink', wavy(), 20, i)),
		postProcessing: { ...initialState.postProcessing, livingInkRate: rate },
		postProcessingEnabled: { ...initialState.postProcessingEnabled, livingInk: true },
	};
	return {
		state, shapesByZ: new Map(), sortedZs: [], camera: { x: 0, y: 0, z: 0, rotation: 0 }, w: 800, h: 600,
		paperImg: null, risoGrain: null, grungeImg: null, particles: [], noiseCanvas: null, shapePattern: null,
		getActiveZ: i => i * -150, ...extra,
	};
};

describe('GIF and PNG sequence: every frame at its own second', () => {
	it('frame i is painted with the clock at i / fps, one layer after another', async () => {
		await renderAnimationFrames(options(0));
		expect(painted.map(p => p.layer)).toEqual([0, 1, 2, 3, 4]);
		painted.forEach((p, i) => expect(p.clock).toBeCloseTo(i / FPS, 12));
	});

	it('continuous: the ink has walked i / fps seconds, and the turn is the whole animation', async () => {
		await renderAnimationFrames(options(0));
		painted.forEach((p, i) => {
			expect(p.ink.time).toBeCloseTo(i / FPS, 12);
			expect(p.ink.turn).toBeCloseTo(FRAMES / FPS, 12);
		});
		// The loop: nothing of the turn before in the first frame, more of it in each one after.
		expect(painted[0].ink.fade).toBe(0);
		for (let i = 1; i < FRAMES; i++) expect(painted[i].ink.fade).toBeGreaterThan(painted[i - 1].ink.fade);
		expect(painted[FRAMES - 1].ink.fade).toBeLessThan(1);
	});

	it('at 4 a second: the ink holds its step, never ahead of the frame, never a step behind', async () => {
		await renderAnimationFrames(options(4));
		const turn = FRAMES / FPS, step = turn / Math.max(1, Math.round(turn * 4));
		painted.forEach((p, i) => {
			expect(p.ink.time).toBeLessThanOrEqual(i / FPS + 1e-9);
			expect(p.ink.time).toBeGreaterThan(i / FPS - step - 1e-9);
			expect(Math.abs(p.ink.time / step - Math.round(p.ink.time / step))).toBeLessThan(1e-9);
		});
		expect(new Set(painted.map(p => p.ink.time.toFixed(9))).size).toBeGreaterThan(1);
	});
});

describe('a PNG re-rendered: the instant it is asked for', () => {
	it('the clock of the painting is the seconds given, and 0 when none are', () => {
		renderSnapshot(options(12, { seconds: 37.4 }), 2);
		renderSnapshot(options(12), 2);
		expect(painted.map(p => p.clock)).toEqual([37.4, 0]);
		// One frame, no loop: the ink of that second, held to the rhythm.
		expect(painted[0].ink).toMatchObject({ time: Math.floor(37.4 * 12 + 1e-6) / 12, turn: 0, fade: 0 });
	});
});
