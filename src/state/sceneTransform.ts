// «Todas las capas» of the Move tool (v3.31.72): the whole scene moved, scaled, rotated, stretched, mirrored or fitted as
// one block, every layer kept apart and at its depth. One undo step. Hidden and pinned layers and every frame of an
// animation go along. The Formato frame stays; CINEMA's point of interest travels with the drawing it points at.
import { layerThicknessRange, resolveLayerBrush } from '../utils/layerBrush';
import { onLayerPlane, scenePlaneScale } from '../utils/scenePlane';
import { flipShape, transformShape } from './layerTransform';
import { pushHistory, createSnapshot } from './history';
import type { AppState, HistorySnapshot, LayerTransform, Shape } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

/** Every shape through `bake` with its layer's scale; each layer's brush pair times `thickness`; the point of interest through `point`. */
function transformScene(
	state: AppState,
	bake: (shape: Shape, r: number) => Shape,
	point: (x: number, y: number, r: number) => { x: number; y: number },
	thickness = 1,
): AppState {
	if (state.shapes.length === 0) return state;
	const scales = new Map<number, number>();
	const scaleOf = (z: number) => {
		let r = scales.get(z);
		if (r === undefined) scales.set(z, r = scenePlaneScale(state, z));
		return r;
	};
	const shapes = state.shapes.map(s => bake(s, scaleOf(s.zIndex)));

	// Each layer's pair follows its strokes, as in TRANSFORM_LAYER; scaled first, so a layer of several thicknesses keeps
	// the one that was in force. A layer without brush strokes keeps its pair.
	const layerBrushSettings = { ...state.layerBrushSettings };
	for (let i = 0; i < state.totalLayers; i++) {
		if (!layerThicknessRange(shapes, i)) continue;
		const entry = layerBrushSettings[i];
		const brush = resolveLayerBrush(shapes, i, entry && { ...entry, thickness: entry.thickness * thickness });
		if (brush) layerBrushSettings[i] = brush;
	}
	const active = layerThicknessRange(shapes, state.currentLayerIndex) ? layerBrushSettings[state.currentLayerIndex] : undefined;

	const poi = state.pointOfInterest;
	const pointOfInterest = poi && { ...poi, ...point(poi.x, poi.y, scaleOf(poi.z)) };
	const next: AppState = {
		...state, shapes, layerBrushSettings, pointOfInterest, isDirty: true,
		...(active ? { currentBrushThickness: active.thickness, brushMode: active.mode } : {}),
	};
	const step: HistorySnapshot = createSnapshot(next);
	if (poi) step.poiChange = { before: poi, after: pointOfInterest };
	const { history, index } = pushHistory(state.history, state.historyIndex, step);
	return { ...next, history, historyIndex: index };
}

export function transformAllLayers(state: AppState, action: Extract<Action, { type: 'TRANSFORM_ALL_LAYERS' }>): AppState {
	const t: LayerTransform = action.payload;
	const planes = new Map<number, LayerTransform>();
	const onPlane = (r: number) => {
		let p = planes.get(r);
		if (!p) planes.set(r, p = onLayerPlane(t, r));
		return p;
	};
	const perAxis = t.scaleX !== undefined || t.scaleY !== undefined;
	// The factor transformShape gives a stroke's thickness, operation for operation: the pair must equal it exactly.
	const thickness = perAxis ? Math.sqrt(Math.abs(Math.max(0.01, t.scaleX ?? t.scale) * Math.max(0.01, t.scaleY ?? t.scale))) : Math.abs(t.scale);
	return transformScene(
		state,
		(s, r) => transformShape(s, onPlane(r)),
		(x, y, r) => {
			const [p] = transformShape({ id: '', points: [{ x, y }], color: '', zIndex: 0 }, onPlane(r)).points;
			return { x: p.x, y: p.y };
		},
		thickness,
	);
}

export function flipAllLayers(state: AppState, action: Extract<Action, { type: 'FLIP_ALL_LAYERS' }>): AppState {
	const { direction, centerX, centerY } = action.payload;
	return transformScene(
		state,
		(s, r) => flipShape(s, direction, centerX / r, centerY / r),
		(x, y, r) => (direction === 'horizontal' ? { x: 2 * centerX / r - x, y } : { x, y: 2 * centerY / r - y }),
	);
}

// Pure view state, like isLayerSelected: no undo step, not in the .dior, never dirties. The box arrives selected.
export function setMoveAllLayers(state: AppState, action: Extract<Action, { type: 'SET_MOVE_ALL_LAYERS' }>): AppState {
	return { ...state, moveAllLayers: action.payload, isLayerSelected: true };
}

/**
 * «Todas las capas» never outlives what it was turned on for: another tool, another active layer, a layer added or
 * removed, another drawing. Checked on every action (state/appReducer.ts), so no reducer has to remember it.
 */
export function leaveMoveAllLayers(before: AppState, after: AppState): AppState {
	if (!after.moveAllLayers) return after;
	const same = after.tool === 'move'
		&& after.currentLayerIndex === before.currentLayerIndex
		&& after.totalLayers === before.totalLayers
		&& after.projectMeta.projectId === before.projectMeta.projectId;
	return same ? after : { ...after, moveAllLayers: false };
}
