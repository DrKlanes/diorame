// «Solo esta capa»: in DRAW only the active layer is on the canvas, whichever it is. A way of looking and not a change in the drawing: the eyes
// (hiddenLayers) stay as they are, there is no undo step, it is not in the .dior and it never dirties. It is heeded only where the live canvas
// of DRAW is painted (canvas/frameView.ts) and where that canvas is touched (isSeenInDraw); whatever comes out of the drawing has all of it.
import { playSound } from '../utils/soundManager';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

type Seeing = Pick<AppState, 'isLayerSolo' | 'currentLayerIndex' | 'hiddenLayers'>;

/** Left out of sight by «Solo esta capa», with its eye open or not. */
export const isAside = (state: Pick<Seeing, 'isLayerSolo' | 'currentLayerIndex'>, layer: number): boolean => state.isLayerSolo && layer !== state.currentLayerIndex;

/** Whether a layer is on the canvas of DRAW: its eye is open and «Solo» does not leave it out. What is not seen is not touched. */
export const isSeenInDraw = (state: Seeing, layer: number): boolean => !state.hiddenLayers.includes(layer) && !isAside(state, layer);

/** «Todas las capas» acts on what this leaves out of sight: one turns the other off. */
export function setLayerSolo(state: AppState, action: Extract<Action, { type: 'SET_LAYER_SOLO' }>): AppState {
	const on = action.payload && state.mode === 'drawing' && !state.isAnimationMode;
	if (on === state.isLayerSolo) return state;
	playSound('click');
	return { ...state, isLayerSolo: on, moveAllLayers: on ? false : state.moveAllLayers };
}

/** It goes off by itself in CINEMA, in an animation, where the frame already decides what is seen, and with «Todas las capas». Checked on every
 *  action (state/appReducer.ts). Another drawing starts without it: loadProject.ts and project.ts. */
export function leaveLayerSolo(after: AppState): AppState {
	if (!after.isLayerSolo || (after.mode === 'drawing' && !after.isAnimationMode && !after.moveAllLayers)) return after;
	return { ...after, isLayerSolo: false };
}
