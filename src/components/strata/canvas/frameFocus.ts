// Optics of a frame: the focal length it is drawn with and the plane in focus.
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { NEAR_CLIP } from '../../../constants/renderConstants';
import type { AppState } from '../../../types/strataTypes';
import { CINEMATIC_DEPTH_MULTIPLIER } from './cinematicCamera';
import { dofSweepAt, dofSweepHold, dofSweepLivePhase } from './dofSweep';
import type { RenderContext } from './renderContext';
import { depthPositions, positionOf } from '../../../utils/layerDepth';

/** The `zoom` preset sweeps the focal length; every other view uses the one in the state. */
export function frameFocalLength(state: AppState, accumulatedTime: number): number {
	if (state.mode !== 'cinematic' || state.cinematicType !== 'zoom') return state.focalLength;
	// Exponential, so the zoom reads as a constant speed
	// Range: ~78mm (1250) to ~2500mm (40000)
	const minFL = 1250;
	const maxFL = 40000;
	const ratio = maxFL / minFL;
	const sineNorm = (Math.sin(accumulatedTime * 0.4) + 1) / 2;
	return minFL * Math.pow(ratio, sineNorm);
}

/**
 * The layers DoF «Barrido» goes through, or null when it is off. Pinned layers stay out — they are not in the depth stack (their
 * plane does not move with the camera), so a pull to one crossed the other layers' depths and read as a bounce. Not in the
 * stop-motion animation, where the layers are frames.
 */
export function sweepLayersOf(state: AppState, scene: Pick<RenderContext, 'sortedZs' | 'shapesByZ'>): number[] | null {
	if (state.mode !== 'cinematic' || state.postProcessing.focusSweep !== 1 || !state.postProcessingEnabled.dof || state.isAnimationMode) return null;
	return scene.sortedZs
		.filter(z => (scene.shapesByZ.get(z)?.length ?? 0) > 0)
		.map(z => Math.round(Math.abs(z / BASE_DEPTH_STEP)))
		.filter(i => i < state.totalLayers && !state.hiddenLayers.includes(i) && !state.locked3DLayers.includes(i))
		.sort((a, b) => a - b);
}

/** The plane in focus, and the step of the DoF sweep when that is what decides it. */
export function resolveFocus(
	rc: RenderContext,
	view: { isCinematic: boolean; isFlat: boolean; FL: number; cameraZ: number; effectiveCameraZ: number },
): { fxFocusDist: number; sweep: ReturnType<typeof dofSweepAt> } {
	const state = rc.state;
	const { isCinematic, isFlat, FL, cameraZ, effectiveCameraZ } = view;
	let fxFocusDist = isCinematic ? state.postProcessing.focusDist : 800;

	// Distance from the camera to a layer's plane (a pinned 3D layer keeps its own distance). «Espacio»: the plane of
	// its depth position, also for the fractional index of a focus pull.
	const positions = isCinematic ? depthPositions(state) : null;
	const layerFocusDist = (idx: number): number => {
		const baseZ = positionOf(positions, idx) * -BASE_DEPTH_STEP * state.layerSpacingFactor;
		const isLocked3D = state.locked3DLayers.includes(idx);
		const shapeZ = (!isCinematic || isLocked3D) ? baseZ : baseZ * CINEMATIC_DEPTH_MULTIPLIER;
		return shapeZ - (isLocked3D ? 0 : effectiveCameraZ);
	};
	// DoF «Barrido» (canvas/dofSweep.ts) wins over the free plane, the lock and Storytelling's rack focus. Nothing is written to
	// the state; null → the code below.
	const sweepLayers = sweepLayersOf(state, rc);
	const sweepHold = dofSweepHold(state.postProcessing.focusSweepHold);
	const sweep = sweepLayers ? dofSweepAt(rc.exportFrame
		? rc.accumulatedHandheldTimeRef.current / sweepHold
		: dofSweepLivePhase(rc.accumulatedHandheldTimeRef.current, sweepHold), sweepLayers) : null;

	if (sweep) {
		// Never behind the lens: a layer the camera has flown past (Yoyo, Adelante…) is not drawn (renderLayerBody's
		// NEAR_CLIP), so the plane stops at the near clip until the sweep comes back in front. A clamp, so it stays continuous.
		fxFocusDist = Math.max(NEAR_CLIP - FL, layerFocusDist(sweep.from) + (layerFocusDist(sweep.to) - layerFocusDist(sweep.from)) * sweep.k);
	} else if (isCinematic && state.postProcessing.focusTargetLayer !== undefined && state.postProcessing.focusTargetLayer !== -1) {
		// Storytelling rack-focus override: when the tour is active AND DoF is on, the lock
		// follows the tour's current (fractional) layer instead of the manual choice. Pure
		// render-time decision — state.focusTargetLayer is NEVER mutated, so the manual lock
		// restores itself on exit. storyFocusRef is null for every other preset and
		// without waypoints: then the manual lock decides.
		const storyFocus = (state.cinematicType === 'storytelling' && state.postProcessingEnabled.dof)
			? rc.storyFocusRef.current
			: null;
		const targetIdx = storyFocus !== null ? storyFocus : state.postProcessing.focusTargetLayer;
		if (targetIdx >= 0 && targetIdx < state.totalLayers) {
			fxFocusDist = layerFocusDist(targetIdx);
		}
	}

	// Flat CINEMA animation (isAnimationFlatZ): every layer shares the same dz =
	// currentCamera.z - effectiveCameraZ (shapeZ=0, camZ=effectiveCameraZ-currentCamera.z).
	// There is no depth separation to blur around, so DoF must be neutral (dofBlur = 0).
	// Setting fxFocusDist = dz_flat ensures Math.abs(layerAvgZ - fxFocusDist) = 0 for all layers.
	// The flat view's animation always takes this path: each frame is a layer at another depth, so per-layer
	// fog and DoF would flicker on playback; renderLayerBody gives its layers the same uniform dz.
	if (isCinematic && state.isAnimationMode && (state.isAnimationFlatZ || isFlat)) {
		fxFocusDist = cameraZ - effectiveCameraZ;
	}

	return { fxFocusDist, sweep };
}
