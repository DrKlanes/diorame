// Pinch and wheel on a CINEMA preset (canvas/cinemaDistance.ts): they move the camera's distance, the value of the
// Distance slider. The maths against the render's own layer scale. The pinch event by event, with the drag it now
// shares its two fingers with, is cinemaGesture.test.ts; real touches on the built app are e2e/cinema.spec.ts.
import { describe, it, expect } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { CINEMA_VIEW_DEFAULTS, VIEW_ZOOM_RANGE } from '../src/constants/cinemaView';
import { distanceForScale, distanceIsSeen, takesDistanceGesture, viewDepth, wheelScale } from '../src/components/strata/canvas/cinemaDistance';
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
