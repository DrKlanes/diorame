// Phase 4: what helps to work and is not part of the picture (gizmo, POI marker, symmetry axis, guide, frame). Never in an export.
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { NEAR_CLIP } from '../../../constants/renderConstants';
import { frameInView } from '../../../utils/formatFrame';
import { isFlatView } from '../../../utils/flatView';
import { formatGateApplies } from '../../../utils/formatGate';
import { CINEMATIC_DEPTH_MULTIPLIER } from './cinematicCamera';
import { depthPositions, depthZ } from '../../../utils/layerDepth';
import { drawCompositionGuide } from './drawCompositionGuide';
import { drawFormatFrame } from './drawFormatFrame';
import { drawGizmo } from './drawGizmo';
import { drawPoiMarker } from './drawPoiMarker';
import { drawSymmetryAxis } from './drawSymmetryAxis';
import type { PerFrameComputed, RenderContext } from './renderContext';
import { createTransformPoint } from './transformPoint';

/** Only on the live canvas, so `renderScale` is 1 here and the view of `pfc` is in screen pixels. */
export function drawOverlays(ctx: CanvasRenderingContext2D, rc: RenderContext, pfc: PerFrameComputed): void {
	const state = rc.state;
	const { w, h, currentCamera, isCinematic, effectiveCameraZ, FL } = pfc;
	const isFlat = isFlatView(state);
	const poi = state.pointOfInterest;

	// --- Gizmo Drawing ---
	// While an export runs (isExporting: REQUEST_EXPORT → FINISH_EXPORT) the MP4 recorder
	// captures THIS live canvas, so the gizmo must not be painted into it. Passing
	// isLayerSelected=false is drawGizmo's own "compute, don't draw" path: the handles are
	// still returned (hit-testing stays coherent) and the flip buttons are hidden.
	rc.transformHandlesRef.current = drawGizmo(
		ctx, w, h,
		state.mode,
		state.tool,
		rc.transformState,
		state.currentLayerIndex,
		state.drawingZoom,
		state.drawingPan,
		currentCamera.z,
		rc.flipButtonsEl,
		BASE_DEPTH_STEP,
		state.isLayerSelected && !state.isExporting,
	);

	// --- POI framing marker (CINEMA) ---
	// Projected fresh every frame through the SAME forward projection the artwork
	// uses, so it sits on the POI's own plane and drifts exactly as the camera
	// breathes around it. That drift is the point: it is what lets a human tell a
	// mis-computed point from a correct one the camera is orbiting.
	if (isCinematic && !isFlat && poi && rc.poiMarkerSetAtRef.current > 0) {
		const poiShapeZ = depthZ(depthPositions(state), poi.z) * state.layerSpacingFactor * CINEMATIC_DEPTH_MULTIPLIER;
		const poiDz = poiShapeZ - effectiveCameraZ;
		if (FL + poiDz > NEAR_CLIP) {
			const poiProject = createTransformPoint(
				{ z: poiShapeZ, isLocked3D: false, camX: currentCamera.x, camY: currentCamera.y,
				  layerScale: FL / (FL + poiDz), layerOpacity: 1 },
				{ isCinematic, camera: currentCamera, viewZoom: pfc.viewZoom, viewPan: pfc.viewPan,
				  centerXScreen: pfc.centerXScreen, centerYScreen: pfc.centerYScreen, distortCenterX: pfc.logicalCenterX, distortCenterY: pfc.logicalCenterY,
				  camRot: pfc.camRot, cosR: pfc.cosR, sinR: pfc.sinR, poiX: pfc.poiX, poiY: pfc.poiY,
				  isArcOrOrbit: pfc.isArcOrOrbit, arcPivotScale: pfc.arcPivotScale, distortionK: pfc.distortionK, distortOrigin: pfc.distortOrigin,
				  cinematicType: state.cinematicType, shake: rc.lastShakeRef.current },
			);
			const p = poiProject(poi.x, poi.y);
			drawPoiMarker(ctx, p.x, p.y, rc.poiMarkerSetAtRef.current, performance.now());
		}
	}

	// --- Symmetry Axis Guide ---
	// Off while exporting, same reason as the gizmo above.
	if (state.mode === 'drawing' && state.isSymmetryEnabled && !state.isExporting) {
		drawSymmetryAxis(ctx, w, h, state.symmetryAxis, state.drawingZoom || 1, state.drawingPan || { x: 0, y: 0 });
	}

	// --- Composition Guide (DRAW only) ---
	// LAST, so it blends over the gizmo like the DOM overlay it replaced. Hidden while
	// an export is running (isExporting spans REQUEST_EXPORT → FINISH_EXPORT, and the
	// MP4 recorder captures THIS live canvas). HQ PNG / GIF / PNG-sequence never get
	// here: they set skipCinematicOverlays.
	if (state.mode === 'drawing' && state.gridEnabled && !state.isUIHidden && !state.isExporting) {
		drawCompositionGuide(ctx, w, h, state.drawingZoom || 1, state.drawingPan?.x || 0, state.drawingPan?.y || 0);
	}

	// --- Format frame (DRAW and the flat view) --- same gates as the guide: never in an export or the MP4 recording.
	// Plana with its own camera has none: the canvas is the frame (formatGate.ts).
	if ((state.mode === 'drawing' || isFlat) && state.format && !state.isUIHidden && !state.isExporting && !formatGateApplies(state)) {
		drawFormatFrame(ctx, w, h, state.drawingZoom || 1, state.drawingPan || { x: 0, y: 0 },
			frameInView(state.format, currentCamera.z, state.isAnimationMode), state.isDarkMode);
	}
}
