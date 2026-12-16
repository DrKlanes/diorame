import { CINEMA_VIEW_DEFAULTS } from '../constants/cinemaView';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import type { CinematicType } from '../types/strataTypes';

/**
 * The lens the diorama viewer opens a drawing with (v3.31.27, Moisés: a drawing opened at the 115 mm its CINEMA slider
 * held, nothing like what was on screen). The CINEMA slider only describes what is seen in some views: the camera
 * presets move the camera or sweep the lens themselves. So: DRAW and «Plana» open with DRAW's lens (the flat view that
 * was on screen); Orbit with the project's own, and since v3.31.41 Arc, Crane and Truck too (CINEMA draws them with it,
 * and the viewer now opens on their window); any other preset with the first-view default (Zoom sweeps the lens itself). The viewer clamps the
 * result to its own range, and its slider changes it from there.
 */
export function viewerLens(view: { drawing: boolean; cinematicType: CinematicType; focalLength: number }): number {
	if (view.drawing || view.cinematicType === 'flat') return DRAW_FOCAL_LENGTH;
	if (view.cinematicType === 'orbit' || view.cinematicType === 'arc' || view.cinematicType === 'crane' || view.cinematicType === 'truck') return view.focalLength;
	return CINEMA_VIEW_DEFAULTS.focalLength;
}
