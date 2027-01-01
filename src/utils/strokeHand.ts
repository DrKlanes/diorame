// Suavizado and Orgánico after drawing (docs/trazo-vivo.md): the hand a stroke was drawn with, and the stroke made again from it.
//
// The hand stays where it was drawn, with the scale of the screen and the mode of then, and the line is always made there: so
// it comes out the same however often it is asked for and wherever the stroke has been taken since. Only then is it moved.
//
// An app from before this carries the hand and does not move it with the shape. So a hand that comes in a file is used only
// if what it says the shape is wearing gives the line there is (`handThatHolds`); if not, that stroke stays as it is.
import type { BrushMode, Point, Shape } from '../types/strataTypes';
import type { Affine, StrokeHand } from '../types/strokeHand';
import { onceEach, smoothOutline } from './closedSmoothing';
import { modeOf } from './layerBrush';
import { nextPhase, tremorAt } from './organicTremor';
import { pack, unpack } from './packedNumbers';
import { brushOutline } from './smallStroke';
import { roundShape, smoothSpine } from './strokeSmoothing';

type P = { x: number; y: number };

/** What its samples are written with: those of the Pincel, as finely as its line, that the outline hangs from. */
export const HAND_UNIT = { brush: 1e6, blob: 1e4 } as const;
const PHASE_UNIT = 1e5;
/** How far a line made again may be from the one there is, in units of the layer: a file rounds them, and nobody sees it. */
const SAME = 0.01;
/** A hand of a file that says it is longer than this is not made again: nobody draws it, and it could hang the page. */
const MOST_STEPS = 1e6, MOST_SAMPLES = 2e4;

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isPositive = (v: unknown, most: number): boolean => isNumber(v) && v > 0 && v <= most;
const isList = (v: unknown): boolean => typeof v === 'string' || (Array.isArray(v) && v.every(isNumber));
const isAffine = (v: unknown): boolean => Array.isArray(v) && v.length === 6 && v.every(isNumber) && v[0] * v[3] - v[1] * v[2] !== 0;

/** For the reader of a .dior: whether it says what a hand says. Whether it is the one of its shape is asked when it is used. */
export function isStrokeHand(v: unknown): v is StrokeHand {
	if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
	const h = v as Record<string, unknown>, has = (key: string, ok: boolean) => h[key] === undefined || ok;
	return isPositive(h.px, 1e4)
		&& has('on', h.on === 'smooth' || h.on === 'organic')
		&& has('xy', isList(h.xy)) && has('phase', isNumber(h.phase) || isList(h.phase))
		&& has('reach', isPositive(h.reach, 1e3)) && has('thick', isPositive(h.thick, 1e5)) && has('wide', isPositive(h.wide, 1e5))
		&& has('mode', ['uniform', 'tapered', 'ink', 'cleanInk'].includes(h.mode as string))
		&& has('made', isAffine(h.made)) && has('moved', isAffine(h.moved));
}

const isBrush = (s: Shape): boolean => !!s.originalPoints;
/** The line that Suavizado makes, as the shape has it. */
const lineOf = (s: Shape): Point[] => s.originalPoints ?? s.points;

// ── Where it has been taken ─────────────────────────────────────────────────────────────────────
/** First `n`, then `m`. */
const after = (m: Affine, n: Affine | undefined): Affine => (n ? [
	m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
	m[0] * n[4] + m[1] * n[5] + m[4], m[2] * n[4] + m[3] * n[5] + m[5],
] : m);
const place = <T extends P>(points: readonly T[], m: Affine | undefined): T[] =>
	(m ? points.map(p => ({ ...p, x: m[0] * p.x + m[1] * p.y + m[4], y: m[2] * p.x + m[3] * p.y + m[5] })) : points as T[]);
const placeBack = <T extends P>(points: readonly T[], m: Affine | undefined): T[] => {
	if (!m) return points as T[];
	const [a, b, c, d, e, f] = m, det = a * d - b * c;
	return points.map(p => ({ ...p, x: (d * (p.x - e) - b * (p.y - f)) / det, y: (a * (p.y - f) - c * (p.x - e)) / det }));
};
const stretchOf = (m: Affine | undefined): number => (m ? Math.max(1, Math.hypot(m[0], m[2]), Math.hypot(m[1], m[3])) : 1);

/** The hands made or checked here: the others came in a file. */
const sure = new WeakSet<StrokeHand>();
/** A hand made from another, which is as good as it. */
const remade = (hand: StrokeHand, was: StrokeHand): StrokeHand => { if (sure.has(was)) sure.add(hand); return hand; };

/** What goes with a shape whose points `m` takes elsewhere. Nothing for one without a hand. */
export const movedHand = (shape: Shape, m: Affine): { hand?: StrokeHand } => {
	const { hand } = shape;
	if (!hand) return {};
	const wide = isBrush(shape) && !hand.moved && shape.brushThickness !== undefined ? { wide: shape.brushThickness } : {};
	return { hand: remade({ ...hand, ...wide, moved: after(m, hand.moved) }, hand) };
};

/** What goes with a stroke of the Pincel whose outline is made again from its line, where it is now. */
export const restyledHand = ({ hand }: Shape): { hand?: StrokeHand } => {
	if (!hand?.moved) return {};
	const { moved, wide: _wide, ...rest } = hand;
	return { hand: remade({ ...rest, made: after(moved, hand.made) }, hand) };
};

// ── The line, from the hand ─────────────────────────────────────────────────────────────────────
const paired = (xy: readonly number[]): Point[] => Array.from({ length: xy.length / 2 }, (_, i) => ({ x: xy[2 * i], y: xy[2 * i + 1], pressure: 0.5 }));

function samplesOf(shape: Shape, hand: StrokeHand): Point[] | null {
	if (hand.xy === undefined) {
		if (hand.on) return null;
		// Backwards through each of the two, as they are applied.
		return placeBack(placeBack(lineOf(shape), hand.moved), hand.made).map(p => ({ x: p.x, y: p.y, pressure: 0.5 }));
	}
	const xy = typeof hand.xy === 'string' ? unpack(hand.xy, 2, HAND_UNIT[isBrush(shape) ? 'brush' : 'blob']) : hand.xy;
	return xy && xy.length % 2 === 0 ? paired(xy) : null;
}

/** The phase at each sample of a hand that has never trembled, as if it had. From its samples as a file has them: a hair of difference in one
 *  is a different tremor some samples later, and it has to be the same before and after it is saved. */
function trembling(samples: readonly Point[], start: number): number[] {
	const short = (v: number) => Math.round(v * HAND_UNIT.blob) / HAND_UNIT.blob;
	let phase = Math.round(start * PHASE_UNIT) / PHASE_UNIT, last: P = { x: short(samples[0].x), y: short(samples[0].y) };
	return samples.map((p, i) => {
		if (!i) return phase;
		const x = short(p.x), y = short(p.y);
		phase = nextPhase(phase, x, y, last);
		const by = tremorAt(phase);
		last = { x: x + by.x, y: y + by.y };
		return phase;
	});
}

/** The samples of a Blob to smooth or to make tremble: of a recognized shape, each corner once. A hand that stood still while it trembled also has
 *  a point twice: that one has a phase for each. */
function handOf(hand: StrokeHand, samples: Point[]): { samples: Point[]; phases: readonly number[] | null } {
	const { phase } = hand, once = onceEach(samples);
	const phases = typeof phase === 'number' ? trembling(once, phase) : typeof phase === 'string' ? unpack(phase, 1, PHASE_UNIT) : phase;
	return phases?.length === samples.length ? { samples, phases } : { samples: once, phases: phases?.length === once.length ? phases : null };
}

/** Where the hand drew it. Null: the hand does not say enough. */
function lineFrom(samples: Point[], hand: StrokeHand, on: StrokeHand['on'], isStroke: boolean): Point[] | null {
	if (samples.length < 4) return null;
	if (isStroke) {
		const { mode, thick, reach, px } = hand;
		if (!thick || !reach || on === 'organic') return null;
		if (!mode) return on ? roundShape(samples, reach / px, thick) : samples;
		return smoothSpine(samples, mode, thick, { pxPerWorld: px, reachPx: on ? reach : 0 });
	}
	if (!on) return samples;
	const { samples: each, phases } = handOf(hand, samples);
	if (on === 'smooth') return each.length < 4 ? null : smoothOutline(each, hand.px);
	return phases && each.flatMap((p, i) => {
		if (!i) return p;
		const by = tremorAt(phases[i]);
		return phases[i] === -1 ? [] : { ...p, x: p.x + by.x, y: p.y + by.y };
	});
}

const isReasonable = (samples: readonly Point[], hand: StrokeHand): boolean => {
	let length = 0;
	for (let i = 1; i < samples.length; i++) length += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
	return samples.length < MOST_SAMPLES && length * Math.max(1, hand.reach ? 10 * hand.px / hand.reach : 1) < MOST_STEPS;
};

const isSame = (a: readonly P[], b: readonly P[], within: number): boolean =>
	a.length === b.length && a.every((p, i) => Math.abs(p.x - b[i].x) <= within && Math.abs(p.y - b[i].y) <= within);

/** The outline of a stroke of the Pincel with this line, where its outline was made, taken where it is. */
function outlineOf(shape: Shape, hand: StrokeHand, made: Point[]): P[] {
	const { moved } = hand, mode: BrushMode = modeOf(shape) ?? hand.mode!;
	const isTurned = !!moved && moved[0] * moved[3] - moved[1] * moved[2] < 0;
	const was = { inkMirrored: !!shape.inkMirrored !== isTurned } as Shape;
	return place(brushOutline(mode, made, (moved ? hand.wide : undefined) ?? shape.brushThickness ?? hand.thick!, was, shape.inkSeed), moved);
}

const checked = new WeakMap<Shape, StrokeHand | null>();

/** The hand of a shape, if with it the shape comes out as it is. Null: it has none, or what it has is not (or is no longer) its own. */
export function handThatHolds(shape: Shape): StrokeHand | null {
	const { hand } = shape;
	if (!hand || shape.isEraser) return null;
	if (sure.has(hand)) return hand;
	const known = checked.get(shape);
	if (known !== undefined) return known;
	const held = holding(shape, hand);
	if (held) sure.add(held);
	checked.set(shape, held);
	return held;
}

function holding(shape: Shape, hand: StrokeHand): StrokeHand | null {
	const samples = samplesOf(shape, hand), isStroke = isBrush(shape);
	if (!samples || !isReasonable(samples, hand)) return null;
	const line = lineFrom(samples, hand, hand.on, isStroke), within = SAME * stretchOf(hand.made) * stretchOf(hand.moved);
	if (!line) return null;
	const made = place(line, hand.made);
	if (!isSame(place(made, hand.moved), lineOf(shape), within)) return null;
	// Its outline was made again since, by an app that did not write it down: it is the one of its line, where it is.
	if (isStroke && hand.moved && !isSame(outlineOf(shape, hand, made), shape.points, within)) return restyledHand(shape).hand!;
	return hand;
}

/** The shape wearing `on` instead of what it wears. The same shape when it cannot be changed, or wears it already. */
export function withHandWearing(shape: Shape, on: StrokeHand['on']): Shape {
	const hand = handThatHolds(shape);
	if (!hand || hand.on === on) return shape;
	const samples = samplesOf(shape, hand), isStroke = isBrush(shape);
	if (!samples) return shape;
	const phase = on === 'organic' ? handOf(hand, samples).phases : hand.phase;
	const { on: _on, ...rest } = hand;
	const next: StrokeHand = {
		...(on ? { on } : {}), ...rest, xy: typeof hand.xy === 'object' ? hand.xy : samples.flatMap(p => [p.x, p.y]), ...(phase != null ? { phase } : {}),
	};
	const line = lineFrom(samples, next, on, isStroke);
	if (!line) return shape;
	sure.add(next);
	const made = place(line, hand.made), placed = place(made, hand.moved);
	return isStroke ? { ...shape, originalPoints: placed, points: outlineOf(shape, hand, made), hand: next } : { ...shape, points: placed, hand: next };
}

/** A hand just drawn. */
export const drawnHand = (hand: StrokeHand): StrokeHand => { sure.add(hand); return hand; };

// ── In a file ───────────────────────────────────────────────────────────────────────────────────
/** When the shape's own line is the hand, it is not written twice. */
export const isItsOwnLine = (shape: Shape): boolean =>
	!!shape.hand && !shape.hand.on && (!isBrush(shape) || !shape.hand.mode || shape.hand.mode === 'ink' || shape.hand.mode === 'cleanInk');

const shortAffine = (m: Affine): Affine => [m[0], m[1], m[2], m[3], Math.round(m[4] * 1e6) / 1e6, Math.round(m[5] * 1e6) / 1e6];

export function packedHand(shape: Shape): StrokeHand {
	const { xy, phase, made, moved, ...rest } = shape.hand!;
	return {
		...rest,
		...(xy !== undefined && !isItsOwnLine(shape) ? { xy: typeof xy === 'string' ? xy : pack(xy, 2, HAND_UNIT[isBrush(shape) ? 'brush' : 'blob']) } : {}),
		...(phase !== undefined ? { phase: typeof phase === 'object' ? pack(phase, 1, PHASE_UNIT) : phase } : {}),
		...(made ? { made: shortAffine(made) } : {}),
		...(moved ? { moved: shortAffine(moved) } : {}),
	};
}
