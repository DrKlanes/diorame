// The Eraser that takes elements whole (canvas/elementSweep.ts). While the hand goes they only leave the screen: no step, and the
// drawing is not dirty yet. When it lifts all of them are one step; if it was the start of another gesture, they come back.
import { resolveLayerBrush } from '../utils/layerBrush';
import { pushHistory, createSnapshot } from './history';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

export function takeElements(state: AppState, action: Extract<Action, { type: 'TAKE_ELEMENTS' }>): AppState {
	const taken = new Set(action.payload);
	return { ...state, shapes: state.shapes.filter(s => !taken.has(s)) };
}

export function giveBackElements(state: AppState, action: Extract<Action, { type: 'GIVE_BACK_ELEMENTS' }>): AppState {
	return { ...state, shapes: action.payload };
}

/** The strokes of a layer are the truth of its thickness and its line (utils/layerBrush.ts): with the last one of a pair gone, it is that of one that is left. */
export function commitTakenElements(state: AppState): AppState {
	const layer = state.currentLayerIndex, now = state.layerBrushSettings[layer] ?? { thickness: state.currentBrushThickness, mode: state.brushMode };
	const brush = resolveLayerBrush(state.shapes, layer, now) ?? now;
	const after: AppState = { ...state, layerBrushSettings: { ...state.layerBrushSettings, [layer]: brush }, currentBrushThickness: brush.thickness, brushMode: brush.mode };
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(after));
	return { ...after, history, historyIndex: index, isDirty: true };
}
