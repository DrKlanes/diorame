import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { scenePlaneScale } from '../../../utils/scenePlane';
import { frameInView, visibleWorldRect, type Rect } from '../../../utils/formatFrame';
import type { AppState, LayerTransform, Shape } from '../../../types/strataTypes';
import type { Action } from '../../../types/strataActions';
import { getLayerBoundingBox } from './transformUtils';
import type { TransformRefState } from './renderPipeline';

export type MoveBox = NonNullable<TransformRefState['layerBB']>;

// Each layer's box, kept while the layer holds the same shapes (they are immutable): the box of the scene is asked again
// when a layer is hidden, a transform ends or «Encajar» is tapped, and only what changed is measured.
const measured = new Map<number, { shapes: Shape[]; box: ReturnType<typeof getLayerBoundingBox> }>();
function layerBox(z: number, shapes: Shape[]) {
	const kept = measured.get(z);
	if (kept && kept.shapes.length === shapes.length && kept.shapes.every((s, i) => s === shapes[i])) return kept.box;
	const box = getLayerBoundingBox(shapes, true);
	measured.set(z, { shapes, box });
	return box;
}

/**
 * The box of «Todas las capas» (v3.31.72), in the plane of the active layer: the ink of every visible layer as DRAW shows
 * it from there. Hidden layers travel with the scene but do not stretch a box around nothing; with every layer hidden it
 * is measured on all of them. Null when there is no ink.
 */
export function sceneBox(state: AppState): MoveBox | null {
	const byZ = new Map<number, Shape[]>();
	for (const s of state.shapes) {
		const list = byZ.get(s.zIndex);
		if (list) list.push(s); else byZ.set(s.zIndex, [s]);
	}
	for (const z of measured.keys()) if (!byZ.has(z)) measured.delete(z);
	const seen = [...byZ].filter(([z]) => !state.hiddenLayers.includes(Math.round(Math.abs(z / BASE_DEPTH_STEP))));
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const [z, shapes] of seen.length > 0 ? seen : byZ) {
		const box = layerBox(z, shapes);
		if (!box) continue;
		const r = scenePlaneScale(state, z);
		minX = Math.min(minX, box.minX * r); minY = Math.min(minY, box.minY * r);
		maxX = Math.max(maxX, box.maxX * r); maxY = Math.max(maxY, box.maxY * r);
	}
	return minX === Infinity ? null : { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

/** What the Move tool holds: the active layer, or the whole scene. */
export const moveBox = (state: AppState): MoveBox | null => (state.moveAllLayers
	? sceneBox(state)
	: getLayerBoundingBox(state.shapes.filter(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP)));

// «Encajar» without a Formato frame: the view, less the bars of the UI (px) so that the box, its handles and its buttons are at hand.
const FIT_INSET_X = 56, FIT_INSET_Y = 104;

/** Where «Encajar» puts the scene, in the active layer's plane: the Formato frame, or the part of the view the bars leave free. */
export function fitTarget(state: AppState): Rect | null {
	if (state.format) return frameInView(state.format, state.currentLayerIndex * -BASE_DEPTH_STEP, state.isAnimationMode);
	const { w, h } = state.viewportSize;
	if (w <= 2 * FIT_INSET_X || h <= 2 * FIT_INSET_Y) return null;
	const view = visibleWorldRect(state.drawingZoom, state.drawingPan, w, h);
	const kx = view.w / w, ky = view.h / h;
	return { x: view.x + FIT_INSET_X * kx, y: view.y + FIT_INSET_Y * ky, w: view.w - 2 * FIT_INSET_X * kx, h: view.h - 2 * FIT_INSET_Y * ky };
}

/** The transform that puts `box` whole and centred inside `target`; null when it is already there (within a pixel). */
export function fitTransform(box: MoveBox, target: Rect): LayerTransform | null {
	const w = box.maxX - box.minX, h = box.maxY - box.minY;
	if (w <= 0 || h <= 0) return null;
	const scale = Math.min(target.w / w, target.h / h);
	const dx = target.x + target.w / 2 - box.cx, dy = target.y + target.h / 2 - box.cy;
	if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(scale - 1) * Math.max(w, h) < 2) return null;
	return { rotation: 0, scale, dx, dy, centerX: box.cx, centerY: box.cy };
}

/** «Encajar»: the action that fits the whole scene, or null when there is nothing to do. */
export function fitSceneAction(state: AppState): Action | null {
	const box = sceneBox(state), target = fitTarget(state);
	const payload = box && target && fitTransform(box, target);
	return payload ? { type: 'TRANSFORM_ALL_LAYERS', payload } : null;
}

/** The mirror buttons under the box: about its centre. Null on a hidden active layer or without a box. */
export function flipAction(state: AppState, box: MoveBox | null, direction: 'horizontal' | 'vertical'): Action | null {
	if (!box || (!state.moveAllLayers && state.hiddenLayers.includes(state.currentLayerIndex))) return null;
	const axis = { direction, centerX: (box.minX + box.maxX) / 2, centerY: (box.minY + box.maxY) / 2 };
	return state.moveAllLayers
		? { type: 'FLIP_ALL_LAYERS', payload: axis }
		: { type: 'FLIP_LAYER', payload: { layerIndex: state.currentLayerIndex, ...axis } };
}

/**
 * The centre button. Center = canvas home origin (0,0), where Reset View centers. Pure translation of the box's center to
 * world origin.
 */
export function centerAction(state: AppState, box: MoveBox | null): Action | null {
	if (!box || (!state.moveAllLayers && state.hiddenLayers.includes(state.currentLayerIndex))) return null;
	const cx = (box.minX + box.maxX) / 2, cy = (box.minY + box.maxY) / 2;
	if (state.moveAllLayers && Math.abs(cx) < 1 && Math.abs(cy) < 1) return null; // centred: the quick box is good to a pixel
	return state.moveAllLayers
		? { type: 'TRANSFORM_ALL_LAYERS', payload: { rotation: 0, scale: 1, dx: -cx, dy: -cy, centerX: cx, centerY: cy } }
		: { type: 'MOVE_LAYER', payload: { layerIndex: state.currentLayerIndex, deltaX: -cx, deltaY: -cy } };
}
