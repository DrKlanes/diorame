// A layer copied in Diorame, pasted: its shapes as they were drawn, in one undo step.
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { resolveLayerBrush, withInkSeed } from '../utils/layerBrush';
import { addLayer, withActiveShown } from './layerNav';
import { pushHistory, createSnapshot } from './history';
import type { AppState, Point } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

/** Onto the active layer if it is empty (shown if it was hidden), else onto a new one over everything; without a free layer, nothing. */
export function pasteLayer(state: AppState, action: Extract<Action, { type: 'PASTE_LAYER' }>): AppState {
	const { shapes: copied, images, brush, renderMode, gradParams, dx, dy } = action.payload;
	const activeEmpty = !state.shapes.some(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP);
	if (!copied.length || (!activeEmpty && state.totalLayers >= MAX_LAYERS)) return state;
	const base = activeEmpty ? withActiveShown(state) : addLayer({ ...state, currentLayerIndex: state.totalLayers - 1 });
	const layer = base.currentLayerIndex, zIndex = layer * -BASE_DEPTH_STEP || 0, t = Date.now();
	// Groups of its own: under the layer it was copied from, both would act as one after «Acoplar abajo».
	const tag = '~' + t.toString(36);
	const move = (points: Point[]) => points.map(p => ({ ...p, x: p.x + dx, y: p.y + dy }));
	const pasted = copied.map(unseeded => {
		const s = withInkSeed(unseeded);
		return {
			...s,
			// Its first two characters seed the wiggle of CINEMA (shapeWiggle): the copy trembles like the original.
			id: s.id.slice(0, 2) + crypto.randomUUID().slice(2),
			zIndex,
			t,
			points: move(s.points),
			...(s.group ? { group: s.group.map(g => g + tag) } : {}),
			...(s.originalPoints ? { originalPoints: move(s.originalPoints) } : {}),
			...(s.eraserPolygon ? { eraserPolygon: move(s.eraserPolygon) } : {}),
		};
	});
	const pair = resolveLayerBrush(pasted, layer, brush) ?? { thickness: base.currentBrushThickness, mode: base.brushMode };
	// With «Aplicar a todas» on, the layer is painted like the rest, and its own mode is what it goes back to.
	const kept = base.paletteApplyToAllActive ? base.paletteApplyToAllSnapshot : null;
	const own = <T,>(map: Record<number, T>, value: T) => ({ ...map, [layer]: value });
	const next: AppState = {
		...base,
		shapes: [...base.shapes, ...pasted],
		images: { ...images, ...base.images },
		layerBrushSettings: own(base.layerBrushSettings, pair),
		currentBrushThickness: pair.thickness,
		brushMode: pair.mode,
		...(base.paletteApplyToAllActive ? {} : {
			layerRenderModes: own(base.layerRenderModes, renderMode),
			layerGradParams: own(base.layerGradParams, { ...gradParams }),
			paletteMode: renderMode,
		}),
		...(kept ? { paletteApplyToAllSnapshot: { layerRenderModes: own(kept.layerRenderModes, renderMode), layerGradParams: own(kept.layerGradParams, { ...gradParams }) } } : {}),
	};
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(next));
	return { ...next, history, historyIndex: index, isLayerSelected: true, moveAllLayers: false, isDirty: true };
}
