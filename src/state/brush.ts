// Brush thickness and mode of a layer. They are properties of the document: changing one re-styles every regenerable
// stroke of the layer (outline regenerated from its spine), and a layer with none takes it as a pure selection
// (hybrid undo contract, CLAUDE.md). A layer may hold strokes of several thicknesses («Mixto»): the
// slider unifies them, the mode button does not.
import { BASE_DEPTH_STEP } from '../constants/layers';
import { inkSeedFor } from '../utils/strokeGenerators';
import { forgetLines } from '../utils/keptLines';
import { brushOutline } from '../utils/smallStroke';
import { restyledHand } from '../utils/strokeHand';
import { pushHistory, createSnapshot, patchCurrentSnapshot } from './history';
import { layerScaleBounds, modeFields, modeOf } from '../utils/layerBrush';
import type { AppState, BrushMode, Shape } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

const isRegenerable = (s: Shape, layerZ: number) => s.zIndex === layerZ && !!s.originalPoints && s.originalPoints.length > 0;

// One stroke re-styled: its outline regenerated from its spine. An Ink stroke is redrawn with ITS seed,
// so re-styling it never deals it a new noise pattern; one that has none yet gets it here, from
// its coordinates as they are, and carries it from then on (also through tapered / uniform and back).
// `isPulled`: one step of a drag of the slider, with more to come until commitBrushThickness.
const restyle = (s: Shape, mode: BrushMode, thickness: number, isPulled = false): Shape => {
	const inkSeed = mode === 'ink' || mode === 'cleanInk' ? (s.inkSeed ?? inkSeedFor(s.originalPoints!)) : s.inkSeed;
	const { inkClean: _was, ...rest } = s;
	const restyled = { ...rest, ...restyledHand(s), brushThickness: thickness, ...modeFields(mode), points: brushOutline(mode, s.originalPoints!, thickness, s, inkSeed, isPulled) };
	return inkSeed === undefined ? restyled : { ...restyled, inkSeed };
};

export function setBrushThickness(state: AppState, action: Extract<Action, { type: 'SET_BRUSH_THICKNESS' }>): AppState {
	const thickness = action.payload;
	const layerIdx = state.currentLayerIndex;
	const currentSettings = state.layerBrushSettings[layerIdx] || { mode: state.brushMode, thickness: state.currentBrushThickness };
	const newLayerSettings = { ...state.layerBrushSettings, [layerIdx]: { ...currentSettings, thickness } };

	// Also update shapes immediately (for onChange events)
	const currentLayerZ = layerIdx * -BASE_DEPTH_STEP;
	const newShapes = state.shapes.map(s => (isRegenerable(s, currentLayerZ) ? restyle(s, modeOf(s) || currentSettings.mode, thickness) : s));

	return { ...state, currentBrushThickness: thickness, layerBrushSettings: newLayerSettings, shapes: newShapes };
}

export function setBrushThicknessPreview(state: AppState, action: Extract<Action, { type: 'SET_BRUSH_THICKNESS_PREVIEW' }>): AppState {
	const thickness = action.payload;
	const layerIdx = state.currentLayerIndex;
	const currentSettings = state.layerBrushSettings[layerIdx] || { mode: state.brushMode, thickness: state.currentBrushThickness };
	const newLayerSettings = { ...state.layerBrushSettings, [layerIdx]: { ...currentSettings, thickness } };

	const currentLayerZ = layerIdx * -BASE_DEPTH_STEP;
	const newShapes = state.shapes.map(s => (isRegenerable(s, currentLayerZ) ? restyle(s, modeOf(s) || currentSettings.mode, thickness, true) : s));

	// Store current shapes state if not already stored
	return {
		...state,
		currentBrushThickness: thickness,
		layerBrushSettings: newLayerSettings,
		brushThicknessBeforePreview: state.brushThicknessBeforePreview || state.shapes,
		shapes: newShapes
	};
}

// Proportional scale of a «Mixto» layer: the slider is a multiplier k on the thickness each
// stroke had when the gesture began — never on the last tick's —, so the ratios between strokes stand.
// The layer's pair (what a new stroke takes) is scaled by the same k. Bounded by layerScaleBounds; the
// gesture closes with COMMIT_BRUSH_THICKNESS, as the unifying drag does: one step, none if k ends at 1.
export function scaleLayerThicknessPreview(state: AppState, action: Extract<Action, { type: 'SCALE_LAYER_THICKNESS_PREVIEW' }>): AppState {
	const layerIdx = state.currentLayerIndex;
	const baseShapes = state.brushThicknessBeforePreview || state.shapes;
	const currentSettings = state.layerBrushSettings[layerIdx] || { mode: state.brushMode, thickness: state.currentBrushThickness };
	const baseThickness = state.brushScaleGesture?.baseThickness ?? currentSettings.thickness;
	const { kMin, kMax } = layerScaleBounds(baseShapes, layerIdx);
	const k = Math.min(kMax, Math.max(kMin, action.payload));
	const thickness = baseThickness * k;

	const currentLayerZ = layerIdx * -BASE_DEPTH_STEP;
	const shapes = baseShapes.map(s => (isRegenerable(s, currentLayerZ) ? restyle(s, modeOf(s) || currentSettings.mode, (s.brushThickness ?? baseThickness) * k, true) : s));

	return {
		...state,
		currentBrushThickness: thickness,
		layerBrushSettings: { ...state.layerBrushSettings, [layerIdx]: { ...currentSettings, thickness } },
		brushThicknessBeforePreview: baseShapes,
		brushScaleGesture: { baseThickness, k },
		shapes,
	};
}

// Proportional or unify, for the slider of a «Mixto» layer. A preference of the UI: not in the .dior, not
// in the history, never dirty.
export function setBrushScaleProportional(state: AppState, action: Extract<Action, { type: 'SET_BRUSH_SCALE_PROPORTIONAL' }>): AppState {
	return { ...state, brushScaleProportional: action.payload };
}

export function commitBrushThickness(state: AppState): AppState {
	forgetLines();
	if (state.brushScaleGesture) state = { ...state, brushScaleGesture: null };
	const prevShapes = state.brushThicknessBeforePreview;
	if (prevShapes) {
		// Only commit an undo step if the thickness cycle actually restyled
		// strokes (state already holds the post-preview shapes + settings).
		const currentLayerZ = state.currentLayerIndex * -BASE_DEPTH_STEP;
		const strokesWereRestyled = state.shapes.some(s => isRegenerable(s, currentLayerZ));
		if (strokesWereRestyled) {
			// The drag came back to where it started: every stroke has the thickness it had, so the
			// shapes of before stand and there is no step. It used to leave one that undid nothing.
			const backWhereItStarted = state.shapes.length === prevShapes.length
				&& state.shapes.every((s, i) => s.brushThickness === prevShapes[i].brushThickness);
			if (backWhereItStarted) return { ...state, shapes: prevShapes, brushThicknessBeforePreview: null };
			const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(state));
			return { ...state, brushThicknessBeforePreview: null, history, historyIndex: index, isDirty: true };
		}
	}
	// Pure selection (no strokes restyled) → last-writer-wins onto the current snapshot.
	return {
		...state,
		brushThicknessBeforePreview: null,
		isDirty: state.isDirty || prevShapes !== null,
		history: patchCurrentSnapshot(state.history, state.historyIndex, { layerBrushSettings: state.layerBrushSettings })
	};
}

export function setBrushMode(state: AppState, action: Extract<Action, { type: 'SET_BRUSH_MODE' }>): AppState {
	const mode = action.payload;
	const layerIdx = state.currentLayerIndex;
	const currentSettings = state.layerBrushSettings[layerIdx] || { mode: state.brushMode, thickness: state.currentBrushThickness };
	const newLayerSettings = { ...state.layerBrushSettings, [layerIdx]: { ...currentSettings, mode } };
	const thickness = currentSettings.thickness;

	const currentLayerZ = layerIdx * -BASE_DEPTH_STEP;
	const hasRegenerableStrokes = state.shapes.some(s => isRegenerable(s, currentLayerZ));

	// No strokes to restyle → pure selection: no undo step, last-writer-wins
	// onto the current snapshot so a later undo never reverts this choice.
	if (!hasRegenerableStrokes) {
		return {
			...state,
			brushMode: mode,
			layerBrushSettings: newLayerSettings,
			history: patchCurrentSnapshot(state.history, state.historyIndex, { layerBrushSettings: newLayerSettings }),
			isDirty: true,
		};
	}

	// Each stroke keeps ITS thickness: the mode button changes the mode, it does not unify a
	// layer of several thicknesses. Until then every stroke was redrawn at the slider's value.
	const newShapes = state.shapes.map(s => (isRegenerable(s, currentLayerZ) ? restyle(s, mode, s.brushThickness ?? thickness) : s));

	// Material restyle → undo step; snapshot the POST-change pair (shapes + settings).
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot({ ...state, shapes: newShapes, layerBrushSettings: newLayerSettings }));

	return {
		...state,
		brushMode: mode,
		layerBrushSettings: newLayerSettings,
		shapes: newShapes,
		history,
		historyIndex: index,
		isDirty: true,
	};
}
