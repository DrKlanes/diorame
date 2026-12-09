// Super Riso · Fotocopia — internal engine parameters and the panel → parameters mapping.
// Ported from the lab: XDEFAULTS (engine.studio.js), xBase() and xparams() (ui.src.html). Distances in mm of the sheet.
// The lab's fine-tuning has no sliders in Diorame: its values come from xBase(); only style overrides (state.fine)
// go on top, exactly as xparams() does.

import type { XeroxSettings } from '../../../../types/strataTypes';
import { XEROX_PAPERS, XEROX_SCAN_DEFAULT, xeroxLpi } from '../../../../constants/superRisoXerox';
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
	/** Lab v23.40, Grain mode (XGEN uTone / uBody / uFine, first generation only): how many times the toner grain's amplitude acts as
	 *  the threshold map (0 = Line and Screen, the text of always), how much the midtones are lifted, and how much of the loose fine
	 *  speck replaces the grain cluster (the low stretch of «Tamaño de trama»). */
	tone: number; body: number; gfine: number;
	gens: number; genSpread: number; thr: number; grain: number; dust: number; fog: number; streak: number; hollow: number; band: number;
	/** Lab v23.46 (XID uLay): 1 = glazes and every zone in the split (keys = all zones); 0 = the text of always. */
	xlay: number;
	hand: number; colorSmooth: number; sloppy: number; offset: number; wobble: number; cover: number; stroke: number; strokeAng: number; overlap: number; strength: number;
	paper: string; paperTex: number; fibers: number; scanBlur: number; scanNoise: number; srcPaper: RGB;
	/** Lab v23.17: «dry toner» (XGEN, XCOMP) only with hand colouring; 0 = the B/N toner of v23.16, unchanged. */
	tonerK: number; tonerDry: number; fast: number; hairs: number; scratch: number; prints: number; smear: number; slop: number; dry: number; wobMm: number; gran: number; dryB: number; bloom: number;
	/** Lab v23.43 (acuarela-borde, XCOLOR uFull): how much the wash reads the full-resolution field (XEDGE) instead of the ¼ mask.
	 *  1 at «Descuido» 0, 0 from 35 % up (the text of always, water()). Absent = 0. */
	wFull?: number;
	/** Paint colour of each marker, and the colour of the ORIGINAL that marks its zone (lab: markers.paint / markers.keys). */
	markers: string[]; keys: string[] | null;
	/** CPU maps (xeroxMaps.ts): marker ids of the "white gaps" mode, and stroke orientation per colour patch. */
	regionMap: HTMLCanvasElement | null; orientMap: HTMLCanvasElement | null;
};

export const XDEFAULTS: XeroxEngineParams = {
	tech: 'xerox', printW: 240, pxmm: 11.8, seed: 1, tex: 0, smooth: .12, dark: .5, soft: .05, motion: 0, photo: 0, lpi: 40, photoAng: 45, lid: 0,
	gens: 2, genSpread: .05, thr: .44, grain: .06, tone: 0, body: 0, gfine: 0, dust: .4, fog: .4, streak: .3, hollow: .35, band: .3,
	hand: 0, xlay: 0, markers: [], keys: null, colorSmooth: .6, sloppy: .5, offset: .8, wobble: .5, cover: 1, stroke: 5, strokeAng: 35, overlap: .34, strength: 1,
	paper: '#f6f6f2', paperTex: .12, fibers: .1, scanBlur: .6, scanNoise: .3, srcPaper: [1, 1, 1],
	tonerK: .75, tonerDry: 0, fast: .35, hairs: .4, scratch: .3, prints: .15, smear: .2, slop: .5, dry: .5, wobMm: .6, gran: .6, dryB: .3, bloom: .5,
	regionMap: null, orientMap: null,
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Lab v23.40 (ui.src.html), same names and values. Grain mode: XTONE = how many times the grain's amplitude is the threshold map
// (uTone); XTSOFT = width of XLUM's tone ramp (uSoft; .05 in Line and Screen: a threshold); XBODY = «más cuerpo» (uBody).
const XTONE = 4.5, XTSOFT = 1, XBODY = .5;
// «Tamaño de trama»: the toner grain in mm, lerp(XGR0, XGR1, v) in Line. In Grain the slider goes lower: its low stretch (up to
// XGF) runs from the finest loose speck (XGRF mm, uFine = 1) to the minimum of always (XGR0, uFine = 0); from XGF to 1, the whole
// curve of always.
const XGR0 = .035, XGR1 = .14, XGF = .3, XGRF = .015;
const xGrainAt = (v: number) => lerp(XGR0, XGR1, v);
const xGrainG = (v: number) => v < XGF ? XGRF + (XGR0 - XGRF) * (v / XGF) : xGrainAt((v - XGF) / (1 - XGF));
const xFineG = (v: number) => v < XGF ? 1 - v / XGF : 0;
// Lab v23.43 (acuarela-borde), same names and values: up to XWFULL of «Descuido» the wash reads the full-resolution field.
const XWFULL = .35, xWFull = (sl: number) => Math.max(0, 1 - sl / XWFULL);
// «Escaneado»: the SCAN pass of always, fixed until now. At XEROX_SCAN_DEFAULT (30 %) it is exactly the copy of always: .06 mm of
// blur and the scanner noise as it was. To the right, more blur (up to XSCANB mm) and more noise (up to XSCANN); to the left only
// the noise goes down: the blur never drops below .06 mm (it holds G1). The Lab's noise at 30 % is a fixed .3; Diorame's is the one
// the shared Resolution control gives (panel.resolutionParams, .35–.6), so the Lab's curve is anchored on that value.
const XSCANB = .2, XSCANN = .75;
const xScanBlur = (s: number) => s <= XEROX_SCAN_DEFAULT ? .06 : .06 + (XSCANB - .06) * ((s - XEROX_SCAN_DEFAULT) / (1 - XEROX_SCAN_DEFAULT));
const xScanNoise = (s: number, base: number) => s === XEROX_SCAN_DEFAULT ? base : s < XEROX_SCAN_DEFAULT ? base * (s / XEROX_SCAN_DEFAULT)
	: base + (Math.max(XSCANN, base) - base) * ((s - XEROX_SCAN_DEFAULT) / (1 - XEROX_SCAN_DEFAULT));

/** Lab xBase(): the derived and fixed values of every engine parameter, from the macro controls. */
function xBase(x: XeroxSettings) {
	const d = x.dirt, sl = x.sloppy, gm = x.mode === 'grain';
	// Lab v23.29–v23.30: at Dirt 0 everything it governs is 0 (clean glass); from 0 to 10 % each one rises in a straight line from 0
	// to its value at 10 %. Before, hairs, specks, fog, bands and hollow solids kept a minimum (.1, .05, .05, .1, .2) at 0 %.
	const gd = (f: (v: number) => number) => d >= .1 ? f(d) : f(.1) * (d / .1);
	// Lab v23.42 (L-4): below 10 % of «Descuido» the colour's displacement goes down in a straight line to 0 (before, 0 % left .1 mm);
	// from 10 % up, the one of always. The overflow (sloppy) and the edge's sway (wobMm) do not go below their floor: they are what
	// covers the wash's ¼ mask; at 0 its steps show (Lab sheet L-4, row «descartado»).
	const sd = (z: number, f: (v: number) => number) => sl >= .1 ? f(sl) : lerp(z, f(.1), sl / .1);
	// Lab v23.43 (acuarela-borde): below 35 % of «Descuido» the wash goes in a straight line to reading the shape at full resolution
	// (XEDGE, like the marker) and its sway goes down to 0: at 0 % the outline is the shape, smooth, with the water's dark rim, not
	// displaced. From 35 % up, the one of always (the ¼ mask with its overflow and its sway).
	const wf = x.hand === 'water' ? xWFull(sl) : 0;
	const pap = x.paper === 'custom' ? { paper: x.paperHex, fibers: .15, paperTex: .12 } : XEROX_PAPERS[x.paper];
	return {
		dark: x.dark, tonerK: x.toner, tonerDry: x.hand !== 'none' ? 1 : 0, soft: gm ? XTSOFT : .05, tone: gm ? XTONE : 0, body: gm ? XBODY : 0,
		hairs: gd(v => lerp(.1, 1, v)), scratch: lerp(0, .7, d), prints: lerp(0, .45, d), smear: lerp(0, .5, d),
		slop: sl, dry: .5, fast: .35, wobMm: lerp(.3, 1.2, sl) * (x.hand === 'water' ? 1 - wf : 1), wFull: wf, gran: .6, dryB: .3, bloom: .5, gens: x.gens, photo: x.mode === 'photo' ? 1 : 0, lpi: xeroxLpi(x), photoAng: x.photoAng, motion: 0, lid: 0,
		dust: gd(v => lerp(.05, 1, v)), fog: gd(v => lerp(.05, 1, v)), streak: lerp(0, .8, d), band: gd(v => lerp(.1, .8, v)), hollow: gd(v => lerp(.2, .7, v)), grain: gm ? xGrainG(x.screenSize) : xGrainAt(x.screenSize), gfine: gm ? xFineG(x.screenSize) : 0, thr: .44, genSpread: .05,
		hand: x.hand === 'marker' ? 1 : x.hand === 'water' ? 2 : 0, xlay: x.rv >= 2 ? 1 : 0, offset: sd(0, v => lerp(.1, 2.2, v)), sloppy: lerp(.25, 1.2, sl), wobble: lerp(.2, .9, sl), cover: lerp(1, .75, sl),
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
	// The scanner NOISE still follows Resolution. «Escaneado» (Lab v23.40) moves both from there; at its default, nothing changes.
	const rp = resolutionParams(resolution, frameW);
	return { ...rp, scanBlur: Math.max(.05, xScanBlur(x.scan) * rp.pxmm), scanNoise: xScanNoise(x.scan, rp.scanNoise), ...Object.assign(xBase(x), x.fine), tech: 'xerox' };
}
