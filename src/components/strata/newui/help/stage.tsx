// What the little scenes of the cards are made of: the interface's own pieces, at their size or a little under, and a dot of ink that does
// what a finger, a Pencil or the mouse would.
import type { ReactNode } from 'react';
import toolsUrl from '../../../../assets/new-tools.webp';
import { INK_SHAPE } from '../inkShape';
import { Glyph, type GlyphName } from '../glyphs';
import { clamp, mix } from '../springs';
import { TOOLS } from '../toolbox';

export const W = 276, H = 146;
export type Look = { t: number; dark: boolean; palette: readonly string[]; paletteId: 'primary' | 'alternative'; color: string; tool: string; /** In CINEMA. */ inCinema: boolean; words: { draw: string; cinema: string; text: string; take: string; free: string } };
/** `for`: how long it takes (s). `still`: the moment that tells it, for whoever does not want movement. */
export type Demo = { for: number; still: number; show: (look: Look) => ReactNode };
export type Spot = [x: number, y: number];

/** How far a scene is from `a` to `b` (s), slow at both ends. */
export const seg = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
/** Up at `a`, down at `b`. */
export const during = (t: number, a: number, b: number, soft = .18) => seg(t, a, a + soft) - seg(t, b, b + soft);
/** Through several places, each one at its moment (s). */
export function along(t: number, stops: [at: number, x: number, y: number][]): Spot {
	const i = stops.findIndex(s => s[0] > t);
	if (i === 0) return [stops[0][1], stops[0][2]];
	if (i < 0) return [stops[stops.length - 1][1], stops[stops.length - 1][2]];
	const [a, x, y] = stops[i - 1], [b, X, Y] = stops[i], k = seg(t, a, b);
	return [mix(x, X, k), mix(y, Y, k)];
}
export const line = (points: Spot[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** The contact: a ring in the air, full of ink while it presses, and a wave when it lets go. */
export function Hand({ at: [x, y], down, o = 1 }: { at: Spot; down: number; o?: number }) {
	const r = mix(10, 7.5, down);
	return (
		<g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={o}>
			<circle r={r} className="nu-hand-paper" />
			<circle r={r} className="nu-hand" fillOpacity={mix(.12, .85, down)} />
		</g>
	);
}
/** The wave of a tap, from `from` (s). */
export function Wave({ at: [x, y], t, from }: { at: Spot; t: number; from: number }) {
	const k = clamp((t - from) / .5, 0, 1);
	return k > 0 && k < 1 ? <circle cx={x} cy={y} r={8 + 14 * k} className="nu-wave" opacity={(1 - k) * .7} /> : null;
}

export function Pic({ name, at: [x, y], size = 22 }: { name: GlyphName; at: Spot; size?: number }) {
	const k = size / 24;
	return <g className={size < 20 ? 'nu-small' : undefined} transform={`translate(${(x - 12 * k).toFixed(2)} ${(y - 12 * k).toFixed(2)}) scale(${k.toFixed(3)})`}><Glyph name={name} /></g>;
}
/** One of the round buttons: on, its disc of ink. */
export function Orb({ name, at: [x, y], on = 0, k = 1, o = 1, children }: { name?: GlyphName; at: Spot; on?: number; k?: number; o?: number; children?: ReactNode }) {
	return (
		<g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})`} opacity={o}>
			<circle r={17.5} className="nu-piece-body" />
			<circle r={14.5 * mix(.72, 1, on)} className="nu-solid" opacity={on} />
			<g className={on > .5 ? 'nu-on-ink' : undefined}>{name ? <Pic name={name} at={[0, 0]} /> : children}</g>
		</g>
	);
}
/** The slab of the bars, with its keys in a row or a column. */
export function Slab({ x, y, w, h }: { x: number; y: number; w: number; h: number }) { return <rect x={x} y={y} width={w} height={h} rx={14} className="nu-piece-body" />; }

/** A tool of the row, `out` px of it out of the bottom edge. */
export function Tool({ i, x, out, k = .9, color }: { i: number; x: number; out: number; k?: number; color: string }) {
	const shape = INK_SHAPE[TOOLS[i].tool];
	return (
		<svg x={x - 42 * k} y={H - out - 4 * k} width={84 * k} height={144 * k} viewBox="0 -4 84 144">
			{shape && <path d={shape} fill={color} />}
			<image href={toolsUrl} x={-84 * i} y={-4} width={420} height={144} />
		</svg>
	);
}
/** A sheet of the strip, with what is painted on it. */
export function Sheet({ at: [x, y], w, h, on, children }: { at: Spot; w: number; h: number; on: number; children?: ReactNode }) {
	return (
		<g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${mix(1, 1.2, on).toFixed(3)}) translate(${-w / 2} ${-h / 2})`}>
			<rect width={w} height={h} rx={mix(5, 7, on)} className="nu-mini" />
			{children}
			<rect width={w} height={h} rx={mix(5, 7, on)} className={on > .5 ? 'nu-mini-on' : 'nu-mini-edge'} />
		</g>
	);
}

/** The panel of a card where what the piece does is seen: at its left, the button. */
export const KEY: Spot = [38, 73];
/** The contact on that button at `at` (s), from where it was and off again. */
export function Press({ t, at, on = KEY, from = [74, 128], to = [70, 120] }: { t: number; at: number; on?: Spot; from?: Spot; to?: Spot }) {
	return (
		<>
			<Wave at={on} t={t} from={at + .15} />
			<Hand at={along(t, [[at - .75, ...from], [at - .1, ...on], [at + .4, ...on], [at + .95, ...to]])} down={during(t, at - .05, at + .15)} o={during(t, at - .75, at + .75, .22)} />
		</>
	);
}
