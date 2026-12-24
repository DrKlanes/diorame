import { fitViewToRect, frameInView, toFramePlane, type Rect } from './formatFrame';
import { isFlatView, flatViewCamera } from './flatView';
import type { AppState } from '../types/strataTypes';

// Formato in CINEMA's 3D presets. The canvas itself is sized to a gate, and the gate IS the frame where DRAW and Plana draw it on screen (same
// format.rect, zoom and pan), so it can be moved, resized with the handles and fitted to the view like there. The scene
// stays registered to the whole stage: the projection is centre + world·scale + viewPan, and renderFrame adds the shift
// below to viewPan, so a gate off centre crops that part of the full view instead of re-centring it. Live view, FX and
// every CINEMA export render the same picture by construction, and the FX only run on the frame's pixels. DRAW never
// gets a gate.
//
// Plana (Moisés: the frame «anclado», as in the presets): the same gate, placed with DRAW's view kept in
// `flatFrameView`, while drawingZoom / drawingPan become Plana's own camera — relative to the gate's centre, so the
// navigation handlers work unchanged on the gate canvas and renderFrame adds no shift. Zoom and drag move the picture
// inside a fixed frame; leaving Plana gives DRAW its view back (state/drawView.ts). The exports read what the camera
// shows in the frame as a frame of the drawing (`flatExportState`), so every Plana export path works as before.
//
// DRAW and CINEMA have a view each (state/cinema.ts: setMode). CINEMA's opens as DRAW's, which may not show the frame
// whole (zoomed in on a detail, panned away): the frame is then placed with a fitted one, `gateView`.

type View = { zoom: number; pan: { x: number; y: number } };
type GateState = Pick<AppState, 'mode' | 'cinematicType' | 'format' | 'drawingZoom' | 'drawingPan' | 'currentLayerIndex' | 'isAnimationMode'>
	& { flatFrameView?: AppState['flatFrameView']; gateView?: AppState['gateView'] };

/** The gate applies in CINEMA with a frame: the 3D presets always, Plana once it holds DRAW's view. */
export const formatGateApplies = (state: Pick<AppState, 'mode' | 'cinematicType' | 'format'> & { flatFrameView?: AppState['flatFrameView'] }): boolean =>
	state.mode === 'cinematic' && !!state.format && (!isFlatView(state) || !!state.flatFrameView);

/** The view that places the frame on screen: `gateView` when CINEMA needed one, else DRAW's (kept in Plana; drawingZoom /
 *  drawingPan elsewhere). */
export function frameViewOf(state: GateState): View {
	if (state.gateView) return state.gateView;
	if (isFlatView(state) && state.flatFrameView) return state.flatFrameView;
	return { zoom: state.drawingZoom || 1, pan: state.drawingPan || { x: 0, y: 0 } };
}

/** The frame on screen relative to the stage centre, in logical px: exactly where drawFormatFrame puts it in DRAW. */
export function frameOnStage(state: GateState): Rect | null {
	if (!state.format) return null;
	const r = frameInView(state.format, flatViewCamera(state).z, state.isAnimationMode);
	const { zoom: z, pan } = frameViewOf(state);
	return { x: r.x * z + pan.x, y: r.y * z + pan.y, w: r.w * z, h: r.h * z };
}

/** What renderFrame adds to viewPan so the gate shows its part of the full view (the stage centre minus the frame's), or
 *  null. 3D presets only: Plana's camera is already relative to the gate. */
export function formatGateShift(state: GateState): { x: number; y: number } | null {
	const f = formatGateApplies(state) && !isFlatView(state) ? frameOnStage(state) : null;
	return f ? { x: -(f.x + f.w / 2), y: -(f.y + f.h / 2) } : null;
}

/** Plana's camera that shows in the gate exactly what `view` shows in the frame (entering Plana, «Centrar vista»). */
export function flatGateCamera(state: GateState, view: View): View {
	const f = frameOnStage({ ...state, gateView: view })!;
	return { zoom: view.zoom, pan: { x: view.pan.x - (f.x + f.w / 2), y: view.pan.y - (f.y + f.h / 2) } };
}

/** `view`, or the fit that brings the frame whole inside the stage when it is not (gateStageFit). */
export function stageFitView(state: GateState, view: View, stage: { w: number; h: number }): View {
	const f = frameOnStage({ ...state, gateView: view });
	if (!f || !state.format) return view;
	const x = stage.w / 2 + f.x, y = stage.h / 2 + f.y;
	if (x >= 0 && y >= 0 && x + f.w <= stage.w && y + f.h <= stage.h) return view;
	return fitViewToRect(frameInView(state.format, flatViewCamera(state).z, state.isAnimationMode), stage.w, stage.h);
}

/**
 * The state every Plana export reads: what the camera shows inside the frame becomes the frame (in the drawing's
 * plane), and the gate is off, so the PNG and the video frame it exactly as before. Any other state comes back as it is.
 */
export function flatExportState<S extends GateState>(state: S): S {
	if (!isFlatView(state) || !state.flatFrameView || !state.format) return state;
	const f = frameOnStage(state)!;
	const z = state.drawingZoom || 1;
	const p = state.drawingPan || { x: 0, y: 0 };
	const seen = { x: (-f.w / 2 - p.x) / z, y: (-f.h / 2 - p.y) / z, w: f.w / z, h: f.h / z };
	return { ...state, flatFrameView: null, gateView: null, format: { ...state.format, rect: toFramePlane(seen, flatViewCamera(state).z, state.isAnimationMode) } };
}

/**
 * The view that brings the frame inside the stage (the «Ajustar a la vista» / «Centrar vista» fit), or null when the
 * gate does not apply or the frame is already whole on the stage. DRAW's zoom and pan are navigation: zoomed in to draw a
 * detail, the frame can be larger than the screen or off it, and in 3D that would be a huge canvas or no picture at all.
 */
export function gateStageFit(state: GateState, stage: { w: number; h: number }): { zoom: number; pan: { x: number; y: number } } | null {
	const g = formatGateOf(state, stage);
	if (!g || !state.format || (g.x >= 0 && g.y >= 0 && g.x + g.w <= stage.w && g.y + g.h <= stage.h)) return null;
	return fitViewToRect(frameInView(state.format, flatViewCamera(state).z, state.isAnimationMode), stage.w, stage.h);
}

/** A camera inside a gate `k` times as large, showing the same picture. */
export const scaleView = (view: View, k: number): View => ({ zoom: view.zoom * k, pan: { x: view.pan.x * k, y: view.pan.y * k } });

/**
 * The stage changed size with the gate on it (a tablet turned, a window resized): where the frame goes, placed again as on
 * entering, so turning back finds it where it was. In Plana also its camera, scaled with the frame: the picture in it
 * stays. Null when nothing moves.
 */
export function gateOnNewStage(state: GateState, stage: { w: number; h: number }): { gateView: View | null; camera: View | null } | null {
	const free = { ...state, gateView: null };
	const gateView = gateStageFit(free, stage);
	if (!formatGateApplies(state) || (!gateView && !state.gateView)) return null;
	const camera = isFlatView(state)
		? scaleView({ zoom: state.drawingZoom, pan: state.drawingPan }, frameViewOf({ ...state, gateView }).zoom / frameViewOf(state).zoom)
		: null;
	return { gateView, camera };
}

/**
 * Where CINEMA's lens distortion is centred with the gate: the frame's centre, in the projection's pre-zoom
 * plane (the one `transformPoint` distorts). The render shifts the scene by `formatGateShift`, so the frame's centre is
 * the point that shift brings to the canvas centre. Null without a gate: the camera axis, as always.
 */
export function formatDistortOrigin(state: GateState, viewZoom: number): { x: number; y: number } | null {
	const s = formatGateShift(state);
	return s && viewZoom ? { x: -s.x / viewZoom, y: -s.y / viewZoom } : null;
}

/** The stage the gate sits in (the canvas container's parent, useFormatGate's reference), in CSS px of the page, or null. */
export function gateStage(): DOMRect | null {
	const stage = document.querySelector('canvas[data-drawing-canvas]')?.parentElement?.parentElement;
	return stage ? stage.getBoundingClientRect() : null;
}

/** The gate of a state in a `stage`-sized parent (CSS px, whole pixels; it may reach outside the stage), or null. */
export function formatGateOf(state: GateState, stage: { w: number; h: number }): Rect | null {
	const f = formatGateApplies(state) ? frameOnStage(state) : null;
	if (!f || !(stage.w > 0) || !(stage.h > 0)) return null;
	const w = Math.max(1, Math.round(f.w));
	const h = Math.max(1, Math.round(f.h));
	return { x: Math.round(stage.w / 2 + f.x + f.w / 2 - w / 2), y: Math.round(stage.h / 2 + f.y + f.h / 2 - h / 2), w, h };
}
