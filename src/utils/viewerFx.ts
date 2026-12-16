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
	/** Light depth of field with the focus travelling through the layers (utils/viewerDof.ts). The strength is the viewer's. */
	dof: true | null;
};

export const NO_VIEWER_FX: ViewerFx = { grunge: null, particles: null, wiggle: null, dof: null };

/** Which of the three play. The viewer starts with the drawing's own and lets whoever looks change them (v3.31.34). */
export type ViewerFxPick = { grunge: boolean; particles: boolean; wiggle: boolean; dof: boolean };
export const NO_FX_PICK: ViewerFxPick = { grunge: false, particles: false, wiggle: false, dof: false };
type FxSource = Pick<AppState, 'fxMasterEnabled' | 'postProcessing' | 'postProcessingEnabled'>;

/** The drawing's own choice: what its FX panel has on (master switch included). */
export function viewerFxPickOf(state: FxSource): ViewerFxPick {
	if (!state.fxMasterEnabled) return NO_FX_PICK;
	const on = state.postProcessingEnabled, p = state.postProcessing;
	// Particles at intensity 0: the editor draws none either.
	return { grunge: on.grunge === true, particles: on.particles === true && Number.isFinite(p.particles) && p.particles > 0.01, wiggle: on.wiggle === true, dof: on.dof === true };
}

/** The FX of a choice, with the drawing's values where it has usable ones. */
export function viewerFxWith(state: FxSource, pick: ViewerFxPick): ViewerFx {
	const p = state.postProcessing;
	return {
		grunge: pick.grunge ? p.grungeIntensity ?? 0.5 : null,
		// Values from a file: a negative size makes arc() throw on every frame, and the picture would stay blank.
		particles: pick.particles ? {
			intensity: Number.isFinite(p.particles) && p.particles > 0.01 ? Math.min(1, p.particles) : 0.5,
			type: p.particleType === 'circle' || p.particleType === 'square' ? p.particleType : 'stroke',
			size: typeof p.particleSize === 'number' && Number.isFinite(p.particleSize) && p.particleSize > 0 ? Math.min(10, p.particleSize) : 1,
		} : null,
		wiggle: pick.wiggle ? p.wiggle : null,
		dof: pick.dof ? true : null,
	};
}

/** What the drawing itself plays. */
export const viewerFxOf = (state: FxSource): ViewerFx => viewerFxWith(state, viewerFxPickOf(state));

export const hasViewerFx = (fx: ViewerFx): boolean => fx.grunge !== null || fx.particles !== null || fx.wiggle !== null || fx.dof !== null;
