// «Grabar toma» of the Free camera (v3.31.0, canvas/orbitTake.ts): what the take gives the video renderer at any instant.
import { describe, it, expect } from 'vitest';
import { takeAt, isOrbitView, type OrbitTake } from '../src/components/strata/canvas/orbitTake';
import type { AppState } from '../src/types/strataTypes';

const st = (viewZoomOffset: number, extra: Partial<AppState> = {}) => ({ viewZoomOffset, mode: 'cinematic', cinematicType: 'orbit', ...extra }) as unknown as AppState;
const pose = (azimuth: number, elevation: number, panOffsetX = 0, panOffsetY = 0) =>
	({ azimuth, elevation, targetAzimuth: 9, targetElevation: 9, panOffsetX, panOffsetY });

const a = st(0, { focalLength: 800 });
const b = st(100, { focalLength: 1200 });
const take: OrbitTake = { durationMs: 200, samples: [
	{ t: 0, orbit: pose(0, 0.2), state: a },
	{ t: 100, orbit: pose(1, 0.4, 10, -10), state: b },
	{ t: 200, orbit: pose(1, 0.4, 10, -10), state: b },
] };

describe('takeAt', () => {
	it('interpolates the orbit pose and puts the target on it (the camera smoothing does not move it again)', () => {
		const { orbit } = takeAt(take, 50);
		expect(orbit.azimuth).toBeCloseTo(0.5);
		expect(orbit.elevation).toBeCloseTo(0.3);
		expect(orbit.panOffsetX).toBeCloseTo(5);
		expect(orbit.panOffsetY).toBeCloseTo(-5);
		expect(orbit.targetAzimuth).toBe(orbit.azimuth);
		expect(orbit.targetElevation).toBe(orbit.elevation);
	});

	it('interpolates the zoom and keeps every other field of the earlier live frame', () => {
		const { state } = takeAt(take, 25);
		expect(state.viewZoomOffset).toBeCloseTo(25);
		expect(state.focalLength).toBe(800);
	});

	it('gives the live frame itself when nothing interpolates', () => {
		expect(takeAt(take, 150).state).toBe(b);
	});

	it('holds the ends outside the take', () => {
		expect(takeAt(take, -10).orbit.azimuth).toBe(0);
		expect(takeAt(take, 999).orbit.azimuth).toBe(1);
		expect(takeAt(take, 999).state).toBe(b);
	});
});

describe('isOrbitView', () => {
	it('is the Free camera of CINEMA only', () => {
		expect(isOrbitView({ mode: 'cinematic', cinematicType: 'orbit' })).toBe(true);
		expect(isOrbitView({ mode: 'cinematic', cinematicType: 'arc' })).toBe(false);
		expect(isOrbitView({ mode: 'drawing', cinematicType: 'orbit' })).toBe(false);
	});
});
