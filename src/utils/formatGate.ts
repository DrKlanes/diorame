import { aspectOf, type Rect } from './formatFrame';
import { isFlatView } from './flatView';
import type { AppState } from '../types/strataTypes';

// Formato in CINEMA's 3D presets (v3.29.10, docs/cinema-video-proposal.md P2): the canvas itself is sized to a gate with
// the frame's proportion, centred in the stage and as large as it fits. Live view, FX and every CINEMA export then render
// the same picture by construction (the projection is centre + world·scale: a smaller canvas crops, it does not rescale).
// The flat view keeps its world frame (drawn by the pipeline), DRAW never gets a gate.

/** The gate applies in CINEMA with a frame, except in the flat view. */
export const formatGateApplies = (state: Pick<AppState, 'mode' | 'cinematicType' | 'format'>): boolean =>
	state.mode === 'cinematic' && !isFlatView(state) && !!state.format;

/** The largest rectangle with aspect `aspect` (w / h) centred in a `w`×`h` stage, in whole CSS px. */
export function formatGate(w: number, h: number, aspect: number): Rect {
	if (!(w > 0) || !(h > 0) || !(aspect > 0)) return { x: 0, y: 0, w: Math.max(0, w), h: Math.max(0, h) };
	const gw = Math.max(1, Math.min(w, Math.round(w / aspect <= h ? w : h * aspect)));
	const gh = Math.max(1, Math.min(h, Math.round(gw / aspect)));
	return { x: Math.floor((w - gw) / 2), y: Math.floor((h - gh) / 2), w: gw, h: gh };
}

/** The gate of a state in a stage, or null when it does not apply. */
export const formatGateOf = (state: Pick<AppState, 'mode' | 'cinematicType' | 'format'>, stage: { w: number; h: number }): Rect | null =>
	(formatGateApplies(state) && state.format ? formatGate(stage.w, stage.h, aspectOf(state.format)) : null);
