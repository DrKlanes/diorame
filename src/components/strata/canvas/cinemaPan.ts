import type { AppState } from '../../../types/strataTypes';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { depthPositions, depthSpan, depthZ, indexAtPosition, layerIndexOf, type DepthView } from '../../../utils/layerDepth';
import { formatDistortOrigin, formatGateShift } from '../../../utils/formatGate';
import { CINEMATIC_DEPTH_MULTIPLIER } from './cinematicCamera';
import { frameLens, pickCinemaLayer } from './cinemaFraming';
import { unprojectCinematicPoint } from './unprojectPoint';
import type { DrawnFrameOptics } from './renderContext';

/**
 * Dragging the framing of a CINEMA preset: the camera slides parallel to the screen, as on rails in front of the
 * layers, while the preset goes on with its movement.
 *
 * No new data. Every preset moves around the point of interest (cinematicCamera.ts: the camera's x and y are the
 * point's plus the preset's own swing), so a drag moves that point in x and y and leaves its z alone. It is saved with
 * the drawing and reaches the video and the diorama by the road the double tap already uses.
 *
 * The layer under the finger follows it; the others go at their own parallax. Each step is worked out with the frame
 * on screen (its camera, lens and distance), because the preset moves the camera while the finger does.
 *
 * Pure: no React, no DOM. canvas/cinemaGesture.ts turns touches into these steps.
 */

export type ScreenPoint = { x: number; y: number };
export type ViewSize = { w: number; h: number };
export type Framing = { x: number; y: number; z: number };

/**
 * The layer-space z the render centres on while there is no point of interest (renderPipeline.ts, `centerZ`): the
 * middle of the scene's depth. The point a first drag makes stands here, so Arc, Crane, Truck and Zoom, which
 * place the camera from that depth, do not jump when it appears.
 */
export const restFramingZ = (state: DepthView & Pick<AppState, 'totalLayers' | 'layerPositions'>): number => {
	const positions = depthPositions(state);
	return indexAtPosition(positions, (depthSpan(positions, state.totalLayers) - 1) / 2) * -BASE_DEPTH_STEP;
};

/** The framing a drag starts from: the point of interest, or the centre the presets use without one. */
export const framingOf = (state: DepthView & Pick<AppState, 'pointOfInterest' | 'totalLayers' | 'layerPositions'>): Framing =>
	state.pointOfInterest ? { ...state.pointOfInterest } : { x: 0, y: 0, z: restFramingZ(state) };

// Nearer than this a layer is fading out (renderLayerBody.ts): it no longer holds the drag.
const MIN_DEPTH = 250;

type Lens = ReturnType<typeof frameLens>;

/**
 * FL + dz of a plane (a layer-space z), as renderLayerBody.ts projects it: its scale on screen is FL / this. With the
 * camera and the lens of a frame, and the camera `viewZoomOffset` away. The drag and the distance (cinemaDistance.ts)
 * measure with it.
 */
export const planeDepth = (
	state: DepthView & Pick<AppState, 'layerPositions' | 'layerSpacingFactor'>,
	lens: Pick<Lens, 'frameCamera' | 'frameFocalLength'>, layerZ: number, viewZoomOffset: number,
): number => {
	if (state.isAnimationMode && state.isAnimationFlatZ) return lens.frameFocalLength - viewZoomOffset;
	const shapeZ = depthZ(depthPositions(state), layerZ) * state.layerSpacingFactor * CINEMATIC_DEPTH_MULTIPLIER;
	return lens.frameFocalLength + shapeZ - (lens.frameCamera.z + viewZoomOffset);
};

/**
 * FL + dz of the plane a drag holds, in the frame on screen and with the camera `viewZoomOffset` away: the layer that
 * was grabbed, or the plane the preset looks at when nothing was (`grabbedZ` null). A grabbed layer that the camera
 * has reached or left behind hands the drag to that plane, and nothing counts as nearer than MIN_DEPTH: the step
 * stays the size of what is seen.
 */
export const grabDepth = (state: AppState, optics: DrawnFrameOptics | null, grabbedZ: number | null, viewZoomOffset: number): number => {
	const lens = frameLens(state, optics);
	const held = grabbedZ === null ? -Infinity : planeDepth(state, lens, grabbedZ, viewZoomOffset);
	if (held >= MIN_DEPTH) return held;
	return Math.max(planeDepth(state, lens, framingOf(state).z, viewZoomOffset), MIN_DEPTH);
};

/** The layer under a point, as layer-space z, or null. Layers pinned in 3D do not move with the camera: never one of them. */
export const grabbedLayerZ = (state: AppState, optics: DrawnFrameOptics | null, size: ViewSize, point: ScreenPoint): number | null => {
	const { hit } = pickCinemaLayer(
		{ state, optics, pointerX: point.x, pointerY: point.y, cx: size.w / 2, cy: size.h / 2 },
		i => state.locked3DLayers.includes(i),
	);
	return hit ? hit.z : null;
};

/**
 * The world point under a screen point on the plane a drag holds, in the frame on screen with the camera
 * `viewZoomOffset` away: the inverse of the render's projection, with its rotation, its lens distortion, the Formato
 * gate and the arc pivot. Null where the lens folds (unprojectPoint.ts).
 */
const worldAt = (state: AppState, optics: DrawnFrameOptics | null, size: ViewSize, grabbedZ: number | null, point: ScreenPoint, viewZoomOffset: number): ScreenPoint | null => {
	const lens = frameLens(state, optics);
	const depth = grabDepth(state, optics, grabbedZ, viewZoomOffset);
	// Arc turns the picture about the point of interest by a shift that goes with the distance (transformPoint.ts):
	// the frame was drawn with one, and the camera `viewZoomOffset` away has another.
	const pivot = optics && optics.isArcOrOrbit && optics.arcPivotScale !== 0
		? lens.frameFocalLength / (lens.frameFocalLength / optics.arcPivotScale + optics.viewZoomOffset - viewZoomOffset) / optics.arcPivotScale
		: 1;
	return unprojectCinematicPoint({
		screenX: point.x - lens.pivotDX * pivot, screenY: point.y - lens.pivotDY * pivot,
		centerXScreen: size.w / 2, centerYScreen: size.h / 2,
		// The plane is given by its depth, so the camera's own z and the distance are already in it.
		camera: { ...lens.frameCamera, z: 0 },
		focalLength: lens.frameFocalLength,
		viewZoomOffset: 0,
		layerSpacingFactor: 1,
		referenceZ: (depth - lens.frameFocalLength) / CINEMATIC_DEPTH_MULTIPLIER,
		viewZoom: 1,
		viewPan: formatGateShift(state) ?? { x: 0, y: 0 },
		distortionK: lens.distortionK,
		distortOrigin: formatDistortOrigin(state, 1),
	});
};

/**
 * How far the framing has to move for what was under `from` (with the camera `offsetFrom` away) to be under `to`
 * (with it `offsetTo` away), on the plane the drag holds. One distance for a drag; two for a pinch, whose zoom then
 * stays under the fingers. The camera moves by the same amount as the framing, so what it looks at moves the other
 * way: hence from − to.
 */
export const panStep = (
	state: AppState, optics: DrawnFrameOptics | null, size: ViewSize, grabbedZ: number | null,
	from: ScreenPoint, to: ScreenPoint, offsetFrom: number, offsetTo: number,
): ScreenPoint | null => {
	const a = worldAt(state, optics, size, grabbedZ, from, offsetFrom);
	const b = worldAt(state, optics, size, grabbedZ, to, offsetTo);
	if (!a || !b) return null;
	const dx = a.x - b.x, dy = a.y - b.y;
	return Number.isFinite(dx) && Number.isFinite(dy) ? { x: dx, y: dy } : null;
};

export type InkBox = { minX: number; minY: number; maxX: number; maxY: number };

/** Where the ink the camera moves is: the layers on show that are not pinned in 3D. The centre when there is none. */
export const inkBox = (state: Pick<AppState, 'shapes' | 'hiddenLayers' | 'locked3DLayers'>): InkBox => {
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const shape of state.shapes) {
		if (shape.isEraser) continue;
		const layer = layerIndexOf(shape.zIndex);
		if (state.hiddenLayers.includes(layer) || state.locked3DLayers.includes(layer)) continue;
		for (const p of shape.points) {
			if (p.x < minX) minX = p.x;
			if (p.x > maxX) maxX = p.x;
			if (p.y < minY) minY = p.y;
			if (p.y > maxY) maxY = p.y;
		}
	}
	return minX <= maxX && minY <= maxY ? { minX, minY, maxX, maxY } : { minX: 0, minY: 0, maxX: 0, maxY: 0 };
};

/**
 * With pixel art on, the size in the world of one of its pixels on the plane its grid is anchored to: the point of
 * interest's, as quantizePixelArtCamera.ts takes it. 0 without pixel art.
 *
 * That function snaps to the grid how far the point is from the camera, and the camera is one frame behind a point
 * that a drag moves: a step that is not a whole number of pixels is rounded one way in one frame and the other in
 * the next, and the picture shakes by a pixel under the finger (measured: jumps of 8 px with pixels of 7). A drag
 * that moves by whole pixels is rounded to itself.
 */
export const pixelArtStep = (state: AppState, optics: DrawnFrameOptics | null, framingZ: number): number => {
	if (!optics || !state.fxMasterEnabled || !state.postProcessingEnabled.pixelArt) return 0;
	const pixel = Math.max(2, state.postProcessing.pixelArtSize || 4);
	const distance = state.focalLength + depthZ(depthPositions(state), framingZ) - (optics.camera.z + optics.viewZoomOffset);
	return distance > 10 ? pixel * distance / state.focalLength : 0;
};

// How far past the ink the middle of the screen may go, in half screens: at the stop a tenth of the screen still
// shows the drawing's box.
const KEEP_IN_VIEW = 0.8;

/**
 * The stop that keeps the drawing in sight: the framing may leave the ink's box by KEEP_IN_VIEW of half a screen, as
 * that half measures on the plane `depth` away. A framing already past it (the preset came closer since) is never
 * pulled back: it may come in, not go further out.
 */
export const limitFraming = (next: Framing, current: Framing, box: InkBox, size: ViewSize, depth: number, focalLength: number): Framing => {
	const reach = KEEP_IN_VIEW * depth / focalLength;
	const within = (v: number, now: number, lo: number, hi: number) => Math.min(Math.max(v, Math.min(lo, now)), Math.max(hi, now));
	return {
		x: within(next.x, current.x, box.minX - size.w / 2 * reach, box.maxX + size.w / 2 * reach),
		y: within(next.y, current.y, box.minY - size.h / 2 * reach, box.maxY + size.h / 2 * reach),
		z: next.z,
	};
};
