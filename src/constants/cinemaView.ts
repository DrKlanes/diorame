import type { CinematicType } from '../types/strataTypes';

// First-view CINEMA framing: what a project gets for every view field it does not bring itself (a new project, or a
// file saved without it). Single source for the first CINEMA entry (ControlsV2), LOAD_PROJECT gaps and the save payload.
export const CINEMA_VIEW_DEFAULTS: {
	readonly focalLength: number;
	readonly viewZoomOffset: number;
	readonly layerSpacingFactor: number;
	readonly cinematicType: CinematicType;
} = {
	focalLength: 3840,
	viewZoomOffset: -2500,
	layerSpacingFactor: 1.0,
	cinematicType: 'forward',
};

// The lens slider of CINEMA, in mm.
export const FOCAL_MM_RANGE = { min: 24, max: 600 } as const;

// The lens (mm and focalLength units) up to which the camera's distance keeps its first range, and fog and DoF read
// the lens as it is. It was the slider's limit until v3.33.3: below it nothing changes.
export const LONG_LENS_MM = 300;
export const LONG_LENS_FL = 4800;

// The camera's distance (viewZoomOffset) with a lens of up to LONG_LENS_MM; utils/cinemaLens.ts gives it for any lens.
export const VIEW_ZOOM_RANGE = { min: -5000, max: 2000 } as const;
