// The DRAW view: zoom and pan, «Centrar vista» (fits the Formato frame if there is one), the Formato frame itself,
// the viewport size, the end of a fit-to-view, and the grid (a preference kept in localStorage, not in the project).
// Only the format is saved with the project and dirties it.
import { flatGateCamera, formatGateApplies, frameViewOf } from '../utils/formatGate';
import { fitViewToRect, frameInView } from '../utils/formatFrame';
import { isFlatView, flatViewCamera } from '../utils/flatView';
import { sameFormat } from '../utils/formatResize';
import { pushHistory, createSnapshot } from './history';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

export function setDrawingZoom(state: AppState, action: Extract<Action, { type: 'SET_DRAWING_ZOOM' }>): AppState {
	// The 3D presets have no zoom and pan: a gesture there (the middle button) must not move Plana unseen.
	if (state.mode === 'cinematic' && !isFlatView(state)) return state;
	return {
		...state,
		drawingZoom: action.payload.zoom,
		drawingPan: action.payload.pan || state.drawingPan
	};
}

/** Plana with a frame (formatGate.ts): keep DRAW's view (`view`) and set Plana's camera, or give the view back. */
export function setFlatFrameView(state: AppState, action: Extract<Action, { type: 'SET_FLAT_FRAME_VIEW' }>): AppState {
	return { ...state, flatFrameView: action.payload.view, flatCamera: null, drawingZoom: action.payload.zoom, drawingPan: action.payload.pan };
}

/** Where CINEMA places a frame that DRAW's view does not show whole (hooks/useFormatGate.ts), or null: where DRAW has it. */
export function setGateView(state: AppState, action: Extract<Action, { type: 'SET_GATE_VIEW' }>): AppState {
	return { ...state, gateView: action.payload };
}

/** Leaving Plana (mode or preset): DRAW gets back the view Plana kept, so Plana's camera never moves DRAW, and the camera is
 *  kept for the way back, with the zoom of the frame it stood in. */
export function leaveFlatFrame(state: AppState): AppState {
	const v = state.flatFrameView;
	return v && !isFlatView(state)
		? { ...state, drawingZoom: v.zoom, drawingPan: v.pan, flatFrameView: null, flatCamera: { zoom: state.drawingZoom, pan: state.drawingPan, gateZoom: (state.gateView ?? v).zoom } }
		: state;
}

export function resetDrawingView(state: AppState): AppState {
	// With a format frame, "Centrar vista" fits it as seen from the active layer (frameInView);
	// without one, zoom 1 at the origin as always.
	// In CINEMA's 3D presets with a frame the canvas IS the frame (formatGate.ts): viewportSize is the gate, so a
	// fit would shrink the frame it measures. The DRAW view has nothing to reset there: the camera frames the picture.
	// In Plana the camera goes back to showing the frame exactly as DRAW does.
	if (formatGateApplies(state)) {
		if (!isFlatView(state) || !state.flatFrameView) return state;
		const cam = flatGateCamera(state, frameViewOf(state));
		return { ...state, drawingZoom: cam.zoom, drawingPan: cam.pan };
	}
	const { w, h } = state.viewportSize;
	if (state.format && w > 0 && h > 0) {
		// The flat view frames through DRAW's camera: in CINEMA state.camera is the preset's.
		const cameraZ = isFlatView(state) ? flatViewCamera(state).z : state.camera.z;
		const fit = fitViewToRect(frameInView(state.format, cameraZ, state.isAnimationMode), w, h);
		return { ...state, drawingZoom: fit.zoom, drawingPan: fit.pan };
	}
	return { ...state, drawingZoom: 1, drawingPan: { x: 0, y: 0 } };
}

export function setFormat(state: AppState, action: Extract<Action, { type: 'SET_FORMAT' }>): AppState {
	// View state, outside undo; a user choice that is saved, so it dirties the project.
	return { ...state, format: action.payload, isDirty: true };
}

// The end of a Formato handles gesture: the frame is already `after` (the drag previewed it with SET_FORMAT);
// this pushes ONE undo step that carries before/after. The step's document fields are the current ones, so undoing it
// only moves the frame (history.ts). A gesture that changed nothing pushes nothing.
export function commitFormatEdit(state: AppState, action: Extract<Action, { type: 'COMMIT_FORMAT_EDIT' }>): AppState {
	const { before, after } = action.payload;
	if (sameFormat(before, after)) return state;
	const step = { ...createSnapshot(state), formatChange: { before, after, mode: state.mode } };
	const { history, index } = pushHistory(state.history, state.historyIndex, step);
	return { ...state, format: after, history, historyIndex: index, isDirty: true };
}

export function setViewportSize(state: AppState, action: Extract<Action, { type: 'SET_VIEWPORT_SIZE' }>): AppState {
	if (state.viewportSize.w === action.payload.w && state.viewportSize.h === action.payload.h) return state;
	return { ...state, viewportSize: action.payload };
}

export function completeFitToView(state: AppState): AppState {
	return { ...state, shouldFitToView: false };
}

export function toggleGrid(state: AppState): AppState {
	const newValue = !state.gridEnabled;
	try { window.localStorage.setItem('diorame-grid-enabled', String(newValue)); } catch (_) { /* private mode */ }
	return { ...state, gridEnabled: newValue };
}
