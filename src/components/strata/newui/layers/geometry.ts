// Where the layers stand on the screen: the strip of sheets on the right edge, and the larger view that unfolds beside it.
// Pure numbers. The strip is measured from its top right corner, x to the left being negative.
import { EDGE, FOLDED, wobble } from '../fan';
import { clamp, mix } from '../springs';

/** Under the top bar; and a row of buttons. */
export const TOP = 60, KEY = 38;
/** The buttons are over the sheets, and always in the same place: with one layer or ten, whatever the drawing and with the larger view open. Only what is under them
 *  grows. How far from the corner the first row and the middle of them are, and the air down to the first sheet. */
export const KEYS_TOP = 2, KEYS_MIDDLE = 51;
const AIR = 14;
/** The line between the one of the larger view and the four of DRAW, in the air their pictures leave: it takes no room. */
export const LINE = { w: 20, h: 1.7 };
/** What they take: the one of the larger view and, in DRAW, two rows of two more. */
export const headOf = (inCinema: boolean) => KEYS_TOP + (inCinema ? 1 : 3) * KEY + AIR;
/** The height of the options of a layer. */
export const TAB = 40;
/** The corners of the strip (newui.css). */
export const CURVE = 16;
/** How much larger the chosen sheet is, and every sheet once the strip is open. */
export const LIFT = .24, GROW = 1.2;
const MARGIN = 8;
/** The eye of each layer, at the left of its sheet, and what the strip leaves for it beside the largest one. */
export const EYE = 16;
const BESIDE = 22;

export type Box = { x: number; y: number; w: number; h: number };

/** A sheet of the strip at rest, with the proportion of the drawing. */
export function sheetOf(aspect: number): { w: number; h: number } {
	const w = clamp(56 * (aspect / 1.5) ** .55, 34, 58), h = w / aspect;
	return h > 50 ? { w: 50 * aspect, h: 50 } : { w, h };
}

/** What there is for the pieces of the right edge: in DRAW, down to the palette at rest; in CINEMA, down to its corner open and to
 *  what a column of the effects grows, that the larger view passes over. `lower`: how much lower than the top bar they begin. */
export const reachOf = (screenHeight: number, inCinema = false, lower = 0) => screenHeight - (inCinema ? CORNER : EDGE + FOLDED + 10) - TOP - lower;
const CORNER = 226;

export type Column = { y: number[]; w: number; h: number; /** Of the whole strip. */ width: number; /** From the right edge to the sheets. */ margin: number; /** From the left edge to the eyes. */ eye: number; /** Under the last sheet. */ end: number };
/** At rest it is always this wide, with the buttons in the middle: what the widest sheet and its eye take. */
const LEAST = 2 * KEYS_MIDDLE;

/** The sheets from the top one down. `lift`: how chosen each one is, 0 to 1; `e`: how open the strip is; `reach`: the most it may take;
 *  `head`: what the buttons over the sheets take of it (headOf); `held`: as wide as it was, whatever the proportion is now, with the sheets smaller if
 *  they do not fit, and how much so, 0 to 1. */
export function column(lift: readonly number[], e: number, aspect: number, reach: number, head = headOf(false), held = { width: 0, k: 0 }): Column {
	const sheet = sheetOf(aspect), fit = mix(1, Math.min(1, (held.width - MARGIN - BESIDE) / (sheet.w * GROW * (1 + LIFT))), held.k), base = { w: sheet.w * fit, h: sheet.h * fit };
	const n = lift.length, k = mix(1, GROW, e), w = base.w * k, h = base.h * k;
	const room = reach - head - 8, most = n > 1 ? (room - h * (1 + LIFT * 2)) / (n - 1) : 0;
	const pitch = mix(Math.min(base.h * .62, most), Math.min(base.h * GROW + 6, most), e);
	const y: number[] = [];
	let at = head + h * (1 + LIFT * lift[0]) / 2;
	for (let i = 0; i < n; i++) {
		if (i) at += pitch + LIFT * h / 2 * (lift[i - 1] + lift[i]) * mix(.4, 1, e);
		y.push(at);
	}
	const largest = w * (1 + LIFT), width = mix(Math.max(LEAST, MARGIN + largest + BESIDE), held.width, held.k), free = width - MARGIN - largest - EYE;
	return { y, w, h, width, margin: MARGIN, eye: free - Math.min((free + 1) / 2, 8), end: at + h * (1 + LIFT * lift[n - 1]) / 2 };
}

/** The options of a layer, `w` px wide, and the strip they come out of, as one piece: what is filled, over the edge of the strip, and
 *  the line around it, that runs into that edge with a round corner. `room`: from under them to where the corner of the strip begins; with none, that
 *  of the last layer, the line goes straight into that corner. */
export function tabOutline(w: number, room = 99): { body: string; edge: string } {
	const l = .375, x = w - 1 - l, r = 10, R = 14, under = clamp(room, 0, r), deep = Math.min(CURVE, Math.max(0, -room)), into = x + CURVE - Math.sqrt(CURVE * CURVE - deep * deep);
	const edge = `M${x} ${-l - r}A${r} ${r} 0 0 1 ${x - r} ${-l}H${R}A${R + l} ${R + l} 0 0 0 ${-l} ${R}V${TAB - R}A${R + l} ${R + l} 0 0 0 ${R} ${TAB + l}H${under ? x - under : into}${under ? `A${under} ${under} 0 0 1 ${x} ${TAB + l + under}` : ''}`;
	return { body: `${edge}H${Math.max(w, into)}V${-l - r}Z`, edge };
}

/** The slant of the sheets of the larger view. It does not turn. */
const TURN = .482, TILT = .64;

/** The larger view: sheets lying one over another, `u` px from one position to the next, and the rail at their right. */
export type Tower = { A: number; Al: number; w: number; h: number; a: number; b: number; c: number; d: number; xc: number; rail: number; y0: number; u: number };

export const towerWidth = (screenWidth: number, strip: number) => Math.min(460, screenWidth - 2 * EDGE - strip);

export function towerOf(A: number, Al: number, aspect: number): Tower {
	const cos = Math.cos(TURN), sin = Math.sin(TURN), s = Math.sin(TILT), rail = A - 44;
	const w = Math.min((rail - 40) / (cos + sin / aspect), .5 * Al / ((sin + cos / aspect) * s)), h = w / aspect, half = (sin * w + cos * h) * s / 2;
	const y0 = Al - 14 - half;
	return { A, Al, w, h, a: cos, b: -sin * s, c: sin, d: cos * s, xc: 14 + (rail - 26) / 2, rail, y0, u: (y0 - half - 18) / 9 };
}
/** The matrix of a sheet, from its own px to those of the view. `lifted`: the view opening, the sheets coming apart. */
export function sheetMatrix(G: Tower, position: number, lifted = 1): [number, number, number, number, number, number] {
	return [G.a, G.b, G.c, G.d, G.xc - (G.a * G.w + G.c * G.h) / 2, G.y0 - position * G.u * lifted - (G.b * G.w + G.d * G.h) / 2];
}
/** The right corner of a sheet, where its thread to the rail begins. */
export const sheetCorner = (G: Tower, position: number, lifted = 1): [number, number] =>
	[G.xc + (G.a * G.w + G.c * G.h) / 2 - 3, G.y0 - position * G.u * lifted + (G.b * G.w + G.d * G.h) / 2];
export const railY = (G: Tower, position: number, lifted = 1) => sheetCorner(G, position, lifted)[1];

/** The bracket of the layers chosen together: how far from the rail it is, and how far past the first and the last of them it goes. */
export const CLASP = { x: 27, over: 14 };
/** Its handle: as wide as twice `r`, as tall as there is room for between the two, and from the middle of the dot at each end to it. */
export const GRIP = { r: 10, least: 24, most: 44, clear: 10.5 };
/** Under this there is room for two of its six dots. */
export const GRIP_SIX = 30;
/** The six dots of the handle, each one a hair off its place. The row in the middle is the one that is left when there is no room. */
export const GRIP_DOTS = [[[-3.3, -6.5], [3.1, -6.3]], [[-3.1, .1], [3.3, -.1]], [[-3.2, 6.3], [3.2, 6.6]]] as const;
/** For layers that are `span` px apart, how tall the bracket is, how far past them it goes and how tall its handle is. The dots at its ends give way
 *  to the handle only when not even the smallest one fits. */
export function claspOf(span: number): { tall: number; over: number; grip: number } {
	const tall = Math.max(span + 2 * CLASP.over, GRIP.least + 2 * GRIP.clear);
	return { tall, over: (tall - span) / 2, grip: Math.min(GRIP.most, tall - 2 * GRIP.clear) };
}
/** Each end of the handle with the cut of a swatch: always the same two, and only what is between them is longer or shorter. */
const ENDS = [5, 11].map((cut, half) => Array.from({ length: 15 }, (_, k) => { const t = Math.PI * ((k - 1) / 12 + 1 - half), r = GRIP.r * wobble(t, cut); return [Math.cos(t) * r, Math.sin(t) * r]; }));
/** The outline of the handle, `h` px tall, around its middle. */
export function gripPath(h: number): string {
	return ENDS.map((at, half) => {
		const dy = (half ? 1 : -1) * (h / 2 - GRIP.r), p = (x: number, y: number) => `${x.toFixed(2)} ${(y + dy).toFixed(2)}`;
		return at.slice(1, -2).map(([x, y], i) => {
			const [[a, b], , [c, d], [e, g]] = at.slice(i, i + 4);
			return `${i ? '' : `${half ? 'L' : 'M'}${p(x, y)}`}C${p(x + (c - a) / 6, y + (d - b) / 6)} ${p(c - (e - x) / 6, d - (g - y) / 6)} ${p(c, d)}`;
		}).join('');
	}).join('') + 'Z';
}

/** The part of a layer its sheet shows: what is painted, with air around, in the proportion of the drawing. Something tiny is not
 *  blown up until it cannot be recognised, and what takes up nearly all of it is shown in its place. */
export function framed(whole: Box, ink: Box): Box {
	const aspect = whole.w / whole.h, w = Math.max(1.16 * ink.w, 1.16 * ink.h * aspect, .16 * whole.w), h = w / aspect;
	return w > .8 * whole.w ? whole : { x: ink.x + ink.w / 2 - w / 2, y: ink.y + ink.h / 2 - h / 2, w, h };
}
