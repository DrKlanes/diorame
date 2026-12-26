// The speed of CINEMA's cameras, 0.1 to 3 (utils/cameraSpeed.ts): its slider, the cameras when it changes on the move, and
// the drawing that keeps it.
import { describe, expect, it } from 'vitest';
import { appReducer, initialState } from '../src/components/strata/StrataContext';
import { cameraPivot } from '../src/components/strata/canvas/cinemaTick';
import { computeCinematicTick } from '../src/components/strata/canvas/cinematicCamera';
import { stateOf } from '../src/components/strata/canvas/diorRender';
import type { AppState, Waypoint } from '../src/types/strataTypes';
import { CAMERA_SPEED_MAX, CAMERA_SPEEDS, nudgeSpeed, sliderToSpeed, SPEED_SLIDER_STEPS, speedToSlider } from '../src/utils/cameraSpeed';
import { buildDiorFields } from '../src/utils/diorPayload';

const POSITIONS = Array.from({ length: SPEED_SLIDER_STEPS + 1 }, (_, i) => i);

describe('the slider', () => {
	it('goes from 0.1 to 3 through the ten speeds of always', () => {
		expect(CAMERA_SPEEDS.slice(0, 10)).toEqual([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
		expect([sliderToSpeed(0), sliderToSpeed(SPEED_SLIDER_STEPS)]).toEqual([0.1, CAMERA_SPEED_MAX]);
		for (const v of CAMERA_SPEEDS) expect(sliderToSpeed(speedToSlider(v))).toBe(v);
		const along = POSITIONS.map(sliderToSpeed);
		expect(along).toEqual([...along].sort((a, b) => a - b));
		expect(new Set(along)).toEqual(new Set(CAMERA_SPEEDS));
	});

	it('a quarter of it, in the middle, is 1', () => {
		expect(speedToSlider(1)).toBe(SPEED_SLIDER_STEPS / 2);
		const ones = POSITIONS.filter(p => sliderToSpeed(p) === 1);
		expect(ones.length).toBeGreaterThanOrEqual(SPEED_SLIDER_STEPS / 4);
		expect((ones[0] + ones[ones.length - 1]) / 2).toBe(SPEED_SLIDER_STEPS / 2);
	});

	it.each([1, 8])('a key of %i positions goes through it all, both ways, and never stays put', step => {
		for (const way of [1, -1]) {
			let v = way > 0 ? 0.1 : CAMERA_SPEED_MAX;
			const seen = [v];
			while (v !== (way > 0 ? CAMERA_SPEED_MAX : 0.1)) {
				const next = nudgeSpeed(v, Math.min(SPEED_SLIDER_STEPS, Math.max(0, speedToSlider(v) + way * step)));
				expect((next - v) * way).toBeGreaterThan(0);
				seen.push(v = next);
			}
			if (step === 1) expect(seen).toHaveLength(CAMERA_SPEEDS.length);
			expect(seen).toContain(1);
		}
	});

	it('has a place for any speed a file may bring', () => {
		for (const v of [-100, 0, 0.05, 1.1, 2.5, 7, 100]) expect(POSITIONS).toContain(speedToSlider(v));
		expect(nudgeSpeed(1.1, speedToSlider(1.1) - 1)).toBe(1);
		expect(nudgeSpeed(1.1, speedToSlider(1.1) + 1)).toBe(1.2);
	});
});

const PRESETS = ['forward', 'spiral', 'yoyo', 'pulse', 'twist', 'arc', 'crane', 'truck', 'zoom', 'storytelling'] as const;
const stops: Waypoint[] = [0, 1, 2, 3].map(i => ({ x: 300 * Math.sin(i * 2.3), y: 200 * Math.cos(i * 1.7), z: -450 * i, layerIndex: i, radius: 90 + 70 * i }));

describe('the cameras', () => {
	const run = (type: string, speeds: readonly number[]) => {
		const state: AppState = { ...initialState, mode: 'cinematic', totalLayers: 4 }, { poiX, poiY, centerZ } = cameraPivot(state);
		let time = 0;
		return speeds.map(speed => {
			const r = computeCinematicTick(1 / 60, 0, time, 0, speed, type, state.camera, 4, false, 'low', poiX, poiY, centerZ,
				{ azimuth: 0, elevation: 0, targetAzimuth: 0, targetElevation: 0, panOffsetX: 0, panOffsetY: 0 }, stops, 3840, 0, 1, 900);
			time = r.accumulatedTime;
			return r.newCamera;
		});
	};
	const steps = (type: string, speeds: readonly number[]) => run(type, speeds).map((c, i, all) => (i === 0 ? 0 : Math.hypot(c.x - all[i - 1].x, c.y - all[i - 1].y, c.z - all[i - 1].z, (c.rotation - all[i - 1].rotation) * 1000)));

	it.each(PRESETS)('%s: moving the slider above 1 while it plays makes no step longer than the ones it takes at 3', type => {
		const longest = Math.max(...steps(type, Array(6000).fill(3)));
		// From 1 to 3 at once, and back, at many different moments.
		const jumpy = Array.from({ length: 6000 }, (_, i) => (Math.floor(i / 37) % 2 ? 3 : 1));
		expect(Math.max(...steps(type, jumpy))).toBeLessThanOrEqual(longest * 1.001);
	});
});

it.each([0.1, 1, 1.2, 2.4, 3])('a drawing at speed %f is saved, opened, recovered and shown in the viewer as it is', speed => {
	const shape = { id: 'a', type: 'path', zIndex: 0, points: [{ x: 0, y: 0 }, { x: 50, y: 20 }], color: '#ff0000', strokeWidth: 4 };
	const at = appReducer({ ...initialState, shapes: [shape as never] }, { type: 'SET_CINEMATIC_SPEED', payload: speed });
	expect(at.isDirty).toBe(speed !== 1);
	// The file and the backup copy are made of the same fields.
	const saved = JSON.parse(JSON.stringify(buildDiorFields(at, 'veloz')));
	expect(appReducer(initialState, { type: 'LOAD_PROJECT', payload: saved }).cinematicSpeed).toBe(speed);
	expect(stateOf(saved).cinematicSpeed).toBe(speed);
});
