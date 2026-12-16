// The pose of CINEMA's Órbita camera as a project keeps it (v3.31.36). The live pose is a ref of StrataCanvas that the
// gestures write and the render loop smooths (cinematicCamera.ts); until now nothing saved it, so a drawing opened with
// the pose of the session, or the resting one, whatever it was saved with. Pure, except the stage holder at the end.
import { frameOnStage } from './formatGate';
import type { AppState, OrbitView } from '../types/strataTypes';

/** Where Órbita starts: seen from the front, a little from above (StrataCanvas's orbitRef). */
export const ORBIT_REST: OrbitView = { azimuth: 0, elevation: 0.2, panX: 0, panY: 0 };
/** The camera's distance to the centre it turns around (cinematicCamera.ts). */
export const ORBIT_DISTANCE = 1200;

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** A pose read from a file: whole and finite, or null. */
export function sanitizeOrbitView(raw: unknown): OrbitView | null {
	const r = raw as Partial<OrbitView> | null;
	return r && typeof r === 'object' && finite(r.azimuth) && finite(r.elevation) && finite(r.panX) && finite(r.panY)
		? { azimuth: r.azimuth, elevation: r.elevation, panX: r.panX, panY: r.panY } : null;
}

export const sameOrbitView = (a: OrbitView, b: OrbitView): boolean =>
	a.azimuth === b.azimuth && a.elevation === b.elevation && a.panX === b.panX && a.panY === b.panY;

/**
 * Where the pose puts the camera, as cinematicCamera.ts does: on a sphere around the point of interest (or the origin)
 * at `centerZ`, shifted by the pan. Órbita never turns the picture: it only moves the camera.
 */
export function orbitCamera(view: OrbitView, poi: { x: number; y: number } | null, centerZ: number): { x: number; y: number; z: number } {
	const ce = Math.cos(view.elevation);
	return {
		x: (poi ? poi.x : 0) + ORBIT_DISTANCE * Math.sin(view.azimuth) * ce + view.panX,
		y: (poi ? poi.y : 0) + ORBIT_DISTANCE * Math.sin(view.elevation) + view.panY,
		z: centerZ + ORBIT_DISTANCE * Math.cos(view.azimuth) * ce,
	};
}

/**
 * What Órbita adds to every point it projects (transformPoint.ts): the picture pivots on the point of interest, so the
 * plane at its depth stays put while the camera moves. `pivotScale` is that plane's scale: focal / (focal + its distance
 * to the camera, zoom included).
 */
export function orbitPivotShift(cam: { x: number; y: number }, poi: { x: number; y: number } | null, pivotScale: number): { x: number; y: number } {
	return { x: (cam.x - (poi ? poi.x : 0)) * pivotScale, y: (cam.y - (poi ? poi.y : 0)) * pivotScale };
}

/** The part of the scene CINEMA showed: its size, and its centre from the stage's, in logical px (= projection units). */
export type CinemaWindow = { w: number; h: number; x: number; y: number };

/** The window a file carries, or null (x / y missing: centred). */
export function sanitizeCinemaStage(raw: unknown): CinemaWindow | null {
	const r = raw as Partial<Record<keyof CinemaWindow, unknown>> | null;
	return r && typeof r === 'object' && finite(r.w) && finite(r.h) && r.w >= 50 && r.h >= 50
		? { w: r.w, h: r.h, x: finite(r.x) ? r.x : 0, y: finite(r.y) ? r.y : 0 } : null;
}

// The size of the stage on this device, in logical px: what CINEMA shows of the scene (its projection is the stage
// centre + world × scale). A fact of the device, not of the drawing: it is not state, it is stamped on what is saved so
// the diorama viewer can open on the same window (bakeLayers.ts). StrataCanvas keeps it; null outside the app (tests).
let stage: { w: number; h: number } | null = null;
export const setCinemaStage = (w: number, h: number): void => { stage = w >= 50 && h >= 50 ? { w, h } : null; };

type WindowState = Pick<AppState, 'mode' | 'cinematicType' | 'format' | 'otherFormat' | 'drawingZoom' | 'drawingPan' | 'currentLayerIndex' | 'isAnimationMode'>;
/**
 * The window to stamp on what is saved: CINEMA's Formato frame where its gate sits on the stage (formatGate.ts), or the
 * whole stage. null outside the app.
 */
export function cinemaWindow(state: WindowState): CinemaWindow | null {
	if (!stage) return null;
	const format = state.mode === 'drawing' ? state.otherFormat : state.format;
	const f = format ? frameOnStage({ ...state, mode: 'cinematic', format }) : null;
	return f ? { w: f.w, h: f.h, x: f.x + f.w / 2, y: f.y + f.h / 2 } : { w: stage.w, h: stage.h, x: 0, y: 0 };
}
