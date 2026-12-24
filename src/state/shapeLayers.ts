// Several layers of finished shapes at once (an SVG: utils/svgImport.ts), in one undo step and in register: all or none.
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import { addLayer } from './layerNav';
import { pushHistory, createSnapshot } from './history';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

const cents = (v: number) => Math.round(v * 100) / 100;

/**
 * Bottom first. The first goes onto the active layer if it is empty (and on top, or there is no other room), the rest
 * onto new layers over everything; the last one ends up active. A hidden layer that takes some is shown.
 */
export function addShapeLayers(state: AppState, action: Extract<Action, { type: 'ADD_SHAPE_LAYERS' }>): AppState {
	const layers = action.payload.filter(shapes => shapes.length > 0);
	const activeEmpty = !state.shapes.some(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP);
	if (!layers.length || state.totalLayers + layers.length - (activeEmpty ? 1 : 0) > MAX_LAYERS) return state;
	const useActive = activeEmpty
		&& (layers.length === 1 || state.currentLayerIndex === state.totalLayers - 1 || state.totalLayers + layers.length > MAX_LAYERS);
	const last = state.totalLayers + layers.length - (useActive ? 2 : 1);
	const active = useActive && layers.length === 1 ? state.currentLayerIndex : last;
	const t = Date.now();
	let next = useActive ? { ...state, hiddenLayers: state.hiddenLayers.filter(i => i !== state.currentLayerIndex) } : state;
	layers.forEach((shapes, i) => {
		if (i > 0 || !useActive) next = addLayer({ ...next, currentLayerIndex: next.totalLayers - 1 });
		// DRAW shows each layer under the active one 1.5 % smaller (DRAW_FOCAL_LENGTH), around the origin of the drawing: they
		// come in that much larger, so the drawing is seen as it was in its file.
		const k = 1 + (active - next.currentLayerIndex) * BASE_DEPTH_STEP / DRAW_FOCAL_LENGTH;
		const zIndex = next.currentLayerIndex * -BASE_DEPTH_STEP || 0;
		next = { ...next, shapes: [...next.shapes, ...shapes.map(s => ({ ...s, zIndex, t, points: s.points.map(p => ({ x: cents(p.x * k), y: cents(p.y * k) })) }))] };
	});
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(next));
	return { ...next, history, historyIndex: index, isLayerSelected: true, isDirty: true };
}
