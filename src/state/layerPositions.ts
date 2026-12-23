// «Espacio»: moving a layer in depth. A drag is SET_LAYER_POSITION while it lasts (live, no step) and one
// COMMIT_LAYER_POSITIONS when it ends: one undo step, none if the layer ended where it started. The double tap and
// «Repartir» are one step each. The rules (neighbours, gap, range) live in utils/layerDepth.ts.
import { withLayerPosition, withLayerPositionReset, samePositions } from '../utils/layerDepth';
import { pushHistory, createSnapshot } from './history';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

function step(state: AppState, layerPositions: AppState['layerPositions']): AppState {
	if (layerPositions === state.layerPositions) return state;
	const next = { ...state, layerPositions, isDirty: true };
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(next));
	return { ...next, history, historyIndex: index };
}

export function setLayerPosition(state: AppState, action: Extract<Action, { type: 'SET_LAYER_POSITION' }>): AppState {
	const { layerIndex, position } = action.payload;
	const layerPositions = withLayerPosition(state.layerPositions, state.totalLayers, layerIndex, position);
	return layerPositions === state.layerPositions ? state : { ...state, layerPositions, isDirty: true };
}

export function commitLayerPositions(state: AppState): AppState {
	if (samePositions(state.layerPositions, state.history[state.historyIndex].layerPositions ?? null)) return state;
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(state));
	return { ...state, history, historyIndex: index, isDirty: true };
}

export function resetLayerPosition(state: AppState, action: Extract<Action, { type: 'RESET_LAYER_POSITION' }>): AppState {
	return step(state, withLayerPositionReset(state.layerPositions, state.totalLayers, action.payload));
}

export function resetLayerPositions(state: AppState): AppState {
	return step(state, null);
}
