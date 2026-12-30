// Suavizado and Orgánico are of the strokes of the layer, like Línea and Grosor, while it has one that can still be changed
// (utils/strokeHand.ts): the buttons say how the last one is, and the next stroke comes out like it. In a layer with none, they
// are what the user chose, as always. The reducer keeps what was chosen; who paints and who draws read this (StrataContext.tsx).
import { BASE_DEPTH_STEP } from '../constants/layers';
import type { AppState, BrushMode, Shape } from '../types/strataTypes';
import type { StrokeHand } from '../types/strokeHand';
import { NEW_INTERFACE } from './newInterface';
import { handThatHolds } from './strokeHand';

type Switches = Pick<AppState, 'shapes' | 'currentLayerIndex' | 'tool' | 'brushMode' | 'brushSmoothing' | 'blobSmoothing' | 'isOrganicMode'>;

/** A stroke of the tool in hand, in the active layer. */
export const isOfTheHand = (state: Switches) => {
	const z = state.currentLayerIndex * -BASE_DEPTH_STEP, isBrush = state.tool === 'brush';
	return (s: Shape): boolean => s.zIndex === z && !!s.hand && !s.isEraser && !!s.originalPoints === isBrush;
};

let last: { shapes: Shape[]; layer: number; tool: string; hand: StrokeHand | null } | null = null;
function lastHand(state: Switches): StrokeHand | null {
	const { shapes, currentLayerIndex: layer, tool } = state;
	if (tool !== 'brush' && tool !== 'blob') return null;
	if (last && last.shapes === shapes && last.layer === layer && last.tool === tool) return last.hand;
	const isIt = isOfTheHand(state);
	let hand: StrokeHand | null = null;
	for (let i = shapes.length - 1; i >= 0 && !hand; i--) if (isIt(shapes[i])) hand = handThatHolds(shapes[i]);
	last = { shapes, layer, tool, hand };
	return hand;
}

/** The same object for the same switches: what listens to them is not told of a change there is not. */
const flipped = new WeakMap<object, Partial<Record<BrushMode, AppState['brushSmoothing']>>>();
const chosen = new WeakMap<AppState, AppState>();

/** The state with the switches as the layer has them. The very same one when they are as they were chosen. */
export function asTheLayerHasIt(state: AppState): AppState {
	const hand = NEW_INTERFACE ? lastHand(state) : null;
	if (!hand) return state;
	let shown = state;
	if (state.tool === 'brush') {
		const mode = state.brushMode, on = hand.on === 'smooth';
		if (state.brushSmoothing[mode] !== on) {
			const kept = flipped.get(state.brushSmoothing) ?? {};
			flipped.set(state.brushSmoothing, kept);
			shown = { ...state, brushSmoothing: kept[mode] ??= { ...state.brushSmoothing, [mode]: on } };
		}
	} else {
		const blobSmoothing = hand.on === 'smooth', isOrganicMode = hand.on === 'organic';
		if (state.blobSmoothing !== blobSmoothing || state.isOrganicMode !== isOrganicMode) shown = { ...state, blobSmoothing, isOrganicMode };
	}
	if (shown !== state) chosen.set(shown, state);
	return shown;
}

/** And back: the state that was shown that way, with what the user had chosen. */
export const asChosen = (state: AppState): AppState => chosen.get(state) ?? state;
