// Suavizado and Orgánico, pressed. They change the strokes of the tool in hand in the active layer that can still be changed, all to the same,
// in one undo step; with none, it is a choice for the next ones (hybrid undo contract, CLAUDE.md).
import { asTheLayerHasIt, isOfTheHand } from '../utils/layerSwitches';
import { NEW_INTERFACE } from '../utils/newInterface';
import { withHandWearing } from '../utils/strokeHand';
import type { AppState, ToolType } from '../types/strataTypes';
import { createSnapshot, pushHistory } from './history';

/** `turn`: what the switch does to the switches, by itself. `tool`: the one whose strokes it is of. */
export function switchStrokes(state: AppState, tool: ToolType, turn: (state: AppState) => AppState): AppState {
	if (!NEW_INTERFACE || state.tool !== tool) return turn(state);
	const turned = turn(asTheLayerHasIt(state));
	const on = tool === 'brush' ? (turned.brushSmoothing[turned.brushMode] ? 'smooth' : undefined)
		: turned.isOrganicMode ? 'organic' : turned.blobSmoothing ? 'smooth' : undefined;
	const isIt = isOfTheHand(state);
	const shapes = state.shapes.map(s => (isIt(s) ? withHandWearing(s, on) : s));
	if (shapes.every((s, i) => s === state.shapes[i])) return turned;
	const next: AppState = { ...turned, shapes, isDirty: true };
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(next));
	return { ...next, history, historyIndex: index };
}
