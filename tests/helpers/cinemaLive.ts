// A CINEMA preset running, frame by frame, without a canvas: the camera the real tick gives (computeCinematicTick, with
// the arguments renderFrame's last phase passes), the optics renderFrame stamps for the frame on screen, and the
// render's own forward projection of a point of a layer. For the tests of the drag and the pinch.
import { initialState } from '../../src/components/strata/StrataContext';
import { BASE_DEPTH_STEP } from '../../src/constants/layers';
import { CINEMA_VIEW_DEFAULTS } from '../../src/constants/cinemaView';
import { CINEMATIC_DEPTH_MULTIPLIER, computeCinematicTick } from '../../src/components/strata/canvas/cinematicCamera';
import { frameFocalLength } from '../../src/components/strata/canvas/frameFocus';
import { createTransformPoint } from '../../src/components/strata/canvas/transformPoint';
import type { DrawnFrameOptics } from '../../src/components/strata/canvas/renderContext';
import { depthPositions, depthSpan, depthZ } from '../../src/utils/layerDepth';
import type { AppState, CinematicType } from '../../src/types/strataTypes';

export const SIZE = { w: 1200, h: 800 };
export const PRESETS: readonly CinematicType[] = ['forward', 'spiral', 'yoyo', 'pulse', 'twist', 'arc', 'crane', 'truck', 'zoom'];

export const cinema = (patch: Partial<AppState> = {}): AppState => ({
	...initialState, mode: 'cinematic', cinematicType: 'arc', totalLayers: 5,
	focalLength: CINEMA_VIEW_DEFAULTS.focalLength, viewZoomOffset: CINEMA_VIEW_DEFAULTS.viewZoomOffset, ...patch,
});

export type Live = {
	state: AppState;
	time: number;
	handheldTime: number;
	now: number;
	camera: { x: number; y: number; z: number; rotation: number };
	shake: { x: number; y: number; z: number; r?: number };
};

/** As ControlsV2 leaves the camera on entering CINEMA, one tick in. */
export const startLive = (state: AppState, time = 0): Live =>
	advance({ state, time, handheldTime: 0, now: 1_000_000, camera: { x: 0, y: 0, z: 500, rotation: 0 }, shake: { x: 0, y: 0, z: 0 } });

const centreOf = (state: AppState) => {
	const positions = depthPositions(state);
	const poi = state.pointOfInterest;
	return {
		poiX: poi ? poi.x : 0,
		poiY: poi ? poi.y : 0,
		centerZ: poi ? depthZ(positions, poi.z) * CINEMATIC_DEPTH_MULTIPLIER : ((depthSpan(positions, state.totalLayers) - 1) / 2) * -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER,
	};
};

/** One frame on: the camera the next frame is drawn with. */
export const advance = (live: Live, dt = 1 / 60): Live => {
	const { state } = live;
	const { poiX, poiY, centerZ } = centreOf(state);
	const now = live.now + dt * 1000;
	const tick = computeCinematicTick(
		dt, now, live.time, live.handheldTime, state.cinematicSpeed ?? 1, state.cinematicType, live.camera,
		depthSpan(depthPositions(state), state.totalLayers), state.isHandheldEnabled, state.handheldIntensity,
		poiX, poiY, centerZ, { azimuth: 0, elevation: 0, targetAzimuth: 0, targetElevation: 0, panOffsetX: 0, panOffsetY: 0 },
		[], state.focalLength, state.viewZoomOffset, state.layerSpacingFactor, Math.min(SIZE.w, SIZE.h),
	);
	return { state, time: tick.accumulatedTime, handheldTime: tick.accumulatedHandheldTime, now, camera: tick.newCamera, shake: tick.newShake };
};

const distortionKOf = (state: AppState, focalLength: number): number => {
	const amount = state.fxMasterEnabled && state.postProcessingEnabled.distortion ? state.postProcessing.distortion : 0;
	return Math.abs(amount) > 0.01 ? (amount * -0.8) * (500 / focalLength) : 0;
};

/** What renderFrame stamps in drawnFrameRef for this frame. */
export const opticsOf = (live: Live): DrawnFrameOptics => {
	const { state, camera } = live;
	const focalLength = frameFocalLength(state, live.time);
	const { poiX, poiY, centerZ } = centreOf(state);
	const isArcOrOrbit = state.cinematicType === 'arc' || state.cinematicType === 'orbit';
	return {
		camera: { ...camera },
		viewZoomOffset: state.viewZoomOffset,
		focalLength,
		isArcOrOrbit,
		arcPivotScale: isArcOrOrbit ? focalLength / (focalLength + centerZ - (camera.z + state.viewZoomOffset)) : 0,
		pivotPoiX: poiX,
		pivotPoiY: poiY,
		cinematicType: state.cinematicType,
		shake: { ...live.shake },
	};
};

/** FL + dz of a layer-space z in this frame, as renderLayerBody.ts works it out. */
export const depthOfLayer = (live: Live, layerZ: number): number => {
	const { state } = live;
	const shapeZ = depthZ(depthPositions(state), layerZ) * state.layerSpacingFactor * CINEMATIC_DEPTH_MULTIPLIER;
	return frameFocalLength(state, live.time) + shapeZ - (live.camera.z + state.viewZoomOffset);
};

/**
 * Where the render paints a world point of the plane at `layerZ` (layer space). `shift`: the same frame with its
 * framing that much further on (the camera and the point it turns around move together).
 */
export const project = (live: Live, layerZ: number, point: { x: number; y: number }, shift = { x: 0, y: 0 }): { x: number; y: number } => {
	const { state } = live;
	const optics = opticsOf(live);
	const camera = { ...live.camera, x: live.camera.x + shift.x, y: live.camera.y + shift.y };
	const depth = depthOfLayer(live, layerZ);
	const rotation = camera.rotation || 0;
	return createTransformPoint(
		{ z: 0, isLocked3D: false, camX: camera.x, camY: camera.y, layerScale: optics.focalLength / depth, layerOpacity: 1 },
		{
			isCinematic: true, camera, viewZoom: 1, viewPan: { x: 0, y: 0 },
			centerXScreen: SIZE.w / 2, centerYScreen: SIZE.h / 2, distortCenterX: SIZE.w / 2, distortCenterY: SIZE.h / 2,
			camRot: rotation, cosR: rotation !== 0 ? Math.cos(rotation) : 1, sinR: rotation !== 0 ? Math.sin(rotation) : 0,
			poiX: optics.pivotPoiX + shift.x, poiY: optics.pivotPoiY + shift.y, isArcOrOrbit: optics.isArcOrOrbit, arcPivotScale: optics.arcPivotScale,
			distortionK: distortionKOf(state, optics.focalLength), cinematicType: state.cinematicType, shake: live.shake,
		},
	)(point.x, point.y);
};
