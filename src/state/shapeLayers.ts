// Several layers of finished shapes at once (an SVG: utils/svgImport.ts), in one undo step and in register: all or none.
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import { addLayer, withActiveShown } from './layerNav';
import { pushHistory, createSnapshot } from './history';
import { keepNodes } from '../utils/originalNodes';
import type { Curve } from '../utils/svgRead/pathData';
import type { AppState, Shape } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

/** A shape on its way in, with the curves it had in its file. */
export type NewShape = Shape & { curves?: readonly Curve[] };

const cents = (v: number) => Math.round(v * 100) / 100;

/**
 * Where `n` layers that come in together go: the first onto the active layer if it is empty (and on top, or there is no
 * other room), the rest onto new ones over everything. `top`: the last of them, which ends up active. Null when they do not all fit.
 */
export function landing(state: AppState, n: number): { onActive: boolean; top: number } | null {
	const activeEmpty = !state.shapes.some(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP);
	if (!n || state.totalLayers + n - (activeEmpty ? 1 : 0) > MAX_LAYERS) return null;
	const onActive = activeEmpty && (n === 1 || state.currentLayerIndex === state.totalLayers - 1 || state.totalLayers + n > MAX_LAYERS);
	return { onActive, top: onActive && n === 1 ? state.currentLayerIndex : state.totalLayers + n - (onActive ? 2 : 1) };
}

/** How far apart DRAW shows two neighbours: in animation each frame is seen from itself (utils/scenePlane.ts), and none is resized. */
export const stepSeen = (state: AppState): number => (state.isAnimationMode ? 0 : BASE_DEPTH_STEP);

/** Bottom first. A hidden layer that takes some is shown. */
export function addShapeLayers(state: AppState, action: Extract<Action, { type: 'ADD_SHAPE_LAYERS' }>): AppState {
	const layers = action.payload.filter(shapes => shapes.length > 0);
	const land = landing(state, layers.length);
	if (!land) return state;
	const t = Date.now();
	let next = land.onActive ? withActiveShown(state) : state;
	layers.forEach((shapes, i) => {
		if (i > 0 || !land.onActive) next = addLayer({ ...next, currentLayerIndex: next.totalLayers - 1 });
		// DRAW shows each layer under the active one 1.5 % smaller (DRAW_FOCAL_LENGTH), around the origin of the drawing: they
		// come in that much larger, so the drawing is seen as it was in its file.
		const k = 1 + (land.top - next.currentLayerIndex) * stepSeen(state) / DRAW_FOCAL_LENGTH;
		const zIndex = next.currentLayerIndex * -BASE_DEPTH_STEP || 0;
		next = { ...next, shapes: [...next.shapes, ...shapes.map(({ curves, ...s }) => {
			const points = s.points.map(p => ({ x: cents(p.x * k), y: cents(p.y * k) }));
			const nodes = curves && keepNodes(curves, k, points);
			return { ...s, zIndex, t, points, ...(nodes ? { nodes } : {}) };
		})] };
	});
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(next));
	return { ...next, history, historyIndex: index, isLayerSelected: true, isDirty: true };
}
