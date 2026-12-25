// CINEMA between two frames: the clocks and the camera of the next one, and whether that one would be any different.
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import type { AppState } from '../../../types/strataTypes';
import { depthPositions, depthSpan, depthZ } from '../../../utils/layerDepth';
import { CINEMATIC_DEPTH_MULTIPLIER, computeCinematicTick } from './cinematicCamera';
import { isPoiMarkerVisible } from './drawPoiMarker';
import type { RenderContext } from './renderContext';

/** What the cameras look at and turn about: the point of interest or, without one, the middle of the layers' depth. */
export function cameraPivot(state: AppState): { poiX: number; poiY: number; centerZ: number } {
	// «Espacio»: null while no layer is moved, in DRAW and in a flat animation.
	const positions = state.mode === 'cinematic' ? depthPositions(state) : null;
	const poi = state.pointOfInterest;
	return {
		poiX: poi ? poi.x : 0,
		poiY: poi ? poi.y : 0,
		centerZ: poi ? depthZ(positions, poi.z) * CINEMATIC_DEPTH_MULTIPLIER : ((depthSpan(positions, state.totalLayers) - 1) / 2) * -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER,
	};
}

/** Moves the clocks and, in CINEMA, leaves the camera ready for the NEXT frame. `w`, `h`: the size of the view in CSS px. */
export function advanceCinema(rc: RenderContext, w: number, h: number): void {
	const state = rc.state;
	const now = Date.now();
	const dt = Math.min((now - rc.lastTimeRef.current) / 1000, 0.1);
	rc.lastTimeRef.current = now;
	if (state.mode !== 'cinematic') return;

	const { poiX, poiY, centerZ } = cameraPivot(state);
	const tick = computeCinematicTick(
		dt, now,
		rc.accumulatedTimeRef.current, rc.accumulatedHandheldTimeRef.current,
		state.cinematicSpeed ?? 1.0,
		state.cinematicType,
		state.camera,
		// «Espacio»: the cameras travel the depth the layers take up, not their count (the same while none is moved).
		depthSpan(depthPositions(state), state.totalLayers),
		state.isHandheldEnabled,
		state.handheldIntensity,
		poiX, poiY, centerZ,
		rc.orbitRef.current,
		rc.waypoints,
		state.focalLength,
		state.viewZoomOffset,
		state.layerSpacingFactor,
		Math.min(w, h),
	);
	rc.accumulatedTimeRef.current = tick.accumulatedTime;
	rc.accumulatedHandheldTimeRef.current = tick.accumulatedHandheldTime;
	rc.wiggleFrameRef.current = tick.wiggleFrame;
	rc.cameraRef.current = tick.newCamera;
	rc.storyFocusRef.current = tick.focusLayerIndex;
	rc.lastShakeRef.current = tick.newShake;
}

/**
 * What a CINEMA frame takes from the clocks. While the state and these numbers stay the same, the next frame is the picture
 * already on the canvas (idleGuard.ts). Null when something in it moves by itself: an effect with a clock of its own, the
 * marker of the point of interest fading out.
 */
export function cinemaMoment(rc: RenderContext): number[] | null {
	const { state } = rc, on = state.postProcessingEnabled;
	const movesByItself = on.grain || on.grunge || on.wiggle || on.particles || on.livingInk || on.superRiso || (on.dof && state.postProcessing.focusSweep === 1);
	if (state.fxMasterEnabled && movesByItself) return null;
	if (rc.poiMarkerSetAtRef.current > 0 && isPoiMarkerVisible(rc.poiMarkerSetAtRef.current, performance.now())) return null;
	const camera = rc.cameraRef.current, shake = rc.lastShakeRef.current;
	// Plana and Libre never look at the time. The others do, and not only for the camera: Arco sways the view, Zoom moves the lens.
	const time = state.cinematicType === 'flat' || state.cinematicType === 'orbit' ? 0 : rc.accumulatedTimeRef.current;
	return [time, camera.x, camera.y, camera.z, camera.rotation, shake.x, shake.y, shake.z, rc.storyFocusRef.current ?? -1];
}
