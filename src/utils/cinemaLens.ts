// The long lenses of CINEMA (300 to 600 mm): how far the camera travels with them, and the lens fog and DoF read. Pure.
import { FOCAL_MM_RANGE, LONG_LENS_FL, VIEW_ZOOM_RANGE } from '../constants/cinemaView';

/** How many times farther the camera has to travel with this lens to change the framing as much as at 300 mm. */
export const distanceReach = (focalLength: number): number => Math.max(1, focalLength / LONG_LENS_FL);

/** The limits of the camera's distance (viewZoomOffset) for a lens: slider, pinch, wheel and the gestures of Órbita. */
export const distanceRange = (focalLength: number): { min: number; max: number } => {
	const reach = distanceReach(focalLength);
	return { min: Math.round(VIEW_ZOOM_RANGE.min * reach), max: Math.round(VIEW_ZOOM_RANGE.max * reach) };
};

export const clampDistance = (offset: number, focalLength: number): number => {
	const { min, max } = distanceRange(focalLength);
	return Math.min(Math.max(offset, min), max);
};

/**
 * The lens for fog and DoF. Both grow with the focal length, and past 300 mm they would swallow the scene (half fog at
 * 600 mm turns it almost white): from there they stay as at 300. The Zoom preset sweeps the lens by itself up to
 * 2500 mm and keeps its look.
 */
export const effectsFocalLength = (focalLength: number, cinematicType: string): number =>
	cinematicType === 'zoom' ? focalLength : Math.min(focalLength, LONG_LENS_FL);

/**
 * How far a layer is for the fog. `travel`: the camera's distance (viewZoomOffset) if the layer moves with it, 0 if it is
 * pinned. What the camera backs off past the limit of a 300 mm lens frames the scene and adds no fog. Storytelling takes the
 * distance out of its camera (canvas/cinemaDistance.ts, distanceIsSeen): there is nothing to take off again.
 */
export const fogDepth = (focalLength: number, cinematicType: string, layerDepth: number, travel: number): number =>
	effectsFocalLength(focalLength, cinematicType) + layerDepth + (cinematicType === 'storytelling' ? 0 : Math.min(0, travel - VIEW_ZOOM_RANGE.min));

const LOG_SPAN = Math.log(FOCAL_MM_RANGE.max / FOCAL_MM_RANGE.min);

// More steps than this and some fall on the mm they came from, where an arrow key would stay stuck.
export const LENS_SLIDER_STEPS = 90;

/** The slider of the lens, 0 to LENS_SLIDER_STEPS, by proportion and not by mm, as on a real zoom ring: the short lenses keep their precision. */
export const mmToSlider = (mm: number): number =>
	Math.min(Math.max((Math.log(Math.max(mm, 1) / FOCAL_MM_RANGE.min) / LOG_SPAN) * LENS_SLIDER_STEPS, 0), LENS_SLIDER_STEPS);

/** The step nearest to a lens photographers name (and to 240, the one a new drawing opens with) lands on it exactly. */
export const NAMED_LENSES: readonly number[] = [24, 28, 35, 50, 85, 100, 135, 200, 240, 300, 400, 500, 600];
const NAMED_STEPS = new Map(NAMED_LENSES.map(mm => [Math.round(mmToSlider(mm)), mm]));

export const sliderToMm = (position: number): number =>
	NAMED_STEPS.get(position) ?? Math.round(FOCAL_MM_RANGE.min * Math.exp((position / LENS_SLIDER_STEPS) * LOG_SPAN));
