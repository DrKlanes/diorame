// Pinch and wheel on a CINEMA preset (canvas/cinemaDistance.ts): they move the camera's distance, the value of the
// Distance slider. The maths against the render's own layer scale, and the pinch event by event. Real touches on the
// built app are e2e/cinema.spec.ts; the canvas's own touch handlers, which this does not go through, are
// handlers.characterization.test.ts.
import { describe, it, expect } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { CINEMA_VIEW_DEFAULTS, VIEW_ZOOM_RANGE } from '../src/constants/cinemaView';
import { createDistancePinch, distanceForScale, distanceIsSeen, takesDistanceGesture, viewDepth, wheelScale } from '../src/components/strata/canvas/cinemaDistance';
import { computeCinematicTick } from '../src/components/strata/canvas/cinematicCamera';
import { layerScaleOf, restCameraZ } from '../src/utils/parallaxFrame';
import type { AppState, CinematicType } from '../src/types/strataTypes';

const cinema = (patch: Partial<AppState> = {}): AppState => ({
	...initialState, mode: 'cinematic', cinematicType: 'arc', totalLayers: 5,
	focalLength: CINEMA_VIEW_DEFAULTS.focalLength, viewZoomOffset: CINEMA_VIEW_DEFAULTS.viewZoomOffset, ...patch,
});
// Arc, Zoom, Crane and Truck stand here; the others travel through it.
const opticsOf = (s: AppState) => ({ camera: { x: 0, y: 0, z: restCameraZ(s.totalLayers, null), rotation: 0 }, focalLength: s.focalLength });
// The scale the render gives the middle layer of the scene, the plane a preset without a point of interest looks at.
const middleScale = (s: AppState) => layerScaleOf({ index: (s.totalLayers - 1) / 2, locked: false }, {
	focalLength: s.focalLength, viewZoomOffset: s.viewZoomOffset, layerSpacingFactor: s.layerSpacingFactor, cameraZ: opticsOf(s).camera.z,
})!.scale;

describe('which views take the distance gesture', () => {
	it('every CINEMA preset but Órbita, the flat view and storytelling; never DRAW', () => {
		const presets: CinematicType[] = ['forward', 'spiral', 'yoyo', 'pulse', 'twist', 'arc', 'crane', 'truck', 'zoom'];
		for (const cinematicType of presets) expect(takesDistanceGesture({ mode: 'cinematic', cinematicType })).toBe(true);
		for (const cinematicType of ['orbit', 'flat', 'storytelling'] as const) expect(takesDistanceGesture({ mode: 'cinematic', cinematicType })).toBe(false);
		expect(takesDistanceGesture({ mode: 'drawing', cinematicType: 'arc' })).toBe(false);
	});

	it('storytelling is the one preset where the distance is not seen: its camera takes it back out', () => {
		expect(distanceIsSeen({ cinematicType: 'storytelling' })).toBe(false);
		const waypoints = [{ x: 0, y: 0, z: -900, layerIndex: 2, radius: 300 }];
		const cameraZ = (viewZoomOffset: number) => computeCinematicTick(
			0.016, 0, 3, 0, 1, 'storytelling', { x: 0, y: 0, z: 500, rotation: 0 }, 5, false, 'low', 0, 0, -900,
			{ azimuth: 0, elevation: 0, targetAzimuth: 0, targetElevation: 0, panOffsetX: 0, panOffsetY: 0 }, waypoints, 3840, viewZoomOffset, 1, 900,
		).newCamera.z + viewZoomOffset;
		expect(cameraZ(-4500)).toBeCloseTo(cameraZ(1500), 6);
	});
});

describe('the distance for a scale', () => {
	it('the plane the preset looks at is seen as many times larger as the fingers ask', () => {
		for (const scale of [0.8, 1.25, 1.5, 2]) {
			const s = cinema();
			const next = distanceForScale(s.viewZoomOffset, viewDepth(s, opticsOf(s)), scale, s.focalLength);
			expect(middleScale({ ...s, viewZoomOffset: next }) / middleScale(s)).toBeCloseTo(scale, 2);
		}
	});

	it('with other separations of the layers and other lenses too', () => {
		for (const patch of [{ layerSpacingFactor: 0.4 }, { layerSpacingFactor: 2 }, { focalLength: 800 }, { totalLayers: 10 }]) {
			const s = cinema(patch);
			const next = distanceForScale(s.viewZoomOffset, viewDepth(s, opticsOf(s)), 1.3, s.focalLength);
			expect(middleScale({ ...s, viewZoomOffset: next }) / middleScale(s)).toBeCloseTo(1.3, 2);
		}
	});

	it('fingers apart bring the camera closer, together take it away, and back again', () => {
		const s = cinema();
		const depth = viewDepth(s, opticsOf(s));
		const closer = distanceForScale(s.viewZoomOffset, depth, 1.5, s.focalLength);
		expect(closer).toBeGreaterThan(s.viewZoomOffset);
		expect(distanceForScale(s.viewZoomOffset, depth, 1 / 1.5, s.focalLength)).toBeLessThan(s.viewZoomOffset);
		const back = distanceForScale(closer, viewDepth({ ...s, viewZoomOffset: closer }, opticsOf(s)), 1 / 1.5, s.focalLength);
		expect(Math.abs(back - s.viewZoomOffset)).toBeLessThanOrEqual(1);
	});

	it('never leaves the limits of the slider', () => {
		const s = cinema();
		const depth = viewDepth(s, opticsOf(s));
		expect(distanceForScale(s.viewZoomOffset, depth, 50, s.focalLength)).toBe(VIEW_ZOOM_RANGE.max);
		expect(distanceForScale(s.viewZoomOffset, depth, 0.02, s.focalLength)).toBe(VIEW_ZOOM_RANGE.min);
	});

	it('a scale of 1, or one that is no scale, leaves the distance as it is', () => {
		for (const scale of [1, 0, -2, NaN, Infinity]) expect(distanceForScale(-1234.5, 4000, scale, 3840)).toBe(-1234.5);
	});

	it('a camera on top of its plane still answers to the gesture', () => {
		expect(distanceForScale(0, 0, 2, 3840)).toBeGreaterThan(0);
		expect(distanceForScale(0, -900, 0.5, 3840)).toBeLessThan(0);
	});

	it('the depth follows the camera of the frame on screen, the point of interest and the animation mode', () => {
		const s = cinema();
		const rest = viewDepth(s, opticsOf(s));
		expect(rest).toBeCloseTo(s.focalLength - 1200 - s.viewZoomOffset, 6);
		expect(viewDepth(s, { ...opticsOf(s), camera: { x: 0, y: 0, z: opticsOf(s).camera.z - 700, rotation: 0 } })).toBeCloseTo(rest + 700, 6);
		// A point of interest on the front layer: the preset stands in front of THAT plane, so the depth is the same.
		const front = { ...s, pointOfInterest: { x: 0, y: 0, z: 0 } };
		expect(viewDepth(front, { camera: { x: 0, y: 0, z: restCameraZ(s.totalLayers, 0), rotation: 0 }, focalLength: s.focalLength })).toBeCloseTo(rest, 6);
		expect(viewDepth({ ...s, isAnimationMode: true, isAnimationFlatZ: true }, opticsOf(s))).toBe(s.focalLength - s.viewZoomOffset);
	});
});

describe('the wheel as a scale', () => {
	const wheel = (deltaY: number, more: Partial<{ deltaMode: number; ctrlKey: boolean }> = {}) => wheelScale({ deltaY, deltaMode: 0, ctrlKey: false, ...more });

	it('a notch of a mouse wheel is about 10 %: up is closer, down is farther', () => {
		expect(wheel(-100)).toBeCloseTo(1.105, 3);
		expect(wheel(100)).toBeCloseTo(0.905, 3);
		expect(wheel(-100) * wheel(100)).toBeCloseTo(1, 9);
	});

	it('the small steps of a trackpad add up to the same as one notch', () => {
		let scale = 1;
		for (let i = 0; i < 20; i++) scale *= wheel(-5);
		expect(scale).toBeCloseTo(wheel(-100), 9);
	});

	it('no single event is worth more than a notch', () => {
		expect(wheel(-4000)).toBe(wheel(-100));
		expect(wheel(4000)).toBe(wheel(100));
		expect(wheel(-40, { ctrlKey: true })).toBe(wheel(-100));
	});

	it('a wheel that counts in lines or pages, and the pinch of a trackpad (Ctrl)', () => {
		expect(wheel(-3, { deltaMode: 1 })).toBeCloseTo(wheel(-100), 9);
		expect(wheel(1, { deltaMode: 2 })).toBeCloseTo(wheel(100), 9);
		expect(wheel(-5, { ctrlKey: true })).toBeCloseTo(wheel(-50), 9);
	});
});

describe('the pinch, event by event', () => {
	const fingers = (half: number, dx = 0, dy = 0) => [{ clientX: 600 - half + dx, clientY: 400 + dy }, { clientX: 600 + half + dx, clientY: 400 + dy }];
	const rig = (patch: Partial<AppState> = {}) => {
		let state = cinema(patch);
		const sent: number[] = [];
		let disarmed = 0;
		const pinch = createDistancePinch({
			getState: () => state,
			getOptics: () => opticsOf(state),
			setDistance: offset => { sent.push(offset); state = { ...state, viewZoomOffset: offset }; },
			disarmDoubleTap: () => { disarmed++; },
		});
		return { pinch, sent, state: () => state, disarmed: () => disarmed };
	};

	it('works with the centre of the fingers still', () => {
		const r = rig();
		r.pinch.start(fingers(75));
		for (let half = 80; half <= 150; half += 5) r.pinch.move(fingers(half));
		expect(r.sent.length).toBeGreaterThan(5);
		expect(r.state().viewZoomOffset).toBeGreaterThan(CINEMA_VIEW_DEFAULTS.viewZoomOffset);
		// Anchored once the fingers have left the slop (85 → 150 from centre: 170 → 300 px apart).
		expect(middleScale(r.state()) / middleScale(cinema())).toBeCloseTo(300 / 170, 2);
	});

	it('fingers together take the camera away', () => {
		const r = rig();
		r.pinch.start(fingers(150));
		for (let half = 145; half >= 110; half -= 5) r.pinch.move(fingers(half));
		expect(r.state().viewZoomOffset).toBeLessThan(CINEMA_VIEW_DEFAULTS.viewZoomOffset);
	});

	it('two fingers travelling together, their distance kept, do nothing', () => {
		const r = rig();
		r.pinch.start(fingers(100));
		for (let i = 1; i <= 30; i++) r.pinch.move(fingers(100 + (i % 3) - 1, i * 12, i * 8));
		expect(r.sent).toEqual([]);
	});

	it('starts without a jump: the first step is as small as the fingers moved after the slop', () => {
		const r = rig();
		r.pinch.start(fingers(100));
		r.pinch.move(fingers(104));
		r.pinch.move(fingers(106));
		expect(r.sent).toEqual([]);
		r.pinch.move(fingers(107));
		expect(r.sent.length).toBe(1);
		expect(Math.abs(r.sent[0] - CINEMA_VIEW_DEFAULTS.viewZoomOffset)).toBeLessThan(60);
	});

	it('each step is the value outright: the same fingers give the same distance, whatever came between', () => {
		const a = rig(), b = rig();
		a.pinch.start(fingers(100)); b.pinch.start(fingers(100));
		a.pinch.move(fingers(112)); b.pinch.move(fingers(112));
		for (const half of [130, 180, 90, 160]) a.pinch.move(fingers(half));
		b.pinch.move(fingers(160));
		expect(a.state().viewZoomOffset).toBe(b.state().viewZoomOffset);
	});

	it('lifting a finger leaves the camera where it was, and the finger that stays moves nothing', () => {
		const r = rig();
		r.pinch.start(fingers(80));
		for (let half = 90; half <= 140; half += 10) r.pinch.move(fingers(half));
		const held = r.state().viewZoomOffset, steps = r.sent.length;
		r.pinch.end([fingers(140)[0]]);
		for (let i = 1; i <= 10; i++) r.pinch.move([{ clientX: 460 + i * 30, clientY: 400 + i * 10 }]);
		r.pinch.end([]);
		expect(r.state().viewZoomOffset).toBe(held);
		expect(r.sent.length).toBe(steps);
	});

	it('a second finger landing again starts a new pinch from where the camera is', () => {
		const r = rig();
		r.pinch.start(fingers(80));
		for (let half = 95; half <= 140; half += 15) r.pinch.move(fingers(half));
		r.pinch.end([fingers(140)[0]]);
		const held = r.state().viewZoomOffset;
		r.pinch.start(fingers(300));
		r.pinch.move(fingers(300));
		expect(r.state().viewZoomOffset).toBe(held);
		r.pinch.move(fingers(320));
		r.pinch.move(fingers(340));
		expect(r.state().viewZoomOffset).toBeGreaterThan(held);
		expect(r.state().viewZoomOffset - held).toBeLessThan(700);
	});

	it('two fingers are never half of a double tap; one finger leaves the double tap alone', () => {
		const r = rig();
		r.pinch.start([fingers(60)[0]]);
		expect(r.disarmed()).toBe(0);
		r.pinch.start(fingers(60));
		expect(r.disarmed()).toBe(1);
		r.pinch.end([]);
		r.pinch.start([fingers(60)[0]]);
		r.pinch.end([]);
		expect(r.disarmed()).toBe(1);
	});

	it('one finger, or three, never move the distance', () => {
		const r = rig();
		r.pinch.start([fingers(60)[0]]);
		for (let i = 1; i <= 10; i++) r.pinch.move([{ clientX: 540 + i * 20, clientY: 400 }]);
		r.pinch.end([]);
		const three = (spread: number) => [...fingers(spread), { clientX: 600, clientY: 300 }];
		r.pinch.start(three(60));
		for (let half = 70; half <= 160; half += 10) r.pinch.move(three(half));
		expect(r.sent).toEqual([]);
	});

	it('stops at the limits of the slider and comes back from them', () => {
		const r = rig();
		r.pinch.start(fingers(200));
		for (let half = 180; half >= 20; half -= 20) r.pinch.move(fingers(half));
		expect(r.state().viewZoomOffset).toBe(VIEW_ZOOM_RANGE.min);
		r.pinch.move(fingers(180));
		expect(r.state().viewZoomOffset).toBeGreaterThan(VIEW_ZOOM_RANGE.min);
	});
});
