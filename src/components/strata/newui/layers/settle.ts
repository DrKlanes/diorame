// Writing down what a drag of layers did, with the actions there already were, as ONE undo step whatever it changed: the
// positions go in live, which leaves no step (SET_LAYER_POSITION), and the step is the one of the order (MOVE_LAYER_TO), whose
// snapshot carries them. If the order is the same, the step is theirs (COMMIT_LAYER_POSITIONS).
import { positionList } from '../../../../utils/layerDepth';
import type { Action } from '../../../../types/strataActions';
import type { AppState } from '../../../../types/strataTypes';

/** Where each place stands, live: no step of undo. */
export function placeLayers(dispatch: (action: Action) => void, state: Pick<AppState, 'layerPositions' | 'totalLayers'>, positions: readonly number[]): void {
	const now = positionList(state.layerPositions, state.totalLayers), set = (i: number) => dispatch({ type: 'SET_LAYER_POSITION', payload: { layerIndex: i, position: positions[i] } });
	// Each one stops at its neighbours: the ones that come forward go from the front, the others from the back.
	for (let i = now.length - 1; i >= 0; i--) if (positions[i] > now[i]) set(i);
	for (let i = 0; i < now.length; i++) if (positions[i] < now[i]) set(i);
}

/** Several at once: `order`, all of them from the back as they are to be. */
export function settleSeveral(dispatch: (action: Action) => void, state: Pick<AppState, 'layerPositions' | 'totalLayers'>, order: readonly number[], positions: readonly number[]): void {
	placeLayers(dispatch, state, positions);
	dispatch(order.some((l, i) => l !== i) ? { type: 'ARRANGE_LAYERS', payload: order } : { type: 'COMMIT_LAYER_POSITIONS' });
}

/** The layer `from` ends up in the place `to`. `positions`: where each place stands, or nothing if the depth has not been touched. */
export function settleLayers(dispatch: (action: Action) => void, state: Pick<AppState, 'layerPositions' | 'totalLayers'>, from: number, to: number, positions?: readonly number[]): void {
	if (positions) placeLayers(dispatch, state, positions);
	if (from !== to) dispatch({ type: 'MOVE_LAYER_TO', payload: { fromIndex: from, toIndex: to } });
	else if (positions) dispatch({ type: 'COMMIT_LAYER_POSITIONS' });
}
