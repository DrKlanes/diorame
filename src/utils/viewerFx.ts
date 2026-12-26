import type { AppState } from '../types/strataTypes';
import type { TablePick } from './tablePick';

/**
 * The FX the diorama viewer plays over its baked layers: the ones that need no layer rasterized again and at
 * most one full-screen pass per frame (cost on a phone's GPU: not measured yet, docs/mobile-parallax-investigacion.md §14). They are the drawing's own (what its FX panel holds, master switch included): the artist sets the look in
 * CINEMA, and the viewer only offers to turn them off. Everything else in the panel is left out: fog (Moisés: no haze),
 * what needs a full-screen pass per layer (glow, DoF, chroma) and the looks with their own engine (Super Riso, pixel art).
 * The vignette costs no pass of its own: it is a still layer over the window (viewer/DioramaViewer.tsx).
 */
export type ViewerFx = {
	/** Grunge overlay: the drawing's intensity, 0–1 (the viewer draws it at CINEMA's lightest level whatever it is). */
	grunge: number | null;
	particles: { intensity: number; type: 'circle' | 'square' | 'stroke'; size: number } | null;
	/** Stop-motion wiggle, per layer here (the editor moves each stroke): the drawing's amount, 0–1 (the viewer plays it
	 *  at CINEMA's middle level whatever it is). */
	wiggle: number | null;
	/** «Tinta viva», in the poses the table walks in and with the drawing's strength and mark (viewer/viewerInk.ts). */
	ink: boolean;
	/** Vignette: the drawing's amount, never under the panel's middle one (CINEMA's colour and strength, in the shape of the window). */
	vignette: number | null;
};

export const NO_VIEWER_FX: ViewerFx = { grunge: null, particles: null, wiggle: null, ink: false, vignette: null };

/** Which of them play. The viewer starts with viewerFxToOpen's and lets whoever looks change them. */
export type ViewerFxPick = { grunge: boolean; particles: boolean; wiggle: boolean; ink: boolean; vignette: boolean };
export const NO_FX_PICK: ViewerFxPick = { grunge: false, particles: false, wiggle: false, ink: false, vignette: false };
// What a guest opens with: the vignette waits to be asked for, so the links already shared look as they did.
const GUEST_FX_PICK = { grunge: true, particles: true, wiggle: true, vignette: false };
type FxSource = Pick<AppState, 'fxMasterEnabled' | 'postProcessing' | 'postProcessingEnabled'>;

/** The drawing's own choice: what its FX panel has on (master switch included). */
export function viewerFxPickOf(state: FxSource): ViewerFxPick {
	if (!state.fxMasterEnabled) return NO_FX_PICK;
	const on = state.postProcessingEnabled, p = state.postProcessing;
	// Particles at intensity 0: the editor draws none either.
	return { grunge: on.grunge === true, particles: on.particles === true && Number.isFinite(p.particles) && p.particles > 0.01, wiggle: on.wiggle === true, ink: on.livingInk === true, vignette: on.vignette === true && Number.isFinite(p.vignette) && p.vignette > 0.01 };
}

const movingOf = (p: TablePick, ink: boolean): ViewerFxPick => ({ grunge: p.grunge, particles: p.particles, wiggle: p.wiggle, ink: p.ink ?? ink, vignette: false });

/** The FX a drawing opens with. `guest`: on a phone or a tablet, not from its own editor (a link, a file, the example): the
 *  three that move or weather it, whatever the drawing has on (Moisés: it catches the eye). `calm`: the system asks
 *  for less motion. The vignette always opens off. `sent`: what a computer chose for the table: the
 *  viewer is its preview. `left`: how this drawing was left here before the page was reloaded: as it was, whatever else.
 *  «Tinta viva» is the drawing's own for a guest too (Moisés, 26 Dec 2026). */
export const viewerFxToOpen = (own: ViewerFxPick | null, on: { guest: boolean; calm: boolean; sent?: TablePick | null; left?: TablePick | null }): ViewerFxPick => {
	const ink = !on.calm && own?.ink === true;
	return on.left ? movingOf(on.left, ink) : on.calm ? NO_FX_PICK : on.sent ? movingOf(on.sent, ink) : on.guest ? { ...GUEST_FX_PICK, ink } : own ? { ...own, vignette: false } : NO_FX_PICK;
};

/** The FX of a choice, with the drawing's values where it has usable ones. */
export function viewerFxWith(state: FxSource, pick: ViewerFxPick): ViewerFx {
	const p = state.postProcessing;
	// Turned on here, off in the drawing: the strength it holds was never looked at (the example's 10 % is not seen), so at
	// least the panel's middle one.
	const own = viewerFxPickOf(state), least = own.particles ? 0 : 0.5;
	return {
		grunge: pick.grunge ? p.grungeIntensity ?? 0.5 : null,
		// Values from a file: a negative size makes arc() throw on every frame, and the picture would stay blank.
		particles: pick.particles ? {
			intensity: Number.isFinite(p.particles) && p.particles > 0.01 ? Math.max(least, Math.min(1, p.particles)) : 0.5,
			type: p.particleType === 'circle' || p.particleType === 'square' ? p.particleType : 'stroke',
			size: typeof p.particleSize === 'number' && Number.isFinite(p.particleSize) && p.particleSize > 0 ? Math.min(10, p.particleSize) : 1,
		} : null,
		wiggle: pick.wiggle ? p.wiggle : null,
		ink: pick.ink,
		// It only plays when asked for: at least the panel's middle amount, or nothing is seen to change (the example holds 10 %).
		vignette: pick.vignette ? Math.max(0.5, Math.min(1, Number(p.vignette) || 0)) : null,
	};
}

/** What the drawing itself plays. */
export const viewerFxOf = (state: FxSource): ViewerFx => viewerFxWith(state, viewerFxPickOf(state));

export const hasViewerFx = (fx: ViewerFx): boolean => fx.grunge !== null || fx.particles !== null || fx.wiggle !== null || fx.ink || fx.vignette !== null;
