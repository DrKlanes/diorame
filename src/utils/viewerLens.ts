import { VIEWER_OPEN_MM } from '../constants/viewerScenes';
import { mmToFl } from './cinematic';
import type { CinematicType } from '../types/strataTypes';

/**
 * The lens the diorama viewer opens a drawing with (v3.31.27, Moisés: a drawing opened at the 115 mm its CINEMA slider
 * held, nothing like what was on screen). The CINEMA slider only describes what is seen in some views: the camera
 * presets move the camera or sweep the lens themselves. So: Orbit, Arc, Crane and Truck open with the project's own
 * (CINEMA draws them with it, and the viewer opens on their window); everything else with the viewer's, 450 mm since
 * v3.31.56 (before, DRAW and «Plana» came in at the 600 mm end of the slider, the other presets at 240). The viewer
 * clamps the result to its own range, and its slider changes it from there.
 */
export function viewerLens(view: { drawing: boolean; cinematicType: CinematicType; focalLength: number }): number {
	if (!view.drawing && (view.cinematicType === 'orbit' || view.cinematicType === 'arc' || view.cinematicType === 'crane' || view.cinematicType === 'truck')) return view.focalLength;
	return mmToFl(VIEWER_OPEN_MM);
}
