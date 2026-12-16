import { describe, expect, it } from 'vitest';
import { appReducer } from '../src/state/appReducer';
import { initialState } from '../src/constants/initialState';
import { buildDiorFields } from '../src/utils/diorPayload';
import { ORBIT_DISTANCE, ORBIT_REST, cinemaWindow, headOnFraming, orbitCamera, orbitFraming, sanitizeCinemaStage, sanitizeOrbitView, setCinemaStage } from '../src/utils/orbitView';
import { flatExportState } from '../src/utils/formatGate';
import { layerCentreOf, layerScaleOf, restCameraZ } from '../src/utils/parallaxFrame';
import { computeCinematicTick, CINEMATIC_DEPTH_MULTIPLIER, type OrbitState } from '../src/components/strata/canvas/cinematicCamera';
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

	it('a new project starts at rest: it does not keep the pose of the one before', () => {
		const busy = appReducer(initialState, { type: 'SET_ORBIT_VIEW', payload: pose });
		expect(appReducer(busy, { type: 'CLEAR_CANVAS' }).orbitView).toBeNull();
	});

	// What the viewer draws against what CINEMA draws, each with its own code: the viewer's framing (orbitFraming), its
	// scales (layerScaleOf) and the point it lays each layer out around (layerCentreOf); CINEMA's projector
	// (createProjectInto) fed as renderPipeline.ts and renderLayerBody.ts feed it, with the camera its own tick settles on.
	it('what the viewer opens on is what CINEMA draws in Órbita, layers fixed in 3D included', () => {
		const poi = { x: -2.2, y: -176, z: -1350 }, focal = 4800, zoom = 2000, spacing = 1, totalLayers = 10;
		const shown = { w: 900, h: 700, x: 40, y: -25 };
		for (const view of [ORBIT_REST, { azimuth: 0.6, elevation: -0.3, panX: 140, panY: -60 }]) {
			const centerZ = poi.z * CINEMATIC_DEPTH_MULTIPLIER;
			expect(restCameraZ(totalLayers, poi.z) - ORBIT_DISTANCE).toBe(centerZ);
			// CINEMA's camera: the tick, once the smoothing has arrived.
			const live = { azimuth: view.azimuth, elevation: view.elevation, targetAzimuth: view.azimuth, targetElevation: view.elevation, panOffsetX: view.panX, panOffsetY: view.panY } as OrbitState;
			const cinema = computeCinematicTick(1 / 60, 0, 0, 0, 1, 'orbit', { x: 0, y: 0, z: 0, rotation: 0 }, totalLayers, false, 'low', poi.x, poi.y, centerZ, live).newCamera;
			const { cam, pin, window } = orbitFraming({ view, poi, centerZ, focalLength: focal, viewZoomOffset: zoom }, shown);
			expect(cam.x).toBeCloseTo(cinema.x, 6); expect(cam.y).toBeCloseTo(cinema.y, 6); expect(cam.z).toBeCloseTo(cinema.z, 6);
			const optics = { focalLength: focal, viewZoomOffset: zoom, layerSpacingFactor: spacing, cameraZ: cam.z };
			const arcPivotScale = focal / (focal + centerZ - (cinema.z + zoom));
			for (const [index, locked] of [[0, false], [4, false], [9, false], [0, true], [6, true]] as const) {
				const scale = layerScaleOf({ index, locked }, optics)!.scale;
				const out = { x: 0, y: 0, scale: 0, opacity: 0 };
				createProjectInto(
					{ z: index * -BASE_DEPTH_STEP * spacing * (locked ? 1 : CINEMATIC_DEPTH_MULTIPLIER), isLocked3D: locked, camX: locked ? 0 : cinema.x, camY: locked ? 0 : cinema.y, layerScale: scale, layerOpacity: 1 },
					{ isCinematic: true, camera: cinema, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: 0, centerYScreen: 0, distortCenterX: 1, distortCenterY: 1,
						camRot: 0, cosR: 1, sinR: 0, poiX: poi.x, poiY: poi.y, isArcOrOrbit: true, arcPivotScale, distortionK: 0, cinematicType: 'orbit', shake: { x: 0, y: 0 } },
				)(300, -420, out);
				// CINEMA: from the centre of what it showed. The viewer: from the centre of its window.
				const c = layerCentreOf({ index, locked, scale, opacity: 1 }, cam, pin);
				expect((300 - c.x) * scale - (window.x + window.w / 2)).toBeCloseTo(out.x - shown.x, 6);
				expect((-420 - c.y) * scale - (window.y + window.h / 2)).toBeCloseTo(out.y - shown.y, 6);
			}
			// The shift is real at rest too (Órbita looks from a little above): a fixed layer needs its pin.
			expect(Math.abs(pin.y)).toBeGreaterThan(1);
		}
	});

	// v3.31.41: the other 3D presets. The viewer's framing against CINEMA's projector, with the camera CINEMA's own tick
	// gives: Zoom's (it never leaves the head-on camera) and Arc's at the middle of its swing.
	it('the other 3D presets open on what CINEMA draws from the head-on camera, layers fixed in 3D included', () => {
		const poi = { x: 12, y: -40, z: -600 }, focal = 3840, zoom = -2500, spacing = 1.4, totalLayers = 8;
		const shown = { w: 1100, h: 620, x: -60, y: 35 };
		const centerZ = poi.z * CINEMATIC_DEPTH_MULTIPLIER, rest = { x: poi.x, y: poi.y, z: restCameraZ(totalLayers, poi.z) };
		const still = { azimuth: 0, elevation: 0, targetAzimuth: 0, targetElevation: 0, panOffsetX: 0, panOffsetY: 0 } as OrbitState;
		for (const preset of ['zoom', 'arc'] as const) {
			const cinema = computeCinematicTick(0, 0, 0, 0, 1, preset, { x: 999, y: 999, z: 999, rotation: 0 }, totalLayers, false, 'low', poi.x, poi.y, centerZ, still).newCamera;
			const { cam, pin, window } = headOnFraming(rest, shown);
			expect(cam).toEqual({ x: cinema.x, y: cinema.y, z: cinema.z });
			const optics = { focalLength: focal, viewZoomOffset: zoom, layerSpacingFactor: spacing, cameraZ: cam.z };
			const isArc = preset === 'arc';
			for (const [index, locked] of [[0, false], [3, false], [7, false], [0, true], [5, true]] as const) {
				const scale = layerScaleOf({ index, locked }, optics)!.scale;
				const out = { x: 0, y: 0, scale: 0, opacity: 0 };
				createProjectInto(
					{ z: index * -BASE_DEPTH_STEP * spacing * (locked ? 1 : CINEMATIC_DEPTH_MULTIPLIER), isLocked3D: locked, camX: locked ? 0 : cinema.x, camY: locked ? 0 : cinema.y, layerScale: scale, layerOpacity: 1 },
					{ isCinematic: true, camera: cinema, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: 0, centerYScreen: 0, distortCenterX: 1, distortCenterY: 1,
						camRot: 0, cosR: 1, sinR: 0, poiX: poi.x, poiY: poi.y, isArcOrOrbit: isArc, arcPivotScale: isArc ? focal / (focal + centerZ - (cinema.z + zoom)) : 0, distortionK: 0, cinematicType: preset, shake: { x: 0, y: 0 } },
				)(-210, 330, out);
				const c = layerCentreOf({ index, locked, scale, opacity: 1 }, cam, pin);
				expect((-210 - c.x) * scale - (window.x + window.w / 2)).toBeCloseTo(out.x - shown.x, 6);
				expect((330 - c.y) * scale - (window.y + window.h / 2)).toBeCloseTo(out.y - shown.y, 6);
			}
		}
	});

	// «Plana»: zoom and pan are its camera. What it shows is stamped as a frame of the drawing, the one its exports read.
	it('«Plana» stamps what its camera shows: the rectangle its exports frame', () => {
		setCinemaStage(1366, 1024);
		try {
			const plana = { ...initialState, mode: 'cinematic' as const, cinematicType: 'flat' as const, currentLayerIndex: 0 };
			// No frame: the stage, through zoom 2 and a pan of (100, −50), on layer 0's plane.
			expect(cinemaWindow({ ...plana, drawingZoom: 2, drawingPan: { x: 100, y: -50 } })!.seen).toEqual({ x: (-683 - 100) / 2, y: (-512 + 50) / 2, w: 683, h: 512 });
			// With a Formato gate: exactly the frame flatExportState gives the PNG and the video.
			const gated = { ...plana, currentLayerIndex: 2, format: { id: 'custom', rect: { x: -200, y: -100, w: 400, h: 300 } } as never, flatFrameView: { zoom: 1.5, pan: { x: 20, y: 10 } }, drawingZoom: 3, drawingPan: { x: -40, y: 25 } };
			const seen = cinemaWindow(gated)!.seen!, exported = (flatExportState(gated).format as unknown as { rect: { x: number; y: number; w: number; h: number } }).rect;
			for (const k of ['x', 'y', 'w', 'h'] as const) expect(seen[k]).toBeCloseTo(exported[k], 9);
			// Saved while drawing, or in a 3D preset: nothing of Plana's to stamp.
			expect(cinemaWindow({ ...plana, mode: 'drawing' })!.seen).toBeUndefined();
			expect(cinemaWindow({ ...plana, cinematicType: 'orbit' })!.seen).toBeUndefined();
			// `live`: CINEMA was on screen when it was saved. Not while drawing.
			expect(cinemaWindow({ ...plana, cinematicType: 'forward' })!.live).toBe(true);
			expect(cinemaWindow({ ...plana, cinematicType: 'forward', mode: 'drawing' })!.live).toBeUndefined();
			expect(sanitizeCinemaStage({ w: 600, h: 400, live: true })!.live).toBe(true);
			expect(sanitizeCinemaStage({ w: 600, h: 400, live: 'yes' })!.live).toBeUndefined();
			expect(sanitizeCinemaStage({ w: 600, h: 400, seen: { x: 1, y: 2, w: 30, h: 40 } })!.seen).toEqual({ x: 1, y: 2, w: 30, h: 40 });
			expect(sanitizeCinemaStage({ w: 600, h: 400, seen: { x: 1, y: 2, w: 0, h: 40 } })!.seen).toBeUndefined();
		} finally { setCinemaStage(0, 0); }
	});

	it('the window stamped on a file: the whole stage, or CINEMA\'s Formato frame where its gate sits', () => {
		setCinemaStage(1366, 1024);
		try {
			expect(cinemaWindow(initialState)).toEqual({ w: 1366, h: 1024, x: 0, y: 0 });
			const framed = cinemaWindow({ ...initialState, mode: 'cinematic', format: { id: 'custom', rect: { x: -200, y: -100, w: 400, h: 300 } } as never })!;
			expect(framed.w / framed.h).toBeCloseTo(400 / 300, 6);
			expect(framed.w).toBeLessThan(1366);
			// Saved while drawing: zoomed in on a detail, the window is still the one CINEMA would open on (the frame fitted to the stage).
			const other = { ...initialState, otherFormat: { id: 'custom', rect: { x: -200, y: -100, w: 400, h: 300 } } as never };
			const fitted = cinemaWindow(other)!;
			expect(cinemaWindow({ ...other, drawingZoom: 6, drawingPan: { x: 900, y: -400 } })).toEqual(cinemaWindow({ ...other, drawingZoom: 40, drawingPan: { x: -3000, y: 100 } }));
			expect(cinemaWindow({ ...other, drawingZoom: 6, drawingPan: { x: 900, y: -400 } })!.w).toBeLessThanOrEqual(1366);
			expect(fitted.w / fitted.h).toBeCloseTo(400 / 300, 6);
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
		// No screen is that large or that far: not a window.
		expect(sanitizeCinemaStage({ w: 1e9, h: 1e9 })).toBeNull();
		expect(sanitizeCinemaStage({ w: 600, h: 400, x: 1e9, y: 0 })).toBeNull();
		// Outside a browser there is no stage to stamp.
		expect(buildDiorFields(initialState, 'x').cinemaStage).toBeNull();
	});
});
