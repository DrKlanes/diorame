// The undo history of the document: its snapshots (hybrid contract: CLAUDE.md «Undo híbrido»), their cap of
// MAX_HISTORY_STEPS, and the two actions that travel through them. Every action that pushes a step or stamps the
// current snapshot goes through the three helpers here.
import { BASE_DEPTH_STEP, MAX_HISTORY_STEPS } from '../constants/layers';
import { FIXED_PALETTE, ALTERNATIVE_PALETTE } from '../constants/palette';
import { restoreLayerBrushSettings } from '../utils/layerBrush';
import { remapLayerIndices, remapFocusLayer, shiftFocusLayer, withLayerBack, withoutLayer } from '../utils/remapViewLayers';
import { samePositions } from '../utils/layerDepth';
import type { AppState, HistorySnapshot, Shape } from '../types/strataTypes';

// A Formato handles step puts its frame back in the mode it was made in: the one on screen, or the
// other one kept in `otherFormat`. Steps without a mode (made before) are the mode on screen's.
function formatStep(state: AppState, fc: HistorySnapshot['formatChange'], side: 'before' | 'after'): Partial<AppState> {
	if (!fc) return {};
	return (fc.mode ?? state.mode) === state.mode ? { format: fc[side] } : { otherFormat: fc[side] };
}

// A step that transformed the whole scene carries the point of interest that travelled with it. One the user has
// placed since is theirs and stays.
function poiStep(state: AppState, pc: HistorySnapshot['poiChange'], side: 'before' | 'after'): Partial<AppState> {
	const poi = state.pointOfInterest, from = pc?.[side === 'before' ? 'after' : 'before'];
	return pc && poi && from && poi.x === from.x && poi.y === from.y && poi.z === from.z ? { pointOfInterest: pc[side] } : {};
}

/** What a layer about to be deleted has of the view, for its step (HistorySnapshot.deletedLayer). */
export const deletedLayerOf = (state: AppState, index: number): NonNullable<HistorySnapshot['deletedLayer']> => ({
	index, hidden: state.hiddenLayers.includes(index), pinned: state.locked3DLayers.includes(index), inFocus: state.postProcessing.focusTargetLayer === index,
});

/** Hidden, pinned and in focus, on the other side of a step. Where a layer was deleted it is known which one, also if it was empty; the rest follow
 *  their content. */
function viewStep(state: AppState, snapshot: HistorySnapshot, deleted: HistorySnapshot['deletedLayer'], side: 'before' | 'after'): Partial<AppState> {
	const { hiddenLayers, locked3DLayers, postProcessing } = state, focus = postProcessing.focusTargetLayer;
	if (!deleted) return {
		hiddenLayers: remapLayerIndices(hiddenLayers, state.shapes, snapshot.shapes, snapshot.totalLayers),
		locked3DLayers: remapLayerIndices(locked3DLayers, state.shapes, snapshot.shapes, snapshot.totalLayers),
		postProcessing: { ...postProcessing, focusTargetLayer: remapFocusLayer(focus, state.shapes, snapshot.shapes, snapshot.totalLayers) },
	};
	const { index: at, hidden, pinned, inFocus } = deleted;
	if (side === 'after') return {
		hiddenLayers: withoutLayer(hiddenLayers, at), locked3DLayers: withoutLayer(locked3DLayers, at),
		postProcessing: { ...postProcessing, focusTargetLayer: shiftFocusLayer(focus, at, -1) },
	};
	return {
		hiddenLayers: withLayerBack(hiddenLayers, at, hidden), locked3DLayers: withLayerBack(locked3DLayers, at, pinned),
		// Another one put in focus since stays.
		postProcessing: { ...postProcessing, focusTargetLayer: inFocus && focus < 0 ? at : shiftFocusLayer(focus, at, 1) },
	};
}

export function pushHistory(
	history: HistorySnapshot[],
	index: number,
	snapshot: HistorySnapshot
): { history: HistorySnapshot[], index: number } {
	let newHistory = history.slice(0, index + 1);
	newHistory.push(snapshot);

	if (newHistory.length > MAX_HISTORY_STEPS) {
		newHistory = newHistory.slice(newHistory.length - MAX_HISTORY_STEPS);
	}

	return {
		history: newHistory,
		index: newHistory.length - 1
	};
}

// Helper to create a snapshot from current state (hybrid contract — see HistorySnapshot).
// CALLERS BEWARE: pass POST-change state. An action that restyles/remaps shapes must
// include its new layerBrushSettings/activePaletteId in the state it snapshots, or the
// snapshot lies (the selector and the canvas then drift apart on undo).
export function createSnapshot(state: AppState): HistorySnapshot {
	return {
		shapes: state.shapes,
		totalLayers: state.totalLayers,
		layerRenderModes: state.layerRenderModes,
		layerGradParams: state.layerGradParams,
		// Materialize the active layer's EFFECTIVE brush pair if the map has no
		// entry yet: layers only get an entry on their first explicit change, and
		// a snapshot with an empty slot forces undo to fall back to live values —
		// which are the post-change ones, so the selector would never travel back.
		layerBrushSettings: state.layerBrushSettings[state.currentLayerIndex]
			? state.layerBrushSettings
			: {
				...state.layerBrushSettings,
				[state.currentLayerIndex]: { thickness: state.currentBrushThickness, mode: state.brushMode }
			},
		activePaletteId: state.activePaletteId,
		...(state.layerPositions ? { layerPositions: state.layerPositions } : {}),
	};
}

// Last-writer-wins for pure selections (no shapes changed → no undo step): stamp the
// new selector value onto the CURRENT snapshot so undoing back to "now" never
// resurrects the old selection.
export function patchCurrentSnapshot(
	history: HistorySnapshot[],
	index: number,
	patch: Partial<Pick<HistorySnapshot, 'layerBrushSettings' | 'activePaletteId' | 'layerRenderModes' | 'layerGradParams'>>
): HistorySnapshot[] {
	const newHistory = history.slice();
	newHistory[index] = { ...newHistory[index], ...patch };
	return newHistory;
}

/** Goes to the step `newIndex`. Undo and redo differ only in the step they cross: `side` is the end of it they land on. */
function travelTo(state: AppState, newIndex: number, crossed: HistorySnapshot, side: 'before' | 'after'): AppState {
	const snapshot = state.history[newIndex];

	// Preserve current layer UNLESS totalLayers changed (layer creation/deletion)
	// If totalLayers changed, clamp currentLayerIndex to valid range
	// If the step changed their order, the current layer goes with it: it is the same one, in the place it has on that side
	const { currentLayerIndex } = state, { order } = crossed;
	const layerIndexToUse = snapshot.totalLayers !== state.totalLayers
		? Math.min(currentLayerIndex, snapshot.totalLayers - 1)
		: order ? (side === 'before' ? order[currentLayerIndex] : order.indexOf(currentLayerIndex)) : currentLayerIndex;

	const currentLayerZ = layerIndexToUse * -BASE_DEPTH_STEP;
	const hasShapesInCurrentLayer = snapshot.shapes.some(s => s.zIndex === currentLayerZ);
	// Hybrid restore: document-property selectors (brush settings, palette) come
	// from the snapshot so canvas and selector never desync — snapshots are
	// consistent (post-change pairs) and pure selections last-writer-win onto the
	// current snapshot, so crossing a plain stroke never moves a selector. Pure
	// view state (hiddenLayers, locked3DLayers) is not in the snapshot at all.
	// Brush pairs: only the layers whose strokes this step restyled move.
	const layerBrushSettings = restoreLayerBrushSettings(state, snapshot);
	const restoredBrush = layerBrushSettings[layerIndexToUse]
		|| { thickness: state.currentBrushThickness, mode: state.brushMode };

	return {
		...state,
		shapes: snapshot.shapes,
		totalLayers: snapshot.totalLayers,
		currentLayerIndex: layerIndexToUse,
		// CINEMA's camera is the preset's (state.camera stays as ControlsV2 left it on the way in): a step crossed there never moves it.
		camera: state.mode === 'cinematic' ? state.camera : { ...state.camera, z: layerIndexToUse * -BASE_DEPTH_STEP, rotation: 0 },
		layerRenderModes: snapshot.layerRenderModes,
		paletteMode: snapshot.layerRenderModes[layerIndexToUse] || 'flat',
		layerGradParams: snapshot.layerGradParams,
		layerPositions: snapshot.layerPositions ?? null,
		layerBrushSettings,
		activePaletteId: snapshot.activePaletteId,
		palette: snapshot.activePaletteId === 'alternative' ? ALTERNATIVE_PALETTE : FIXED_PALETTE,
		currentBrushThickness: restoredBrush.thickness,
		brushMode: restoredBrush.mode,
		...viewStep(state, snapshot, crossed.deletedLayer, side),
		historyIndex: newIndex,
		isDrawInside: hasShapesInCurrentLayer ? state.isDrawInside : false,
		isDrawBehind: hasShapesInCurrentLayer ? state.isDrawBehind : false,
		...formatStep(state, crossed.formatChange, side),
		...poiStep(state, crossed.poiChange, side),
		isDirty: true,
	};
}

/** The same drawing with its layers in another order, and nothing else. Asked at every render: answered once per step. */
const reordered = new WeakMap<Shape[], { of: Shape[]; is: boolean }>();
const sameButLayer = (a: Shape, b: Shape): boolean => {
	if (a === b) return true;
	const keys = Object.keys(a) as (keyof Shape)[];
	return keys.length === Object.keys(b).length && keys.every(k => k === 'zIndex' || a[k] === b[k]);
};
function isReordered(a: Shape[], b: Shape[]): boolean {
	const kept = reordered.get(a);
	if (kept?.of === b) return kept.is;
	const is = a.length === b.length && a.every((s, i) => sameButLayer(s, b[i]));
	reordered.set(a, { of: b, is });
	return is;
}

// In CINEMA the arrows and the keyboard cross only what is seen and made there: a layer placed in depth («Espacio») or in
// another order, and CINEMA's own Formato frame. Any other step (a stroke, a deleted layer, DRAW's frame) stops them. `i` is the step
// crossed: the one undone, or the one redone. It is the callers' rule (canUndo / canRedo), not the reducer's: Plana's
// two-finger tap undoes whatever comes, as it always has (tests/handlers.characterization, flat/touch2/tap/undo).
function crossedInCinema(history: HistorySnapshot[], i: number): boolean {
	const step = history[i], before = history[i - 1];
	if (step.formatChange) return (step.formatChange.mode ?? 'cinematic') === 'cinematic';
	if (step.totalLayers !== before.totalLayers) return false;
	return step.shapes === before.shapes ? !samePositions(step.layerPositions ?? null, before.layerPositions ?? null) : isReordered(step.shapes, before.shapes);
}

export function canUndo(state: Pick<AppState, 'history' | 'historyIndex' | 'mode'>): boolean {
	if (state.historyIndex <= 0) return false;
	return state.mode !== 'cinematic' || crossedInCinema(state.history, state.historyIndex);
}

export function canRedo(state: Pick<AppState, 'history' | 'historyIndex' | 'mode'>): boolean {
	if (state.historyIndex >= state.history.length - 1) return false;
	return state.mode !== 'cinematic' || crossedInCinema(state.history, state.historyIndex + 1);
}

export function undo(state: AppState): AppState {
	if (state.historyIndex <= 0) return state;
	return travelTo(state, state.historyIndex - 1, state.history[state.historyIndex], 'before');
}

export function redo(state: AppState): AppState {
	if (state.historyIndex >= state.history.length - 1) return state;
	const next = state.historyIndex + 1, step = state.history[next], after = travelTo(state, next, step, 'after');
	// Hidden or pinned since it came back: that is how the next undo brings it.
	return step.deletedLayer ? { ...after, history: state.history.map(s => (s === step ? { ...s, deletedLayer: deletedLayerOf(state, s.deletedLayer!.index) } : s)) } : after;
}
