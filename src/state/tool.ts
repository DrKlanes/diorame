// The drawing tool and its switches: the tool itself (Move arrives with the layer selected and the drawing switches
// off), symmetry, draw behind / draw inside (exclusive, never with the eraser), organic mode and blob smoothing
// (exclusive), and whether a stroke is in progress. No undo step, and choosing a tool does not dirty (CLAUDE.md, the
// decided exception).
import { playSound } from '../utils/soundManager';
import { writeQuickShapeEnabled, writeQuickShapePerfect } from '../constants/quickShape';
import { writeBrushSmoothing } from '../constants/brushSmoothing';
import { writeEraser } from '../constants/eraser';
import { switchStrokes } from './strokeHands';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

export function setTool(state: AppState, action: Extract<Action, { type: 'SET_TOOL' }>): AppState {
	playSound('click');
	if (action.payload === 'move') {
		return {
			...state,
			tool: 'move',
			// Reaching for Move means wanting to transform the layer, so it arrives
			// selected. The toolbar dispatches SET_TOOL unconditionally (no "already
			// on this tool" guard in DrawingToolbar), so re-tapping Move while
			// already in Move runs this again — that is the cheapest way back from a
			// deselected state, with no extra UI.
			isLayerSelected: true,
			isDrawBehind: false,
			isDrawInside: false,
			isSymmetryEnabled: false,
			isOrganicMode: false
		};
	}
	return {
		...state,
		tool: action.payload,
		isDrawBehind: action.payload === 'eraser' ? false : state.isDrawBehind,
		isDrawInside: action.payload === 'eraser' ? false : state.isDrawInside,
		isOrganicMode: action.payload === 'brush' ? false : state.isOrganicMode
	};
}

export function setDrawingActive(state: AppState, action: Extract<Action, { type: 'SET_DRAWING_ACTIVE' }>): AppState {
	return { ...state, isDrawing: action.payload };
}

export function toggleSymmetry(state: AppState): AppState {
	return { ...state, isSymmetryEnabled: !state.isSymmetryEnabled };
}

// Where the mirror is: the same for the whole of a stroke. No undo step, no dirty: it is not in the .dior.
export function setSymmetryAxis(state: AppState, action: Extract<Action, { type: 'SET_SYMMETRY_AXIS' }>): AppState {
	return state.isDrawing ? state : { ...state, symmetryAxis: action.payload };
}

export function toggleDrawBehind(state: AppState): AppState {
	if (state.tool === 'eraser') return state;
	const willBeBehind = !state.isDrawBehind;
	return {
		...state,
		isDrawBehind: willBeBehind,
		isDrawInside: willBeBehind ? false : state.isDrawInside
	};
}

export function toggleDrawInside(state: AppState): AppState {
	if (state.tool === 'eraser') return state;
	const willBeInside = !state.isDrawInside || state.isDrawUnder;
	return {
		...state,
		isDrawInside: willBeInside,
		isDrawUnder: false,
		isDrawBehind: willBeInside ? false : state.isDrawBehind
	};
}

/** «Bajo la línea» is Dentro with a place of its own in the order: what puts Dentro out puts it out too. */
export function toggleDrawUnder(state: AppState): AppState {
	if (state.tool === 'eraser') return state;
	const willBeUnder = !(state.isDrawInside && state.isDrawUnder);
	return { ...state, isDrawInside: willBeUnder, isDrawUnder: willBeUnder, isDrawBehind: willBeUnder ? false : state.isDrawBehind };
}

// The active layer lost its visible ink (useLayerInk): Draw Inside / Behind go back to the normal mode. Same state back
// when neither is on, so the effect that dispatches it can never loop. No undo step, no dirty: the modes are not saved.
export function clearDrawModes(state: AppState): AppState {
	if (!state.isDrawInside && !state.isDrawBehind) return state;
	return { ...state, isDrawInside: false, isDrawBehind: false };
}

export function toggleOrganicMode(before: AppState): AppState {
	return switchStrokes(before, 'blob', state => ({
		...state,
		isOrganicMode: !state.isOrganicMode,
		blobSmoothing: state.isOrganicMode ? state.blobSmoothing : false
	}));
}

export function toggleBlobSmoothing(before: AppState): AppState {
	return switchStrokes(before, 'blob', state => ({
		...state,
		blobSmoothing: !state.blobSmoothing,
		isOrganicMode: state.blobSmoothing ? state.isOrganicMode : false
	}));
}

// «Suavizado» of the Pincel: the switch of the line mode in use, and only that one (constants/brushSmoothing.ts).
export function toggleBrushSmoothing(before: AppState): AppState {
	return switchStrokes(before, 'brush', state => {
		const on = !state.brushSmoothing[state.brushMode];
		writeBrushSmoothing(state.brushMode, on);
		return { ...state, brushSmoothing: { ...state.brushSmoothing, [state.brushMode]: on } };
	});
}

// How the Eraser of the new interface works (constants/eraser.ts): for what is erased from now on. What is erased already never changes.
export function setEraser(state: AppState, action: Extract<Action, { type: 'SET_ERASER' }>): AppState {
	const eraser = { ...state.eraser, ...action.payload };
	writeEraser(eraser);
	return { ...state, eraser };
}

// «Formas al mantener»: a preference of this browser, like the grid — persisted in localStorage, never in the
// .dior, the history or isDirty.
export function toggleQuickShape(state: AppState): AppState {
	const quickShapeEnabled = !state.quickShapeEnabled;
	writeQuickShapeEnabled(quickShapeEnabled);
	return { ...state, quickShapeEnabled };
}

// «Forma perfecta»: every recognized shape comes out square / circle / line at 15°. Same kind of
// preference as the switch above: localStorage only.
export function toggleQuickShapePerfect(state: AppState): AppState {
	const quickShapePerfect = !state.quickShapePerfect;
	writeQuickShapePerfect(quickShapePerfect);
	return { ...state, quickShapePerfect };
}
