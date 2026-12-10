// Super Riso · Fotocopia (copy art / xerox) — panel data, styles, defaults and sanitising.
// Ported from the lab (lab/tools/studio/ui.src.html: XPAPERS, MARKERS, XSTYLES, XFINE, st.x).
// Pure data, shared by the reducer (state, .dior), the panel and the engine mapping (canvas/superRiso/xeroxParams.ts).

import type { XeroxSettings, XeroxStyle, XeroxPaper, XeroxMarkerId, XeroxFineKey } from '../types/strataTypes';

/** Copy papers: tint, fibres and paper texture as the engine prints them. */
export const XEROX_PAPERS: Readonly<Record<Exclude<XeroxPaper, 'custom'>, { paper: string; fibers: number; paperTex: number }>> = {
	copy:     { paper: '#f6f6f2', fibers: .08, paperTex: .1 },
	recycled: { paper: '#e8e3d6', fibers: .45, paperTex: .3 },
	fpink:    { paper: '#ff8cc0', fibers: .1,  paperTex: .12 },
	fyellow:  { paper: '#f8f05c', fibers: .1,  paperTex: .12 },
	fgreen:   { paper: '#bdf274', fibers: .1,  paperTex: .12 },
	forange:  { paper: '#ffaa5c', fibers: .1,  paperTex: .12 },
	blue:     { paper: '#c6e0ef', fibers: .12, paperTex: .12 },
};
export const XEROX_PAPER_ORDER: readonly Exclude<XeroxPaper, 'custom'>[] = ['copy', 'recycled', 'fpink', 'fyellow', 'fgreen', 'forange', 'blue'];

/** The lab's first library (MARKERS, 16; names in i18n: fx.superRiso.xerox.marker.<id>). Since v3.26.116 only for scenes saved
 *  before it (gv 0): their automatic colours keep coming from here. Do not change its order or values. */
export const XEROX_MARKERS: readonly (readonly [XeroxMarkerId, string])[] = [
	['red', '#e8202a'], ['pink', '#ff5aa5'], ['magenta', '#d4237a'], ['orange', '#ff7a1a'], ['yellow', '#ffd51a'], ['lemon', '#f0ee3a'], ['green', '#2fb24c'], ['lime', '#8fd33a'],
	['turquoise', '#14b5b0'], ['cyan', '#19a7e6'], ['blue', '#2b5fd0'], ['violet', '#7a3fb8'], ['brown', '#8a5a33'], ['skin', '#f2b38a'], ['warmGray', '#a59e94'], ['coolGray', '#8f99a3'],
];
/** Without colour zones in the drawing: these markers, in this order (lab FILL_DEFAULT). gv 0 only, like XEROX_MARKERS. */
export const XEROX_FILL_DEFAULT: readonly XeroxMarkerId[] = ['red', 'yellow', 'cyan', 'pink', 'green', 'blue'];

type Swatch = readonly [XeroxMarkerId, string];
/** Lab v23.29 GAMAS (same hex, names and order): one gamut per hand mode, shown by the picker in rows — markers fluorescent (6) ·
 *  fibre (6, with Brown and no Black) · pastel (4); watercolours warm to cool (7) · greens, earths and grey (7). `fill`: the
 *  initial box of «Huecos en blanco». The AUTOMATIC colours (nearest marker per zone, initial box) come from the gamut of the
 *  mode when gv = 3 (new scenes and any style applied); a scene saved before v3.26.116 has no gv (0) and keeps XEROX_MARKERS /
 *  XEROX_FILL_DEFAULT until a style is applied (the Lab's savedGv). Colours saved in `over` / `box` are hexes: never migrated. */
export const XEROX_GAMUTS: Readonly<Record<'marker' | 'water', { rows: readonly (readonly Swatch[])[]; fill: readonly XeroxMarkerId[] }>> = {
	marker: {
		rows: [
			[['fluoYellow', '#fff22e'], ['fluoPink', '#ff4fa0'], ['fluoOrange', '#ff8a2a'], ['fluoGreen', '#7cf04a'], ['fluoBlue', '#3ccdf2'], ['fluoLilac', '#c27bff']],
			[['red', '#e3262e'], ['blue', '#1f5fbf'], ['green', '#1e9e4a'], ['violet', '#7a3fb0'], ['brown', '#7a4a2a'], ['coolGray', '#8f99a3']],
			[['palePink', '#f6c1cc'], ['skin', '#f2c9a0'], ['pastelSky', '#a9d8f0'], ['mintGreen', '#b8e6c1']],
		],
		fill: ['red', 'fluoYellow', 'fluoBlue', 'fluoPink', 'fluoGreen', 'blue'],
	},
	water: {
		rows: [
			// Lab v23.47 (v3.29.15): 8 + 8, with Quinacridone rose and Permanent green light (a light green used to fall on Lemon yellow,
			// a light pink on Cadmium orange). The 7 + 7 of before is XEROX_WATER_GV3, for scenes saved with it (gv 3).
			[['lemonYellow', '#f2e34c'], ['cadmiumYellow', '#f5b400'], ['cadmiumOrange', '#f07a1f'], ['cadmiumRed', '#e03c31'], ['quinRose', '#e8709a'], ['alizarin', '#b0203a'], ['dioxazine', '#5b3a8e'], ['ultramarine', '#2d3fa8']],
			[['cerulean', '#2a86c0'], ['permGreenLight', '#78c25a'], ['sapGreen', '#5a7d2a'], ['viridian', '#2f8c7a'], ['yellowOchre', '#c99a3c'], ['burntSienna', '#a0522d'], ['burntUmber', '#6b4226'], ['paynesGray', '#4a5560']],
		],
		fill: ['cadmiumRed', 'cadmiumYellow', 'cerulean', 'cadmiumOrange', 'sapGreen', 'dioxazine'],
	},
};
/** The gamut the picker shows for a hand mode (none: markers, as the Lab's handKey). */
export const xeroxGamut = (hand: XeroxSettings['hand']) => XEROX_GAMUTS[hand === 'water' ? 'water' : 'marker'];
/** Lab GAMAS29.water: the watercolours of v3.26.116–v3.29.14 (7 + 7, without the two of v3.29.15), for scenes saved with gv 3. */
const XEROX_WATER_GV3: readonly Swatch[] = XEROX_GAMUTS.water.rows.flat().filter(m => m[0] !== 'quinRose' && m[0] !== 'permGreenLight');
/** The list the automatic colours come from (Lab autoList): gv 4 = today's gamut; gv 3 = the same but the watercolours of before. */
export const xeroxAutoList = (x: Pick<XeroxSettings, 'gv' | 'hand'>): readonly Swatch[] => x.gv >= 3
	? (x.gv === 3 && x.hand === 'water' ? XEROX_WATER_GV3 : xeroxGamut(x.hand).rows.flat()) : XEROX_MARKERS;
/** The initial box of «Huecos en blanco» (Lab autoFill), as hexes. */
export function xeroxAutoFill(x: Pick<XeroxSettings, 'gv' | 'hand'>): string[] {
	const list = xeroxAutoList(x), ids = x.gv >= 3 ? xeroxGamut(x.hand).fill : XEROX_FILL_DEFAULT;
	return ids.map(id => list.find(m => m[0] === id)![1]);
}
const ALL_SWATCHES: readonly Swatch[] = [...XEROX_GAMUTS.marker.rows.flat(), ...XEROX_GAMUTS.water.rows.flat(), ...XEROX_MARKERS];
/** The name of a colour by its hex (any gamut, the old library included); undefined = a colour of the drawing. */
export const xeroxMarkerId = (hex: string): XeroxMarkerId | undefined => ALL_SWATCHES.find(m => m[1] === hex.toLowerCase())?.[0];

type StyleFields = Partial<Omit<XeroxSettings, 'style' | 'fine' | 'over' | 'box'>> & { fine?: Partial<Record<XeroxFineKey, number>> };
/** The lab's XSTYLES. `fine` overrides (Munari → motion, Tapa abierta → lid) have no slider: they live in state.fine. */
export const XEROX_STYLES: Readonly<Record<XeroxStyle, StyleFields>> = {
	flyer:  { mode: 'line', dark: .55, toner: .85, gens: 2, dirt: .55, hand: 'none', paper: 'copy' },
	zine:   { mode: 'line', dark: .5, gens: 2, dirt: .4, hand: 'marker', pal: 'kit', n: 3, sloppy: .55, paper: 'copy' },
	water:  { mode: 'line', dark: .45, gens: 1, dirt: .3, hand: 'water', pal: 'own', n: 4, sloppy: .4, paper: 'copy' },
	fluor:  { mode: 'line', dark: .55, gens: 2, dirt: .45, hand: 'none', paper: 'fpink' },
	degen:  { mode: 'line', dark: .6, toner: .5, gens: 5, dirt: .85, hand: 'none', paper: 'recycled' },
	photo:  { mode: 'photo', screenSize: .25, dark: .5, gens: 1, dirt: .35, hand: 'none', paper: 'copy' },
	// Lab v23.40 «Foto fotocopiada»: fine grain (.37 on Grain's scale = .0455 mm) and a little more darkness.
	grain:  { mode: 'grain', dark: .6, gens: 1, dirt: .4, screenSize: .37, hand: 'none', paper: 'copy' },
	munari: { mode: 'line', dark: .5, gens: 1, dirt: .3, hand: 'none', paper: 'copy', fine: { motion: 10 } },
	lid:    { mode: 'line', dark: .55, gens: 2, dirt: .5, hand: 'marker', pal: 'kit', n: 2, sloppy: .6, paper: 'copy', fine: { lid: 1 } },
};
export const XEROX_STYLE_ORDER: readonly XeroxStyle[] = ['flyer', 'zine', 'water', 'fluor', 'degen', 'photo', 'grain', 'munari', 'lid'];

/** Photo-mode screen (lpi) from «Tamaño de trama» (0 = fine, 1 = coarse). Lab v23.24: 5–80 lpi on a logarithmic slider (20 lpi
 *  in the middle: 5–20 takes as much travel as 20–80). Scenes saved before it (gv 0) keep the old 80 → 15 curve until a style is
 *  applied, as the Lab keeps a saved state's gamut (gv): what was saved prints as it was saved. */
export const XEROX_LPI_MIN = 5, XEROX_LPI_MAX = 80;
export const xeroxLpi = (x: Pick<XeroxSettings, 'screenSize' | 'gv'>) => x.gv >= 3
	? Math.round(XEROX_LPI_MIN * Math.pow(XEROX_LPI_MAX / XEROX_LPI_MIN, 1 - x.screenSize))
	: Math.round(80 - 65 * Math.pow(x.screenSize, .7));

/** Lab v23.20: the photo screen's angles (direction of the lines: 0° horizontal, 45° «\», 90° vertical, 135° «/»). 45° is the
 *  angle it always had (the v23.19 shader text). Segments, not a slider (Moisés's decision in the Lab). */
export const XEROX_PHOTO_ANGLES = [0, 15, 45, 75, 90, 135] as const;
/** Lab snapAng: a value that is not one of them goes to the nearest (a tie to the one closest to 45°); none → 45. */
export function snapPhotoAngle(a: unknown): number {
	const v = typeof a === 'number' && Number.isFinite(a) ? a : 45;
	return XEROX_PHOTO_ANGLES.reduce<number>((m, x) => { const d = Math.abs(x - v) - Math.abs(m - v); return d < 0 || (d === 0 && Math.abs(x - 45) < Math.abs(m - 45)) ? x : m; }, XEROX_PHOTO_ANGLES[0]);
}

/** Lab XFINE ranges: the only valid values of a `fine` override. */
export const XEROX_FINE_RANGES: Readonly<Record<XeroxFineKey, readonly [number, number]>> = {
	hollow: [0, 1], thr: [.3, .6], grain: [.02, .2], genSpread: [.01, .15],
	dust: [0, 1.5], hairs: [0, 1.5], scratch: [0, 1.5], prints: [0, 1.5], smear: [0, 1.5], fog: [0, 1.5], streak: [0, 1.5], band: [0, 1],
	lid: [0, 1], motion: [0, 30], lpi: [5, 80],
	offset: [0, 4], sloppy: [0, 2], wobble: [0, 1.2], cover: [.3, 1],
	slop: [0, 1.5], dry: [0, 1], fast: [0, 1], stroke: [1.5, 10], strokeAng: [0, 180], overlap: [.05, .5], strength: [.4, 1.6],
	wobMm: [0, 2.5], bloom: [0, 1.5], gran: [0, 1.5], dryB: [0, 1],
	scanNoise: [0, 1.5],
};

/** «Escaneado» (Lab v23.40, XSCAN0): the value that leaves the scanner as it always was. A settings object without it gets it. */
export const XEROX_SCAN_DEFAULT = .3;

/** The lab's st.x defaults ("Fanzine a rotulador"). */
export const XEROX_DEFAULTS: Readonly<XeroxSettings> = {
	style: 'zine', gv: 4, rv: 2, mode: 'line', screenSize: .35, scan: XEROX_SCAN_DEFAULT, photoAng: 45, dark: .5, toner: .75, gens: 2, dirt: .4, hand: 'marker', what: 'auto', pal: 'kit', n: 3, over: {}, box: [], sloppy: .55,
	paper: 'copy', paperHex: '#f6f6f2', fillCover: .85, fillSeed: 1, fine: {},
};

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
const int = (v: unknown, lo: number, hi: number, d: number) => Math.round(num(v, lo, hi, d));
const oneOf = <T>(v: unknown, list: readonly T[], d: T): T => (list as readonly unknown[]).includes(v) ? v as T : d;
const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

const hexList = (v: unknown): string[] => Array.isArray(v) ? v.filter(isHex).map(h => h.toLowerCase()).slice(0, 6) : [];
function sanitizeOver(v: unknown): Record<string, string> {
	const out: Record<string, string> = {};
	if (v && typeof v === 'object') for (const [k, h] of Object.entries(v as Record<string, unknown>)) if (isHex(k) && isHex(h)) out[k.toLowerCase()] = h.toLowerCase();
	return out;
}

/** Same contract as sanitizeSuperRiso: every field clamped / checked, so a .dior can never break the engine. */
export function sanitizeXerox(incoming: unknown): XeroxSettings {
	// Pre-3.19.1 scenes carried `colors` ('own'|'markers'|'manual') and `manual`: migrated here (markers/manual → kit; manual of white gaps → box).
	const s = (incoming && typeof incoming === 'object' ? incoming : {}) as Partial<Record<keyof XeroxSettings | 'colors' | 'manual', unknown>>;
	const d = XEROX_DEFAULTS;
	const fine: Partial<Record<XeroxFineKey, number>> = {};
	if (s.fine && typeof s.fine === 'object') {
		for (const [k, v] of Object.entries(s.fine as Record<string, unknown>)) {
			const r = XEROX_FINE_RANGES[k as XeroxFineKey];
			if (r && typeof v === 'number' && Number.isFinite(v)) fine[k as XeroxFineKey] = Math.min(r[1], Math.max(r[0], v));
		}
	}
	return {
		style: s.style === '' ? '' : oneOf(s.style, XEROX_STYLE_ORDER, d.style),
		// gv (Lab v23.23 / v23.29): which gamut the automatic colours (and the photo screen's curve) come from. A settings object saved
		// before v3.26.116 has none: 0, the old library, so it prints as it was saved. An empty object (no Fotocopia in the file): 3.
		// gv 4 (Lab v23.47, v3.29.15): the watercolours gain Quinacridone rose and Permanent green light; a scene saved with gv 3 keeps the 7 + 7.
		gv: s.gv === 4 || !Object.keys(s).length ? 4 : s.gv === 3 ? 3 : 0,
		// rv (Lab v23.46, st.x.rv): how hand colour is dealt. 2 = every zone of the drawing takes part and the counter only switches
		// inks on (a new ink no longer steals zones), lighter washes of the same family run under darker ones, and «white gaps» are
		// dealt stably. A settings object saved before has none: 1, so it prints as it was saved. An empty object: 2.
		rv: s.rv === 2 || !Object.keys(s).length ? 2 : 1,
		mode: oneOf(s.mode, ['line', 'photo', 'grain'] as const, d.mode),
		screenSize: num(s.screenSize, 0, 1, d.screenSize),
		scan: num(s.scan, 0, 1, d.scan),
		photoAng: snapPhotoAngle(s.photoAng),
		dark: num(s.dark, 0, 1, d.dark),
		toner: num(s.toner, 0, 1, d.toner),
		gens: int(s.gens, 1, 6, d.gens),
		dirt: num(s.dirt, 0, 1, d.dirt),
		hand: oneOf(s.hand, ['none', 'marker', 'water'] as const, d.hand),
		what: oneOf(s.what, ['auto', 'color', 'fill'] as const, d.what),
		pal: oneOf(s.pal ?? (s.colors === 'own' ? 'own' : s.colors ? 'kit' : undefined), ['own', 'kit'] as const, d.pal),
		n: int(s.n, 1, 6, d.n),
		over: sanitizeOver(s.over),
		box: hexList(s.box ?? (s.what === 'fill' ? s.manual : undefined)),
		sloppy: num(s.sloppy, 0, 1, d.sloppy),
		paper: oneOf(s.paper, [...XEROX_PAPER_ORDER, 'custom'] as const, d.paper),
		paperHex: isHex(s.paperHex) ? s.paperHex.toLowerCase() : d.paperHex,
		fillCover: num(s.fillCover, .2, 1, d.fillCover),
		fillSeed: int(s.fillSeed, 1, 1e6, d.fillSeed),
		fine,
	};
}

/** Lab applyXStyle: fine cleared, toner back to .75 and «Escaneado» to its default, then the style; everything else stays. */
export function applyXeroxStyle(current: XeroxSettings, style: XeroxStyle): XeroxSettings {
	const s = XEROX_STYLES[style];
	const next = sanitizeXerox({ ...current, fine: {}, toner: .75, over: {}, what: 'auto', gv: 4, rv: 2, photoAng: 45, scan: XEROX_SCAN_DEFAULT, ...s, style });
	if (next.paper !== 'custom') next.paperHex = XEROX_PAPERS[next.paper].paper;
	return next;
}

/** A style chip stays lit while the controls (and its fine overrides) still match it. */
export function xeroxStyleMatches(x: XeroxSettings, id: XeroxStyle): boolean {
	const { fine = {}, ...s } = XEROX_STYLES[id];
	const fields = { toner: .75, scan: XEROX_SCAN_DEFAULT, ...s } as Record<string, unknown>;
	const fk = Object.keys(fine) as XeroxFineKey[];
	return x.style === id && Object.entries(fields).every(([k, v]) => (x as unknown as Record<string, unknown>)[k] === v)
		&& fk.length === Object.keys(x.fine).length && fk.every(k => x.fine[k] === fine[k]);
}
