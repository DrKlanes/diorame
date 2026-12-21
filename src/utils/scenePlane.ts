// «Todas las capas» of the Move tool (v3.31.72): one transform given in the plane of the ACTIVE layer, taken to the plane
// of every other layer. DRAW projects a layer at r = F / (F + z − activeZ) about the world origin (transformPoint.ts;
// camera.z follows the active layer, whose own r is 1), so what is a point q on screen is q / r in that layer: the same
// rotation and scale with the centre and the shift divided by r. The composition in DRAW moves as one drawing, exactly,
// and no layer changes depth. Shared by the reducer (state/sceneTransform.ts), the live preview (canvas/scenePreview.ts)
// and the box (canvas/sceneBox.ts), so that what is dragged is what is committed.
import { BASE_DEPTH_STEP } from '../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import type { LayerTransform, UIState } from '../types/strataTypes';

/**
 * Scale at which the plane at depth `z` is seen from the active layer. In animation each frame of the flipbook is seen
 * from itself (1), whichever is on screen now; a pinned layer, drawn behind every frame, is seen from the current one.
 */
export function scenePlaneScale(state: Pick<UIState, 'currentLayerIndex' | 'isAnimationMode' | 'locked3DLayers'>, z: number): number {
	if (state.isAnimationMode && !state.locked3DLayers.includes(Math.round(Math.abs(z / BASE_DEPTH_STEP)))) return 1;
	return DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + z + state.currentLayerIndex * BASE_DEPTH_STEP);
}

/** The scene's transform as the layer seen at scale `r` has to do it. */
export const onLayerPlane = (t: LayerTransform, r: number): LayerTransform =>
	({ ...t, centerX: t.centerX / r, centerY: t.centerY / r, dx: t.dx / r, dy: t.dy / r });
