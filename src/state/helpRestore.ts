import { CINEMA_VIEW_DEFAULTS } from '../constants/cinemaView';
import { writeBrushSmoothing } from '../constants/brushSmoothing';
import { writeEraser } from '../constants/eraser';
import { asChosen } from '../utils/layerSwitches';
import { writeQuickShapeEnabled, writeQuickShapePerfect } from '../constants/quickShape';
import type { AppState, BrushMode } from '../types/strataTypes';
import type { Action } from '../types/strataActions';
import { initCinemaView, turnMode } from './cinema';

/** The help's steps are tried on the drawing itself: when they are over, everything is again as it was, with its history, its view, its frame and
 *  whether it was saved. Only the mode is the one on screen, or the one asked for. */
export function helpRestore(state: AppState, action: Extract<Action, { type: 'HELP_RESTORE' }>): AppState {
	const { mode = state.mode } = action.payload, before = asChosen(action.payload.before);
	// The switches this browser remembers were written as they were turned.
	if (state.quickShapeEnabled !== before.quickShapeEnabled) writeQuickShapeEnabled(before.quickShapeEnabled);
	if (state.quickShapePerfect !== before.quickShapePerfect) writeQuickShapePerfect(before.quickShapePerfect);
	for (const line of Object.keys(before.brushSmoothing) as BrushMode[]) if (state.brushSmoothing[line] !== before.brushSmoothing[line]) writeBrushSmoothing(line, before.brushSmoothing[line]);
	if (state.eraser !== before.eraser) writeEraser(before.eraser);

	const back = { ...turnMode(before, mode), viewportSize: state.viewportSize, isDrawing: false };
	if (mode !== 'cinematic') return back;
	// The camera goes on from where it is; and a drawing that had never been in CINEMA enters it as any other.
	const inCinema = state.mode === mode ? { ...back, camera: state.camera } : back;
	return initCinemaView(inCinema, { type: 'INIT_CINEMA_VIEW', payload: CINEMA_VIEW_DEFAULTS });
}
