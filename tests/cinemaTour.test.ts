// «Recorrido» (canvas/cinemaTour.ts): how long Narrativa's whole tour is, checked against the camera of the screen, and its
// seam: the step from the last frame to the first is one more step of the video.
import { describe, expect, it } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { computeCinematicTick, CINEMATIC_DEPTH_MULTIPLIER, type StoryLoop } from '../src/components/strata/canvas/cinematicCamera';
import { cameraWaypoints } from '../src/components/strata/canvas/cameraWaypoints';
import { isHeavyVideo, particlesInLoop, stateInLoop, sweepHoldInLoop, tourSeconds } from '../src/components/strata/canvas/cinemaTour';
import { videoFrameCount } from '../src/components/strata/canvas/cinemaVideo';
import { dofSweepAt, dofSweepHold } from '../src/components/strata/canvas/dofSweep';
import { createParticles } from '../src/components/strata/canvas/renderParticles';
import type { AppState, Shape, Waypoint } from '../src/types/strataTypes';

// Stops of very different size, place and distance: the harder case for the path to close.
const stopsOf = (n: number): Waypoint[] => Array.from({ length: n }, (_, i) => ({
	x: 300 * Math.sin(i * 2.3), y: 200 * Math.cos(i * 1.7), z: -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER * i, layerIndex: i, radius: 90 + 70 * (i % 4),
}));
const story = (patch: Partial<AppState> = {}): AppState => ({ ...initialState, mode: 'cinematic', cinematicType: 'storytelling', ...patch });
const tick = (stops: Waypoint[], time: number, speed: number, hand: AppState['handheldIntensity'] | null, loop?: StoryLoop) => {
	const r = computeCinematicTick(0, 0, time, time, speed, 'storytelling', { x: 0, y: 0, z: 500, rotation: 0 }, stops.length, hand !== null, hand ?? 'low',
		0, 0, 0, { azimuth: 0, elevation: 0, targetAzimuth: 0, targetElevation: 0, panOffsetX: 0, panOffsetY: 0 }, stops, 800, 0, 1, 900, loop);
	return [r.newCamera.x, r.newCamera.y, r.newCamera.z, r.newCamera.rotation * 1000, r.focusLayerIndex! * 100];
};
const far = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
const frames = (n: number, speed: number, fps: number, hand: AppState['handheldIntensity'] | null) => {
	const total = videoFrameCount(story(), fps, tourSeconds(story({ cinematicSpeed: speed }), n)!, 1), stops = stopsOf(n);
	return Array.from({ length: total }, (_, i) => tick(stops, 0, speed, hand, { at: i / total, seconds: total / fps }));
};

describe('how long the tour is', () => {
	it.each([[2, 1, 13.333], [3, 1, 20], [10, 1, 66.667], [3, 0.5, 40], [10, 0.1, 666.667], [3, 3, 6.667], [10, 3, 22.222]])('%i layers at speed %f: %f s', (n, speed, seconds) => {
		expect(tourSeconds(story({ cinematicSpeed: speed }), n)).toBeCloseTo(seconds, 2);
	});

	// The opening beat is found by watching the camera, not taken from its constant.
	it.each([[2, 1], [3, 1], [10, 1], [3, 0.5], [3, 3], [10, 3]])('with %i layers at speed %f the camera of the screen is back on its first stop then, and not before', (n, speed) => {
		const stops = stopsOf(n), place = (time: number) => tick(stops, time, speed, null).slice(0, 2);
		const home = place(0), lasts = tourSeconds(story({ cinematicSpeed: speed }), n)! * speed;
		let beat = 0;
		while (far(place(beat + 0.01), home) === 0) beat += 0.01;
		expect(far(place(beat + lasts), home)).toBeLessThan(0.5);
		for (let s = 3; s < lasts - 3; s += 0.5) expect(far(place(beat + s), home)).toBeGreaterThan(1);
	});

	it('counts the layers with a drawing that are neither pinned nor hidden', () => {
		const shape = (layer: number, patch: Partial<Shape> = {}) => ({ id: `s${layer}`, type: 'path', zIndex: layer * -BASE_DEPTH_STEP, points: [{ x: 0, y: 0 }, { x: 50, y: 20 }], ...patch }) as Shape;
		const state = story({ totalLayers: 6, shapes: [shape(0), shape(1), shape(1), shape(2, { isEraser: true }), shape(4), shape(5)], locked3DLayers: [5] });
		expect(tourSeconds(state, cameraWaypoints(state).length)).toBeCloseTo(20, 5);
		const hidden = { ...state, hiddenLayers: [1] };
		expect(cameraWaypoints(hidden).map(w => w.layerIndex)).toEqual([0, 4]);
		expect(tourSeconds(hidden, cameraWaypoints(hidden).length)).toBeCloseTo(13.333, 2);
		// Hiding a layer changes nothing of the stops that stay.
		expect(cameraWaypoints(hidden)).toEqual(cameraWaypoints(state).filter(w => w.layerIndex !== 1));
	});

	it('is not offered with one layer or none, in another camera, in the flipbook or with the camera stopped', () => {
		expect(tourSeconds(story(), 1)).toBeNull();
		expect(tourSeconds(story(), 0)).toBeNull();
		expect(tourSeconds(story({ cinematicType: 'arc' }), 5)).toBeNull();
		expect(tourSeconds(story({ isAnimationMode: true }), 5)).toBeNull();
		expect(tourSeconds(story({ cinematicSpeed: 0 }), 5)).toBeNull();
	});
});

describe('the seam', () => {
	const cases = [2, 3, 10].flatMap(n => ([null, 'low', 'medium', 'high'] as const).flatMap(hand => [[n, hand, 1, 30], [n, hand, 0.4, 30], [n, hand, 1, 60], [n, hand, 3, 30]] as const));
	it.each(cases)('%i layers, handheld %s, speed %f, %i fps: the camera goes on through it', (n, hand, speed, fps) => {
		const all = frames(n, speed, fps, hand), at = (i: number) => all[(i + all.length) % all.length];
		const step = (i: number) => far(at(i), at(i + 1));
		// Without the focus, which on the first and the last stop changes direction, as on screen.
		const turn = (i: number) => far(at(i + 1).slice(0, 4).map((v, k) => v - at(i)[k]), at(i).slice(0, 4).map((v, k) => v - at(i - 1)[k]));
		const inside = all.map((_, i) => i).slice(1, -2);
		// The last frame is not the first one again.
		expect(step(-1)).toBeGreaterThan(0);
		// Nor a longer step than its neighbours': two frames each way, or half a second of them with the shake of the hand.
		const near = hand ? fps / 2 : 2;
		const around = Array.from({ length: near }, (_, k) => [step(k), step(-2 - k)]).flat();
		expect(step(-1)).toBeLessThanOrEqual(Math.max(...around) * 1.0001);
		// The velocity: it changes no more there than somewhere else in the video (2 %: at speed 3 the other turn-around of two
		// layers takes a handful of frames, and none falls on its very middle).
		for (const i of [-1, 0]) expect(turn(i)).toBeLessThanOrEqual(Math.max(...inside.map(turn)) * 1.02);
	});

	it('sets off at once: no opening beat', () => {
		for (const n of [3, 10]) {
			const all = frames(n, 1, 30, null);
			expect(far(all[0].slice(0, 2), all[1].slice(0, 2))).toBeGreaterThan(0);
			expect(far(all[0].slice(0, 2), all[30].slice(0, 2))).toBeGreaterThan(1);
		}
	});

	it('from three layers on it follows the path of the screen', () => {
		const stops = stopsOf(5), lasts = tourSeconds(story(), 5)!;
		for (let at = 0; at < 1; at += 0.013) {
			expect(far(tick(stops, 0, 1, null, { at, seconds: lasts }).slice(0, 2), tick(stops, 4.5 + at * lasts, 1, null).slice(0, 2))).toBeLessThan(1e-6);
		}
	});
});

describe('the effects with a clock of their own', () => {
	it.each([[13.333, 2, 4], [20, 3, 1.5], [66.667, 10, 8], [666.667, 10, 8], [66.667, 10, 1.5], [133.33, 2, 8], [22.222, 10, 1.5], [22.222, 10, 8], [8.889, 4, 3], [4.444, 2, 3]])('Barrido in %f s, %i layers, %f s each: whole trips, and near the time asked', (seconds, layers, hold) => {
		const fitted = sweepHoldInLoop(hold, layers, seconds);
		expect(dofSweepHold(fitted)).toBe(fitted);
		const trips = seconds / fitted / (2 * (layers - 1));
		expect(trips).toBeCloseTo(Math.round(trips), 6);
		const list = Array.from({ length: layers }, (_, i) => i), plane = (phase: number) => { const f = dofSweepAt(phase, list)!; return f.from + (f.to - f.from) * f.k; };
		expect(plane((seconds - 1e-6) / fitted)).toBeCloseTo(plane(0), 3);
	});

	it('only Barrido changes the state the loop is drawn with', () => {
		const state = story({ totalLayers: 3 }), z = (i: number) => i * -BASE_DEPTH_STEP;
		const scene = { sortedZs: [0, 1, 2].map(z), shapesByZ: new Map([0, 1, 2].map(i => [z(i), [{} as Shape]])) };
		expect(stateInLoop(state, scene, 20)).toBe(state);
		const sweep = { ...state, postProcessing: { ...state.postProcessing, focusSweep: 1, focusSweepHold: 4 }, postProcessingEnabled: { ...state.postProcessingEnabled, dof: true } };
		expect(stateInLoop(sweep, scene, 20).postProcessing.focusSweepHold).toBe(5);
	});

	it('the particles come back where they were, at the pace they had', () => {
		const particles = createParticles(60), was = particles.map(p => ({ ...p })), total = 400, layers = 3;
		const move = particlesInLoop(particles, layers, total);
		const seen = [0, 1, total - 1, total].map(i => { move(i); return particles.map(p => ({ x: p.x, y: p.y, rotation: p.rotation })); });
		was.forEach((p, k) => {
			const [first, second, last, again] = seen.map(s => s[k]);
			expect(again.x).toBeCloseTo(p.x, 6);
			expect(again.y).toBeCloseTo(p.y, 6);
			expect(again.rotation).toBeCloseTo(p.rotation, 6);
			const pace = Math.hypot(p.vx, p.vy) * layers;
			const step = (a: typeof first, b: typeof first) => Math.hypot(a.x - b.x, a.y - b.y);
			if (Math.abs(p.x) < 1490 && Math.abs(p.y) < 990) {
				expect(step(first, second)).toBeCloseTo(pace, 2);
				expect(step(last, first)).toBeCloseTo(pace, 2);
			}
			expect(particles[k].vx + particles[k].vy + particles[k].rotationSpeed).toBe(0);
		});
	});
});

it('warns over the heaviest 30 s video offered on each kind of device', () => {
	expect(isHeavyVideo(150e6, true)).toBe(false);
	expect(isHeavyVideo(300e6, true)).toBe(true);
	expect(isHeavyVideo(450e6, false)).toBe(false);
	expect(isHeavyVideo(1000e6, false)).toBe(true);
});
