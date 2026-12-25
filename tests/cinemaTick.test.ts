import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { advanceCinema, cinemaMoment } from '../src/components/strata/canvas/cinemaTick';
import type { RenderContext } from '../src/components/strata/canvas/renderContext';
import type { AppState, CinematicType } from '../src/types/strataTypes';
import { cinema, PRESETS, SIZE } from './helpers/cinemaLive';

// When the live CINEMA view may leave the canvas as it is: only if the next frame would be the same picture.
const live = (state: AppState): RenderContext => ({
	state, waypoints: [], w: SIZE.w, h: SIZE.h,
	cameraRef: { current: { x: 0, y: 0, z: 500, rotation: 0 } }, lastShakeRef: { current: { x: 0, y: 0, z: 0 } }, storyFocusRef: { current: null },
	accumulatedTimeRef: { current: 0 }, accumulatedHandheldTimeRef: { current: 0 }, lastTimeRef: { current: Date.now() }, wiggleFrameRef: { current: 0 },
	orbitRef: { current: { azimuth: 0, elevation: 0, targetAzimuth: 0, targetElevation: 0, panOffsetX: 0, panOffsetY: 0 } }, poiMarkerSetAtRef: { current: 0 },
} as unknown as RenderContext);
const frames = (rc: RenderContext, n: number) => { for (let i = 0; i < n; i++) { vi.advanceTimersByTime(16); advanceCinema(rc, SIZE.w, SIZE.h); } };
/** Is the picture the same a while later? */
const isStill = (rc: RenderContext): boolean => {
	frames(rc, 2);
	const before = cinemaMoment(rc);
	frames(rc, 30);
	return before !== null && JSON.stringify(before) === JSON.stringify(cinemaMoment(rc));
};
const withFx = (...on: (keyof AppState['postProcessingEnabled'])[]): Partial<AppState> => {
	const { postProcessingEnabled } = cinema();
	return { postProcessingEnabled: { ...postProcessingEnabled, ...Object.fromEntries(on.map(k => [k, true])) } };
};

beforeEach(() => { vi.useFakeTimers({ now: 1_000_000 }); });
afterEach(() => { vi.useRealTimers(); });

describe('a CINEMA view that stands still', () => {
	it.each(['flat', 'orbit'] as CinematicType[])('%s, with nobody moving it', type => { expect(isStill(live(cinema({ cinematicType: type })))).toBe(true); });
	it.each([...PRESETS, 'storytelling'] as CinematicType[])('%s moves', type => { expect(isStill(live(cinema({ cinematicType: type })))).toBe(false); });
	it('stops at speed 0', () => { expect(isStill(live(cinema({ cinematicType: 'arc', cinematicSpeed: 0 })))).toBe(true); });
	it('Libre moves until it reaches where it was sent, and then rests', () => {
		const rc = live(cinema({ cinematicType: 'orbit' }));
		rc.orbitRef.current.targetAzimuth = 0.6;
		expect(isStill(rc)).toBe(false);
		frames(rc, 600);
		expect(isStill(rc)).toBe(true);
	});
	it('the handheld camera never rests', () => { expect(isStill(live(cinema({ cinematicType: 'orbit', isHandheldEnabled: true })))).toBe(false); });

	it.each(['grain', 'grunge', 'wiggle', 'particles', 'livingInk', 'superRiso'] as const)('%s moves by itself', fx => {
		expect(isStill(live(cinema({ cinematicType: 'flat', ...withFx(fx) })))).toBe(false);
		expect(isStill(live(cinema({ cinematicType: 'flat', ...withFx(fx), fxMasterEnabled: false })))).toBe(true);
	});
	it.each(['vignette', 'distortion', 'dof', 'chromaticAberration', 'fog', 'glow', 'riso', 'pixelArt'] as const)('%s does not', fx => {
		expect(isStill(live(cinema({ cinematicType: 'flat', ...withFx(fx) })))).toBe(true);
	});
	it('the sweep of the focus moves', () => {
		const state = cinema({ cinematicType: 'flat', ...withFx('dof') });
		expect(isStill(live({ ...state, postProcessing: { ...state.postProcessing, focusSweep: 1 } }))).toBe(false);
	});
	it('the marker of the point of interest is painted until it has faded out', () => {
		const rc = live(cinema({ cinematicType: 'orbit' }));
		vi.advanceTimersByTime(100);
		rc.poiMarkerSetAtRef.current = performance.now();
		expect(cinemaMoment(rc)).toBeNull();
		vi.advanceTimersByTime(10_000);
		expect(cinemaMoment(rc)).not.toBeNull();
	});
});
