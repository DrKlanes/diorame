// Adding shapes to the drawing: one (a stroke, a blob, an eraser pass) or several at once. Each is one undo step and
// dirties the project; the creation time `t` (the timelapse's clock) and the seed of an Ink stroke are stamped here,
// and the active layer's brush pair is materialized in the state. Out of StrataContext.tsx (v3.26.32, refactor
// phase 3B), moved as it was.
import { withInkSeed } from '../utils/layerBrush';
import { playSound } from '../utils/soundManager';
import { pushHistory, createSnapshot } from './history';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';


export function addShape(state: AppState, action: Extract<Action, { type: 'ADD_SHAPE' }>): AppState {
	if (state.tool === 'blob' || state.tool === 'brush') playSound('brushStroke');
	// Creation time stamped here, not in the pointer handler (v3.25.16): the timelapse's clock.
	// An Ink stroke gets the seed of its noise here too (v3.26.22): the one its outline was just drawn with.
	const newShapes = [...state.shapes, withInkSeed({ ...action.payload, t: Date.now() })];
	const snapshot = createSnapshot({ ...state, shapes: newShapes });
	const { history, index } = pushHistory(state.history, state.historyIndex, snapshot);

	return {
		...state,
		shapes: newShapes,
		// The layer's brush pair, materialized in the state too (not only in the snapshot): a
		// later patchCurrentSnapshot copies this map over the snapshot and must not drop it.
		layerBrushSettings: snapshot.layerBrushSettings,
		history,
		historyIndex: index,
		isDirty: true,
	};
}

export function addShapes(state: AppState, action: Extract<Action, { type: 'ADD_SHAPES' }>): AppState {
	if (state.tool === 'blob' || state.tool === 'brush') playSound('brushStroke');
	const t = Date.now();
	const newShapes = [...state.shapes, ...action.payload.map(s => withInkSeed({ ...s, t }))];
	const snapshot = createSnapshot({ ...state, shapes: newShapes });
	const { history, index } = pushHistory(state.history, state.historyIndex, snapshot);

	return {
		...state,
		shapes: newShapes,
		layerBrushSettings: snapshot.layerBrushSettings,
		history,
		historyIndex: index,
		isDirty: true,
	};
}

// QuickShape (v3.26.110): a held stroke that was recognized as a line, a rectangle or an ellipse. Two undo steps in one
// dispatch — the stroke as drawn, then the shape — so that one undo gives the hand back and a second removes it. One
// sound, one creation time for both (the timelapse only ever sees the shape), dirty once.
export function addQuickShape(state: AppState, action: Extract<Action, { type: 'ADD_QUICKSHAPE' }>): AppState {
	if (state.tool === 'blob' || state.tool === 'brush') playSound('brushStroke');
	const t = Date.now();
	const handShapes = [...state.shapes, ...action.payload.hand.map(s => withInkSeed({ ...s, t }))];
	const handStep = pushHistory(state.history, state.historyIndex, createSnapshot({ ...state, shapes: handShapes }));
	const newShapes = [...state.shapes, ...action.payload.shape.map(s => withInkSeed({ ...s, t }))];
	const snapshot = createSnapshot({ ...state, shapes: newShapes });
	const { history, index } = pushHistory(handStep.history, handStep.index, snapshot);

	return {
		...state,
		shapes: newShapes,
		layerBrushSettings: snapshot.layerBrushSettings,
		history,
		historyIndex: index,
		isDirty: true,
	};
}

/**
 * A one-finger tap right after releasing a snapped shape (v3.26.117): the shapes just committed by ADD_QUICKSHAPE get
 * the geometry of their perfect form (same id, colour, `t` and Ink seed). One more undo step: undo gives the free shape
 * back, then the hand. Nothing to replace (undone in the meantime) → no step.
 */
export function perfectQuickShapeShapes(state: AppState, action: Extract<Action, { type: 'PERFECT_QUICKSHAPE' }>): AppState {
	const byId = new Map(action.payload.map(s => [s.id, s]));
	if (!state.shapes.some(s => byId.has(s.id))) return state;
	const newShapes = state.shapes.map(s => {
		const p = byId.get(s.id);
		return p ? { ...s, points: p.points, originalPoints: p.originalPoints } : s;
	});
	const snapshot = createSnapshot({ ...state, shapes: newShapes });
	const { history, index } = pushHistory(state.history, state.historyIndex, snapshot);
	return { ...state, shapes: newShapes, layerBrushSettings: snapshot.layerBrushSettings, history, historyIndex: index, isDirty: true };
}
