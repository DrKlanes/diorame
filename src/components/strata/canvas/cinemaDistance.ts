import type { AppState } from '../../../types/strataTypes';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { clampDistance } from '../../../utils/cinemaLens';
import { depthPositions, depthSpan, depthZ } from '../../../utils/layerDepth';
import { CINEMATIC_DEPTH_MULTIPLIER } from './cinematicCamera';
import type { DrawnFrameOptics } from './renderContext';

/**
 * Pinch and wheel on a CINEMA preset: they move the camera's distance (viewZoomOffset), the value of the Distance
 * slider, within the slider's own limits. The preset keeps the camera; this only adds to how far it stands.
 *
 * It is proportional, as DRAW's zoom is: the plane the preset looks at (the point of interest, or the middle of the
 * scene) grows and shrinks with the fingers. Órbita and the flat view have gestures of their own and never come here;
 * nor does storytelling, whose camera stands where the distance is not seen (`distanceIsSeen`).
 *
 * Pure: no React, no DOM. hooks/useCinemaPinch.ts and hooks/useCanvasWheelZoom.ts bind it to the canvas.
 */

/**
 * Storytelling frames each layer by itself and takes the distance back out of its camera (cinematicCamera.ts, poseZAt):
 * the value moves and the picture does not. The slider is dimmed there and no gesture moves it.
 */
export const distanceIsSeen = (state: Pick<AppState, 'cinematicType'>): boolean => state.cinematicType !== 'storytelling';

export const takesDistanceGesture = (state: Pick<AppState, 'mode' | 'cinematicType'>): boolean =>
	state.mode === 'cinematic' && state.cinematicType !== 'orbit' && state.cinematicType !== 'flat' && distanceIsSeen(state);

type DepthState = Pick<AppState, 'focalLength' | 'viewZoomOffset' | 'layerSpacingFactor' | 'pointOfInterest' | 'totalLayers' | 'camera' | 'layerPositions' | 'mode' | 'cinematicType' | 'isAnimationMode' | 'isAnimationFlatZ'>;

/**
 * FL + dz of the plane the preset looks at, as renderLayerBody.ts projects it: its scale on screen is FL / this.
 * Camera and focal length are those of the frame on screen when there is one: the preset moves the first every frame
 * and Zoom sweeps the second, and the state knows neither.
 */
export const viewDepth = (state: DepthState, optics: Pick<DrawnFrameOptics, 'camera' | 'focalLength'> | null): number => {
	const focalLength = optics ? optics.focalLength : state.focalLength;
	if (state.isAnimationMode && state.isAnimationFlatZ) return focalLength - state.viewZoomOffset;
	const positions = depthPositions(state);
	const poi = state.pointOfInterest;
	const layerZ = poi ? depthZ(positions, poi.z) : ((depthSpan(positions, state.totalLayers) - 1) / 2) * -BASE_DEPTH_STEP;
	const cameraZ = (optics ? optics.camera.z : state.camera.z) + state.viewZoomOffset;
	return focalLength + layerZ * state.layerSpacingFactor * CINEMATIC_DEPTH_MULTIPLIER - cameraZ;
};

// A camera on top of the plane (or past it) would make any gesture worth nothing: it counts as standing this far.
const MIN_DEPTH = 200;

/** The distance at which the plane `depth` away is seen `scale` times as large, within the slider's limits for the lens of the state. */
export const distanceForScale = (offset: number, depth: number, scale: number, focalLength: number): number => {
	if (!Number.isFinite(scale) || scale <= 0 || scale === 1) return offset;
	const next = offset + Math.max(depth, MIN_DEPTH) * (1 - 1 / scale);
	return Math.round(clampDistance(next, focalLength));
};

/**
 * One wheel event as a scale. A notch of a mouse wheel is 10 %, as in DRAW; a trackpad sends many small steps and
 * each counts for its size, so the same travel gives the same zoom. Its pinch arrives as a wheel with Ctrl and
 * steps ten times smaller. Up, or fingers apart, is closer.
 */
export const wheelScale = (e: { deltaY: number; deltaMode: number; ctrlKey: boolean }): number => {
	const px = e.deltaMode === 0 ? e.deltaY : e.deltaY * (e.deltaMode === 1 ? 100 / 3 : 100);
	const notch = e.ctrlKey ? 10 : 100;
	return Math.exp(-0.1 * Math.max(-1, Math.min(1, px / notch)));
};

// Two fingers that travel together never keep their distance to the pixel: a pinch starts past this change of it.
export const PINCH_SLOP = 10;

type TouchPoint = { clientX: number; clientY: number };

export type DistancePinchIO = {
	getState: () => DepthState;
	getOptics: () => Pick<DrawnFrameOptics, 'camera' | 'focalLength'> | null;
	setDistance: (offset: number) => void;
	/** Two fingers are never half of a double tap. */
	disarmDoubleTap: () => void;
};

/**
 * The pinch, event by event. It reads the DISTANCE between the fingers and nothing else: with their centre still it
 * works, and two fingers travelling together do nothing. It is anchored where it starts (distance of the camera, depth
 * of the plane, fingers apart), so every event gives the value outright: nothing adds up, and lifting a finger leaves
 * the camera where the last event put it.
 */
export const createDistancePinch = (io: DistancePinchIO) => {
	let landed = 0;
	let anchor: { spread: number; offset: number; depth: number } | null = null;
	const spreadOf = (touches: ArrayLike<TouchPoint>) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

	return {
		start(touches: ArrayLike<TouchPoint>) {
			anchor = null;
			landed = touches.length === 2 ? spreadOf(touches) : 0;
			if (touches.length === 2) io.disarmDoubleTap();
		},
		move(touches: ArrayLike<TouchPoint>) {
			if (touches.length !== 2 || landed <= 0) return;
			const spread = spreadOf(touches);
			if (!anchor) {
				// Anchored HERE, not where the fingers landed: the slop is not made up for in one jump.
				if (Math.abs(spread - landed) <= PINCH_SLOP || spread <= 0) return;
				const state = io.getState();
				anchor = { spread, offset: state.viewZoomOffset, depth: viewDepth(state, io.getOptics()) };
				return;
			}
			const { viewZoomOffset, focalLength } = io.getState();
			const next = distanceForScale(anchor.offset, anchor.depth, spread / anchor.spread, focalLength);
			if (next !== viewZoomOffset) io.setDistance(next);
		},
		end(touches: ArrayLike<TouchPoint>) {
			if (touches.length < 2) { landed = 0; anchor = null; }
		},
	};
};
