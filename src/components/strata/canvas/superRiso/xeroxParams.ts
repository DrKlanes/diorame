// Super Riso · Fotocopia — internal engine parameters and the panel → parameters mapping.
// Ported from the lab: XDEFAULTS (engine.studio.js), xBase() and xparams() (ui.src.html). Distances in mm of the sheet.
// The lab's fine-tuning has no sliders in Diorame: its values come from xBase(); only style overrides (state.fine)
// go on top, exactly as xparams() does.

import type { XeroxSettings } from '../../../../types/strataTypes';
import { XEROX_PAPERS, xeroxLpi } from '../../../../constants/superRisoXerox';
import type { RGB } from './inks';
import { resolutionParams } from './panel';

export type XeroxEngineParams = {
	tech: 'xerox'; printW: number; pxmm: number; seed: number; smooth: number;
	/** Simulated px per cell of Diorame's ink texture (lab v23.15, XLUM flattens it before the threshold); 0 = off. Set by frame.prepare. */
	tex: number;
	dark: number; soft: number; motion: number; photo: number; lpi: number; lid: number;
	/** Photo screen angle (Lab v23.20, uAngOn / uScrAxis). Diorame has no Angle control yet: always 45°, the v23.19 shader text. */
	photoAng: number;
	/** Lab v23.31 marker gaps (XCOLOR uGapP / uGapL): how many and how long. Absent = the «Muy fuerte» calibration. */
	gapP?: [number, number, number, number]; gapL?: [number, number, number, number];
	gens: number; genSpread: number; thr: number; grain: number; dust: number; fog: number; streak: number; hollow: number; band: number;
	hand: number; colorSmooth: number; sloppy: number; offset: number; wobble: number; cover: number; stroke: number; strokeAng: number; overlap: number; strength: number;
	paper: string; paperTex: number; fibers: number; scanBlur: number; scanNoise: number; srcPaper: RGB;
	/** Lab v23.17: «dry toner» (XGEN, XCOMP) only with hand colouring; 0 = the B/N toner of v23.16, unchanged. */
	tonerK: number; tonerDry: number; fast: number; hairs: number; scratch: number; prints: number; smear: number; slop: number; dry: number; wobMm: number; gran: number; dryB: number; bloom: number;
	/** Paint colour of each marker, and the colour of the ORIGINAL that marks its zone (lab: markers.paint / markers.keys). */
	markers: string[]; keys: string[] | null;
	/** CPU maps (xeroxMaps.ts): marker ids of the "white gaps" mode, and stroke orientation per colour patch. */
	regionMap: HTMLCanvasElement | null; orientMap: HTMLCanvasElement | null;
};

export const XDEFAULTS: XeroxEngineParams = {
	tech: 'xerox', printW: 240, pxmm: 11.8, seed: 1, tex: 0, smooth: .12, dark: .5, soft: .05, motion: 0, photo: 0, lpi: 40, photoAng: 45, lid: 0,
	gens: 2, genSpread: .05, thr: .44, grain: .06, dust: .4, fog: .4, streak: .3, hollow: .35, band: .3,
	hand: 0, markers: [], keys: null, colorSmooth: .6, sloppy: .5, offset: .8, wobble: .5, cover: 1, stroke: 5, strokeAng: 35, overlap: .34, strength: 1,
	paper: '#f6f6f2', paperTex: .12, fibers: .1, scanBlur: .6, scanNoise: .3, srcPaper: [1, 1, 1],
	tonerK: .75, tonerDry: 0, fast: .35, hairs: .4, scratch: .3, prints: .15, smear: .2, slop: .5, dry: .5, wobMm: .6, gran: .6, dryB: .3, bloom: .5,
	regionMap: null, orientMap: null,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Lab xBase(): the derived and fixed values of every engine parameter, from the macro controls. */
function xBase(x: XeroxSettings) {
	const d = x.dirt, sl = x.sloppy;
	// Lab v23.29–v23.30: at Dirt 0 everything it governs is 0 (clean glass); from 0 to 10 % each one rises in a straight line from 0
	// to its value at 10 %. Before, hairs, specks, fog, bands and hollow solids kept a minimum (.1, .05, .05, .1, .2) at 0 %.
	const gd = (f: (v: number) => number) => d >= .1 ? f(d) : f(.1) * (d / .1);
	const pap = x.paper === 'custom' ? { paper: x.paperHex, fibers: .15, paperTex: .12 } : XEROX_PAPERS[x.paper];
	return {
		dark: x.dark, tonerK: x.toner, tonerDry: x.hand !== 'none' ? 1 : 0, soft: .05,
		hairs: gd(v => lerp(.1, 1, v)), scratch: lerp(0, .7, d), prints: lerp(0, .45, d), smear: lerp(0, .5, d),
		slop: sl, dry: .5, fast: .35, wobMm: lerp(.3, 1.2, sl), gran: .6, dryB: .3, bloom: .5, gens: x.gens, photo: x.mode === 'photo' ? 1 : 0, lpi: xeroxLpi(x), photoAng: x.photoAng, motion: 0, lid: 0,
		dust: gd(v => lerp(.05, 1, v)), fog: gd(v => lerp(.05, 1, v)), streak: lerp(0, .8, d), band: gd(v => lerp(.1, .8, v)), hollow: gd(v => lerp(.2, .7, v)), grain: lerp(.035, .14, x.screenSize), thr: .44, genSpread: .05,
		hand: x.hand === 'marker' ? 1 : x.hand === 'water' ? 2 : 0, offset: lerp(.1, 2.2, sl), sloppy: lerp(.25, 1.2, sl), wobble: lerp(.2, .9, sl), cover: lerp(1, .75, sl),
		stroke: 5, strokeAng: 35, overlap: .28, strength: 1, colorSmooth: .25,
		paper: pap.paper, fibers: pap.fibers, paperTex: pap.paperTex, smooth: .12,
	};
}

/**
 * Lab xparams() minus what comes from the frame (markers, maps, srcPaper, seed: frame.ts engineParams).
 * frameW: frame width in px; resolution: the shared control, translated exactly as Riso does (pxmm, crisp lo-fi,
 * scanner softness and noise: panel.resolutionParams). Style `fine` overrides go on top, as in the lab.
 */
export function xeroxParams(x: XeroxSettings, frameW: number, resolution: number): Partial<XeroxEngineParams> {
	// scanBlur: the lab's .06 mm of sheet (v3.26.100), not the shared Resolution softness (1 → .65 px, v3.19.2): with the toner now
	// antialiased (lab v23.15), ~.7 px of scanner blur on top turned the grain into soft blobs — «a coarse screen» at ~4.7 px/mm.
	// The scanner NOISE still follows Resolution.
	const rp = resolutionParams(resolution, frameW);
	return { ...rp, scanBlur: Math.max(.05, .06 * rp.pxmm), ...Object.assign(xBase(x), x.fine), tech: 'xerox' };
}
