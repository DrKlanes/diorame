// The drawing of the little scenes. It is one: four planes as pictures and a loose figure as paths, so that its inks and its light change like the
// app's. All that is known of it is in the files of drawing/, that come out of a .dior (tools/ayuda-dibujo/dibujo.mjs): with others of the same
// names, another drawing in the same scenes. In figure.json: `body` and `side`, its largest closed form and one of its sides; `bends`, the parts
// that fold and from where; `inks`, the one the `swap` pictures are painted with, and the figure's over the drawing, at night and on dark paper.
import { createContext, useContext } from 'react';
import { getVibrantVariant } from '../../../../utils/colorUtils';
import back from './drawing/back.webp';
import backOther from './drawing/back-other.webp';
import figure from './drawing/figure.json';
import front from './drawing/front.webp';
import frontOther from './drawing/front-other.webp';
import middle from './drawing/middle.webp';
import middleOther from './drawing/middle-other.webp';
import middleSwap from './drawing/middle-swap.webp';
import near from './drawing/near.webp';
import nearOther from './drawing/near-other.webp';
import nearSwap from './drawing/near-swap.webp';
import { H, W } from './stage';

export type PlaneId = 'back' | 'middle' | 'near' | 'front';
/** `swap`: with one ink in another. `other`: with the other palette. */
export type Kind = 'swap' | 'other';
const PICTURES: Record<PlaneId, { is: string; swap?: string; other: string }> = {
	back: { is: back, other: backOther }, middle: { is: middle, swap: middleSwap, other: middleOther }, near: { is: near, swap: nearSwap, other: nearOther }, front: { is: front, other: frontOther },
};
export const PLANES: PlaneId[] = ['back', 'middle', 'near', 'front'];
/** What there is of each picture around what is seen, for the camera. */
const BLEED = 1.24, BOX = { x: -W * (BLEED - 1) / 2, y: -H * (BLEED - 1) / 2, width: W * BLEED, height: H * BLEED };

export function Plane({ of, kind, transform, o }: { of: PlaneId; kind?: Kind; transform?: string; o?: number }) {
	return <image href={(kind && PICTURES[of][kind]) ?? PICTURES[of].is} {...BOX} transform={transform} opacity={o} />;
}
/** All its planes, in a window of the scene. `kinds`: the ones that are not as always. */
export function Country({ x = 0, y = 0, w = W, h = H, r = 0, kinds, without, children }: { x?: number; y?: number; w?: number; h?: number; r?: number; kinds?: Partial<Record<PlaneId, Kind>>; without?: PlaneId[]; children?: React.ReactNode }) {
	return <Pane {...{ x, y, w, h, r }}>{PLANES.filter(p => !without?.includes(p)).map(p => <Plane key={p} of={p} kind={kinds?.[p]} />)}{children}</Pane>;
}
/** A window on the drawing: what does not fit is cut, never squeezed. */
export function Pane({ x, y, w, h, r = 8, edge = r > 0, over = true, children }: { x: number; y: number; w: number; h: number; r?: number; edge?: boolean; /** What is in it is on the drawing, and not on the paper. */ over?: boolean; children?: React.ReactNode }) {
	const id = `nu-pane-${x}-${y}-${w}-${h}`.replace(/\./g, '_');
	return (
		<>
			<clipPath id={id}><rect x={x} y={y} width={w} height={h} rx={r} /></clipPath>
			<g clipPath={`url(#${id})`}><rect x={x} y={y} width={w} height={h} className="nu-mini" /><svg x={x} y={y} width={w} height={h} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">{over ? <Night.Provider value={false}>{children}</Night.Provider> : children}</svg></g>
			{edge && <rect x={x} y={y} width={w} height={h} rx={r} className="nu-mini-edge" />}
		</>
	);
}

type Part = { ink: number; inside?: boolean; at: number[][] };
const PARTS = figure.parts as Part[];
/** Round between its points, as the canvas paints an outline. */
const d = (at: number[][]) => { const n = at.length, mid = (i: number) => [(at[i % n][0] + at[(i + 1) % n][0]) / 2, (at[i % n][1] + at[(i + 1) % n][1]) / 2]; return `M${mid(0)}${at.map((_, i) => `Q${at[(i + 1) % n]} ${mid(i + 1)}`).join('')}Z`; };
const { bends, inks: INKS } = figure as unknown as { bends: { parts: number[]; from: [number, number] }; inks: { swap: number; air: Inks; night: Inks; onPaper: Record<string, string> } };
type Inks = Record<string, number>;
/** Its largest closed form, that a hand could draw in one go, and one of the two that repeat at its sides. */
export const BODY = figure.body, COUNT = PARTS.length;
export const bodyAt = PARTS[BODY].at as [number, number][], sideAt = PARTS[figure.side].at as [number, number][];
export const pathOf = d;
/** The ink that the `swap` pictures are painted with. */
export const SWAP = INKS.swap;

/** Over the drawing, what would be lost against what is behind: in a lighter ink of the same palette. */
export const airy = (palette: readonly string[]) => (ink: number) => palette[INKS.air[ink] ?? ink];
/** On the paper of a drawing turned dark, whatever the palette. */
export const onPaper = (palette: readonly string[]) => (ink: number) => INKS.onPaper[ink] ?? palette[ink];
/** On dark paper: its darkest inks would not be seen, and the figure goes lighter. */
export const Night = createContext(false);
export const useInks = (palette: readonly string[]) => (useContext(Night) ? palette.map((c, i) => palette[INKS.night[i]] ?? c) : palette);
/** The figure, `k` of 100 px wide. `fill`: what each part is painted with; by itself, its ink. */
export function Figure({ x, y, k = .6, turn = 0, palette, fill, only, o, bend = 0, day }: { x: number; y: number; k?: number; turn?: number; palette: readonly string[]; fill?: (ink: number, part: number) => string; only?: (part: number) => boolean; o?: number; /** How much its sides are folded, 0 to 1. */ bend?: number; /** Over the drawing, in its own inks also at night. */ day?: boolean }) {
	const night = useInks(palette), inks = day ? palette : night;
	return (
		<g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${k.toFixed(3)})`} opacity={o}>
			<clipPath id="nu-figure"><path d={d(PARTS[BODY].at)} /></clipPath>
			{PARTS.map((p, i) => (!only || only(i)) && <path key={i} d={d(p.at)} fill={fill?.(p.ink, i) ?? inks[p.ink]} clipPath={p.inside ? 'url(#nu-figure)' : undefined} transform={bend && bends.parts.includes(i) ? `translate(${bends.from}) scale(1 ${(1 - bend * .6).toFixed(3)}) translate(${bends.from.map(v => -v)})` : undefined} />)}
		</g>
	);
}

export type Light = { finish: 'flat' | 'gradient' | 'fade'; /** Degrees. */ angle?: number; intensity?: number; radial?: boolean; /** From a point: where it is, -1 to 1. */ at?: [number, number]; /** One for all of it, over this box, instead of one for each part. */ whole?: { x: number; y: number; r: number } };
/** The light of a gradient for some inks, as the app paints it (canvas/light.ts): the names to paint with are `${id}-${ink}`. */
export function Lights({ id, colors, light: { finish, angle = 60, intensity = .7, radial, at = [-.4, -.4], whole } }: { id: string; colors: Record<string | number, string>; light: Light }) {
	const a = angle * Math.PI / 180, X = Math.cos(a), Y = Math.sin(a), c = whole ?? { x: .5, y: .5, r: radial ? .6 : .5 }, units = whole ? 'userSpaceOnUse' : 'objectBoundingBox';
	return (
		<defs>
			{Object.entries(colors).map(([ink, color]) => {
				const marks = finish === 'fade' ? [[0, color, 1], [1, color, 1 - (.2 + intensity * .8)]] as const : [[0, getVibrantVariant(color, intensity, 'light'), 1], [.5, color, 1], [1, getVibrantVariant(color, intensity, 'dark'), 1]] as const;
				const stops = marks.map(([offset, stopColor, stopOpacity]) => <stop key={offset} {...{ offset, stopColor, stopOpacity }} />);
				return radial
					? <radialGradient key={ink} id={`${id}-${ink}`} gradientUnits={units} cx={c.x} cy={c.y} r={c.r} fx={c.x + at[0] * c.r * .95} fy={c.y + at[1] * c.r * .95}>{stops}</radialGradient>
					: <linearGradient key={ink} id={`${id}-${ink}`} gradientUnits={units} x1={c.x - X * c.r} y1={c.y - Y * c.r} x2={c.x + X * c.r} y2={c.y + Y * c.r}>{stops}</linearGradient>;
			})}
		</defs>
	);
}
/** The inks of the figure, for Lights. */
export const figureInks = (palette: readonly string[]) => Object.fromEntries([...new Set(PARTS.map(p => p.ink))].map(i => [i, palette[i]]));
/** Its middle and half its size, in its own px. */
export const FIGURE = { r: 58, height: figure.height };
