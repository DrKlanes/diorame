import { describe, expect, it } from 'vitest';
import { appReducer } from '../src/state/appReducer';
import { initialState } from '../src/constants/initialState';
import { buildDiorFields } from '../src/utils/diorPayload';
import { ORBIT_DISTANCE, ORBIT_REST, cinemaWindow, orbitCamera, orbitPivotShift, sanitizeCinemaStage, sanitizeOrbitView, setCinemaStage } from '../src/utils/orbitView';
import { layerScaleOf, restCameraZ } from '../src/utils/parallaxFrame';
import { createProjectInto } from '../src/components/strata/canvas/transformPoint';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import type { Action } from '../src/types/strataActions';

// The pose of CINEMA's Órbita camera travels with the project (v3.31.36).
describe('the Órbita pose is saved with the project', () => {
	const pose = { azimuth: 0.4, elevation: -0.1, panX: 30, panY: -12 };
	const load = (payload: object, from = initialState) => appReducer(from, { type: 'LOAD_PROJECT', payload: { ...buildDiorFields(initialState, 'x'), ...payload } } as Action);

	it('a gesture\'s pose goes into the state, dirties the project and is written to the file', () => {
		const s = appReducer(initialState, { type: 'SET_ORBIT_VIEW', payload: pose });
		expect(s.orbitView).toEqual(pose);
		expect(s.isDirty).toBe(true);
		expect(buildDiorFields(s, 'x').orbitView).toEqual(pose);
	});

	it('opening a file restores its pose', () => {
		expect(load({ orbitView: pose }).orbitView).toEqual(pose);
	});

	it('a file without a pose, or with a broken one, opens at rest: never with the pose of the project that was open', () => {
		const busy = appReducer(initialState, { type: 'SET_ORBIT_VIEW', payload: pose });
		expect(load({ orbitView: undefined }, busy).orbitView).toBeNull();
		expect(load({ orbitView: { azimuth: 'x', elevation: 0, panX: 0, panY: 0 } }, busy).orbitView).toBeNull();
		expect(load({ orbitView: { azimuth: NaN, elevation: 0, panX: 0, panY: 0 } }, busy).orbitView).toBeNull();
		expect(sanitizeOrbitView(null)).toBeNull();
	});

	it('the pose is not a step of undo', () => {
		const s = appReducer(initialState, { type: 'SET_ORBIT_VIEW', payload: pose });
		expect(s.history).toBe(initialState.history);
	});

	it('the camera of a pose: cinematicCamera.ts\'s sphere around the point of interest, plus the pan', () => {
		const front = orbitCamera({ azimuth: 0, elevation: 0, panX: 0, panY: 0 }, { x: 10, y: -20 }, -500);
		expect(front).toEqual({ x: 10, y: -20, z: -500 + ORBIT_DISTANCE });
		const rest = orbitCamera(ORBIT_REST, null, 0);
		expect(rest.x).toBeCloseTo(0, 9);
		expect(rest.y).toBeCloseTo(ORBIT_DISTANCE * Math.sin(0.2), 9);
		expect(rest.z).toBeCloseTo(ORBIT_DISTANCE * Math.cos(0.2), 9);
		const side = orbitCamera({ azimuth: Math.PI / 2, elevation: 0, panX: 5, panY: 7 }, null, 0);
		expect(side.x).toBeCloseTo(ORBIT_DISTANCE + 5, 9);
		expect(side.y).toBeCloseTo(7, 9);
		expect(side.z).toBeCloseTo(0, 9);
	});

	// The viewer lays a layer out at (world − camera) × scale and moves its window by the pivot's shift (bakeLayers.ts).
	// CINEMA's own projector must put the same point at that place plus the shift, for any pose.
	it('what the viewer opens on is what CINEMA\'s projector draws in Órbita', () => {
		const poi = { x: -2.2, y: -176, z: -1350 }, focal = 4800, zoom = 2000, spacing = 1, totalLayers = 10;
		for (const view of [ORBIT_REST, { azimuth: 0.6, elevation: -0.3, panX: 140, panY: -60 }]) {
			const restZ = restCameraZ(totalLayers, poi.z), centerZ = restZ - ORBIT_DISTANCE;
			const cam = orbitCamera(view, poi, centerZ);
			const pivotScale = focal / (focal + centerZ - (cam.z + zoom));
			const shift = orbitPivotShift(cam, poi, pivotScale);
			for (const index of [0, 4, 9]) {
				const scale = layerScaleOf({ index, locked: false }, { focalLength: focal, viewZoomOffset: zoom, layerSpacingFactor: spacing, cameraZ: cam.z })!.scale;
				const out = { x: 0, y: 0, scale: 0, opacity: 0 };
				createProjectInto(
					{ z: index * -BASE_DEPTH_STEP * spacing * 3, isLocked3D: false, camX: cam.x, camY: cam.y, layerScale: scale, layerOpacity: 1 },
					{ isCinematic: true, camera: cam, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: 0, centerYScreen: 0, distortCenterX: 1, distortCenterY: 1,
						camRot: 0, cosR: 1, sinR: 0, poiX: poi.x, poiY: poi.y, isArcOrOrbit: true, arcPivotScale: pivotScale, distortionK: 0, cinematicType: 'orbit', shake: { x: 0, y: 0 } },
				)(300, -420, out);
				expect(out.x).toBeCloseTo((300 - cam.x) * scale + shift.x, 6);
				expect(out.y).toBeCloseTo((-420 - cam.y) * scale + shift.y, 6);
			}
		}
	});

	it('the window stamped on a file: the whole stage, or CINEMA\'s Formato frame where its gate sits', () => {
		setCinemaStage(1366, 1024);
		try {
			expect(cinemaWindow(initialState)).toEqual({ w: 1366, h: 1024, x: 0, y: 0 });
			const framed = cinemaWindow({ ...initialState, mode: 'cinematic', format: { id: 'custom', rect: { x: -200, y: -100, w: 400, h: 300 } } as never })!;
			expect(framed.w / framed.h).toBeCloseTo(400 / 300, 6);
			expect(framed.w).toBeLessThan(1366);
			// While drawing, CINEMA's frame is the other one: DRAW's does not count.
			expect(cinemaWindow({ ...initialState, format: { id: 'custom', rect: { x: -200, y: -100, w: 400, h: 300 } } as never })).toEqual({ w: 1366, h: 1024, x: 0, y: 0 });
		} finally { setCinemaStage(0, 0); }
		expect(cinemaWindow(initialState)).toBeNull();
	});

	it('the stage of a file: a size, or nothing', () => {
		expect(sanitizeCinemaStage({ w: 1366, h: 1024 })).toEqual({ w: 1366, h: 1024, x: 0, y: 0 });
		expect(sanitizeCinemaStage({ w: 600, h: 400, x: 30, y: -12 })).toEqual({ w: 600, h: 400, x: 30, y: -12 });
		expect(sanitizeCinemaStage({ w: 0, h: 1024 })).toBeNull();
		expect(sanitizeCinemaStage({ w: '1366', h: 1024 })).toBeNull();
		expect(sanitizeCinemaStage(undefined)).toBeNull();
		// Outside a browser there is no stage to stamp.
		expect(buildDiorFields(initialState, 'x').cinemaStage).toBeNull();
	});
});
