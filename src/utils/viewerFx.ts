import type { AppState } from '../types/strataTypes';

/**
 * The FX the diorama viewer plays over its baked layers (v3.31.30): the ones that need no layer rasterized again and at
 * most one full-screen pass per frame (cost on a phone's GPU: not measured yet, docs/mobile-parallax-investigacion.md §14). They are the drawing's own (what its FX panel holds, master switch included): the artist sets the look in
 * CINEMA, and the viewer only offers to turn them off. Everything else in the panel is left out: fog (Moisés: no haze),
 * what needs a full-screen pass per layer (glow, DoF, chroma) and the looks with their own engine (Super Riso, pixel art).
 */
export type ViewerFx = {
	/** Grunge overlay: the drawing's intensity, 0–1 (the viewer draws it at CINEMA's lightest level whatever it is). */
	grunge: number | null;
	particles: { intensity: number; type: 'circle' | 'square' | 'stroke'; size: number } | null;
	/** Stop-motion wiggle, per layer here (the editor moves each stroke): the drawing's amount, 0–1 (the viewer plays it
	 *  at CINEMA's middle level whatever it is). */
	wiggle: number | null;
};

export const NO_VIEWER_FX: ViewerFx = { grunge: null, particles: null, wiggle: null };

export function viewerFxOf(state: Pick<AppState, 'fxMasterEnabled' | 'postProcessing' | 'postProcessingEnabled'>): ViewerFx {
	if (!state.fxMasterEnabled) return NO_VIEWER_FX;
	const on = state.postProcessingEnabled, p = state.postProcessing;
	return {
		grunge: on.grunge === true ? p.grungeIntensity ?? 0.5 : null,
		// Values from a file: a negative size makes arc() throw on every frame, and the picture would stay blank.
		particles: on.particles === true && Number.isFinite(p.particles) && p.particles > 0.01 ? {
			intensity: Math.min(1, p.particles),
			type: p.particleType === 'circle' || p.particleType === 'square' ? p.particleType : 'stroke',
			size: typeof p.particleSize === 'number' && Number.isFinite(p.particleSize) && p.particleSize > 0 ? Math.min(10, p.particleSize) : 1,
		} : null,
		wiggle: on.wiggle === true ? p.wiggle : null,
	};
}

export const hasViewerFx = (fx: ViewerFx): boolean => fx.grunge !== null || fx.particles !== null || fx.wiggle !== null;
