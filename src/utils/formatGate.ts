import { fitViewToRect, frameInView, type Rect } from './formatFrame';
import { isFlatView, flatViewCamera } from './flatView';
import type { AppState } from '../types/strataTypes';

// Formato in CINEMA's 3D presets. v3.29.10: the canvas itself is sized to a gate with the frame's proportion, centred in
// the stage. v3.29.17 (Moisés: «como en Dibujar»): the gate IS the frame where DRAW and Plana draw it on screen (same
// format.rect, zoom and pan), so it can be moved, resized with the handles and fitted to the view like there. The scene
// stays registered to the whole stage: the projection is centre + world·scale + viewPan, and renderFrame adds the shift
// below to viewPan, so a gate off centre crops that part of the full view instead of re-centring it. Live view, FX and
// every CINEMA export render the same picture by construction, and the FX only run on the frame's pixels. DRAW never
// gets a gate; the flat view keeps its world frame (drawn by the pipeline).

type GateState = Pick<AppState, 'mode' | 'cinematicType' | 'format' | 'drawingZoom' | 'drawingPan' | 'currentLayerIndex' | 'isAnimationMode'>;

/** The gate applies in CINEMA with a frame, except in the flat view. */
export const formatGateApplies = (state: Pick<AppState, 'mode' | 'cinematicType' | 'format'>): boolean =>
	state.mode === 'cinematic' && !isFlatView(state) && !!state.format;

/** The frame on screen relative to the stage centre, in logical px: exactly where drawFormatFrame puts it in DRAW / Plana. */
export function frameOnStage(state: GateState): Rect | null {
	if (!state.format) return null;
	const r = frameInView(state.format, flatViewCamera(state).z, state.isAnimationMode);
	const z = state.drawingZoom || 1;
	const pan = state.drawingPan || { x: 0, y: 0 };
	return { x: r.x * z + pan.x, y: r.y * z + pan.y, w: r.w * z, h: r.h * z };
}

/** What renderFrame adds to viewPan so the gate shows its part of the full view (the stage centre minus the frame's), or null. */
export function formatGateShift(state: GateState): { x: number; y: number } | null {
	const f = formatGateApplies(state) ? frameOnStage(state) : null;
	return f ? { x: -(f.x + f.w / 2), y: -(f.y + f.h / 2) } : null;
}

/**
 * The DRAW view that brings the frame inside the stage (the «Ajustar a la vista» / «Centrar vista» fit), or null when the
 * gate does not apply or the frame is already whole on the stage. DRAW's zoom and pan are navigation: zoomed in to draw a
 * detail, the frame can be larger than the screen or off it, and in 3D that would be a huge canvas or no picture at all.
 */
export function gateStageFit(state: GateState, stage: { w: number; h: number }): { zoom: number; pan: { x: number; y: number } } | null {
	const g = formatGateOf(state, stage);
	if (!g || !state.format || (g.x >= 0 && g.y >= 0 && g.x + g.w <= stage.w && g.y + g.h <= stage.h)) return null;
	return fitViewToRect(frameInView(state.format, flatViewCamera(state).z, state.isAnimationMode), stage.w, stage.h);
}

/**
 * Where CINEMA's lens distortion is centred with the gate (v3.29.20): the frame's centre, in the projection's pre-zoom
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
