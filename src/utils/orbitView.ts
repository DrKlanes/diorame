// The pose of CINEMA's Órbita camera as a project keeps it. The live pose is a ref of StrataCanvas that the
// gestures write and the render loop smooths (cinematicCamera.ts); until now nothing saved it, so a drawing opened with
// the pose of the session, or the resting one, whatever it was saved with. Pure, except the stage holder at the end.
import { frameOnStage, stageFitView } from './formatGate';
import { toFramePlane, type Rect } from './formatFrame';
import { flatViewCamera } from './flatView';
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

/**
 * The part of the scene CINEMA showed: its size, and its centre from the stage's, in logical px (= projection units).
 * `live`, saved with CINEMA on screen (not while drawing); `seen`, saved in «Plana», the rectangle of the
 * drawing its camera showed there, in the frame's plane.
 */
export type CinemaWindow = { w: number; h: number; x: number; y: number; live?: boolean; seen?: Rect | null };

/**
 * How the viewer frames a drawing left in any other 3D preset: they all move around, or fly from, the camera
 * that looks at the scene head-on (cinematicCamera.ts: Zoom stays on it; Arc, Crane and Truck swing around it), and from
 * there CINEMA draws stage centre + (world − camera) × scale, the viewer's own projection. So: that camera, and the
 * window CINEMA showed. The presets that fly through the layers have no framing of their own: they open on this one too.
 * Only for a drawing saved with CINEMA on screen (`live`): saved while drawing, its CINEMA view may be the first-view
 * defaults nobody has looked at, and the viewer opens on the ink as before.
 */
export function headOnFraming(rest: { x: number; y: number; z: number }, shown: CinemaWindow) {
	return { cam: rest, pin: { x: 0, y: 0 }, window: { x: shown.x - shown.w / 2, y: shown.y - shown.h / 2, w: shown.w, h: shown.h } };
}

/**
 * How the diorama viewer frames a drawing left in Órbita (bakeLayers.ts). CINEMA draws a point at stage centre +
 * (world − camera) × scale + the pivot's shift; the viewer lays a layer out at (world − camera) × scale, so the shift,
 * the same for every layer, moves the window instead: `window` is what CINEMA showed, in the viewer's projection (its
 * corner and size). A layer fixed in 3D takes neither camera nor shift in CINEMA: `pin` is what puts it back
 * (parallaxFrame.ts: layerCentreOf).
 */
export function orbitFraming(o: { view: OrbitView | null; poi: { x: number; y: number } | null; centerZ: number; focalLength: number; viewZoomOffset: number }, shown: CinemaWindow) {
	const cam = orbitCamera(o.view ?? ORBIT_REST, o.poi, o.centerZ);
	const pin = orbitPivotShift(cam, o.poi, o.focalLength / (o.focalLength + o.centerZ - (cam.z + o.viewZoomOffset)));
	return { cam, pin, window: { x: shown.x - pin.x - shown.w / 2, y: shown.y - pin.y - shown.h / 2, w: shown.w, h: shown.h } };
}

const sanitizeSeen = (raw: unknown): Rect | null => {
	const r = raw as Partial<Rect> | null;
	return r && typeof r === 'object' && finite(r.x) && finite(r.y) && finite(r.w) && finite(r.h) && r.w >= 1 && r.h >= 1
		&& Math.max(Math.abs(r.x), Math.abs(r.y), r.w, r.h) <= 1e6 ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
};

/** The window a file carries, or null (x / y missing: centred). No screen is this large: beyond STAGE_MAX it is not a window. */
const STAGE_MAX = 20000;
export function sanitizeCinemaStage(raw: unknown): CinemaWindow | null {
	const r = raw as Partial<Record<keyof CinemaWindow, unknown>> | null;
	return r && typeof r === 'object' && finite(r.w) && finite(r.h) && r.w >= 50 && r.h >= 50 && r.w <= STAGE_MAX && r.h <= STAGE_MAX
		&& (r.x === undefined || (finite(r.x) && Math.abs(r.x) <= STAGE_MAX)) && (r.y === undefined || (finite(r.y) && Math.abs(r.y) <= STAGE_MAX))
		? { w: r.w, h: r.h, x: finite(r.x) ? r.x : 0, y: finite(r.y) ? r.y : 0, ...(r.live === true ? { live: true } : {}), ...(sanitizeSeen(r.seen) ? { seen: sanitizeSeen(r.seen) } : {}) } : null;
}

// The size of the stage on this device, in logical px: what CINEMA shows of the scene (its projection is the stage
// centre + world × scale). A fact of the device, not of the drawing: it is not state, it is stamped on what is saved so
// the diorama viewer can open on the same window (bakeLayers.ts). StrataCanvas keeps it; null outside the app (tests).
let stage: { w: number; h: number } | null = null;
export const setCinemaStage = (w: number, h: number): void => { stage = w >= 50 && h >= 50 ? { w, h } : null; };

type WindowState = Pick<AppState, 'mode' | 'cinematicType' | 'format' | 'otherFormat' | 'drawingZoom' | 'drawingPan' | 'currentLayerIndex' | 'isAnimationMode'> & { otherView?: AppState['otherView']; flatFrameView?: AppState['flatFrameView']; gateView?: AppState['gateView'] };
/**
 * The window to stamp on what is saved: CINEMA's Formato frame where its gate sits on the stage (formatGate.ts), or the
 * whole stage. null outside the app. Saved while drawing, zoom and pan are DRAW's navigation, not the gate's place:
 * the window is the one CINEMA would open on (its own view if it has one, `otherView`, with the fit useFormatGate applies
 * on entering when the frame is not whole on the stage). In «Plana» zoom and pan are the camera itself: what it shows goes in `seen`, as flatExportState reads it
 * (the frame's part with a Formato gate, the stage's without).
 */
export function cinemaWindow(state: WindowState): CinemaWindow | null {
	if (!stage) return null;
	const flat = state.mode === 'cinematic' && state.cinematicType === 'flat';
	// Plana's gate only exists once it holds DRAW's view (formatGate.ts: formatGateApplies).
	const format = state.mode === 'drawing' ? state.otherFormat : flat && !state.flatFrameView ? null : state.format;
	const gate = { ...state, mode: 'cinematic' as const, format };
	const view = format && state.mode === 'drawing' ? stageFitView(gate, state.otherView ?? { zoom: state.drawingZoom || 1, pan: state.drawingPan || { x: 0, y: 0 } }, stage) : null;
	const f = format ? frameOnStage(view ? { ...gate, drawingZoom: view.zoom, drawingPan: view.pan } : gate) : null;
	const shown = f ? { w: f.w, h: f.h, x: f.x + f.w / 2, y: f.y + f.h / 2 } : { w: stage.w, h: stage.h, x: 0, y: 0 };
	if (!flat) return state.mode === 'cinematic' ? { ...shown, live: true } : shown;
	const z = state.drawingZoom || 1, p = state.drawingPan || { x: 0, y: 0 };
	return { ...shown, live: true, seen: toFramePlane({ x: (-shown.w / 2 - p.x) / z, y: (-shown.h / 2 - p.y) / z, w: shown.w / z, h: shown.h / z }, flatViewCamera(state).z, state.isAnimationMode) };
}
