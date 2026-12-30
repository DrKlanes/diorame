// The drawing of the little scenes. It is one, of five layers: four as pictures, and a figure in the middle of them as paths, so that its inks and its
// light change like the app's. All that is known of it is in the files of drawing/, that come out of a .dior (tools/ayuda-dibujo/dibujo.mjs): with
// others of the same names, another drawing in the same scenes. In figure.json: `home`, its place in the drawing; `body`, its largest form; `holds`,
// the ones that what is painted inside it stays in; `bends`, the parts that move in an animation, from where and to what size; `inks`, the one the
// `swap` pictures are painted with, and the figure's at night and on dark paper; `shared`, an ink of the figure that is also in one of the pictures.
import { createContext, useContext } from 'react';
import { ALTERNATIVE_PALETTE, FIXED_PALETTE } from '../../../../constants/palette';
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
import { H, W } from './stage';

export type PlaneId = 'back' | 'middle' | 'near' | 'front';
/** `swap`: with one ink in another. `other`: with the other palette. */
export type Kind = 'swap' | 'other';
const PICTURES: Record<PlaneId, { is: string; swap?: string; other: string }> = {
	back: { is: back, other: backOther }, middle: { is: middle, swap: middleSwap, other: middleOther }, near: { is: near, other: nearOther }, front: { is: front, other: frontOther },
};
/** From the furthest to the nearest. */
export type LayerId = PlaneId | 'figure';
export const LAYERS: LayerId[] = ['back', 'middle', 'figure', 'near', 'front'];
/** Where the figure is in the drawing, and how large. */
export const HOME = figure.home;
/** What there is of each picture around what is seen, for the camera. */
const BLEED = 1.24, BOX = { x: -W * (BLEED - 1) / 2, y: -H * (BLEED - 1) / 2, width: W * BLEED, height: H * BLEED };

export function Plane({ of, kind, transform, o }: { of: PlaneId; kind?: Kind; transform?: string; o?: number }) {
	return <image href={(kind && PICTURES[of][kind]) ?? PICTURES[of].is} {...BOX} transform={transform} opacity={o} />;
}
/** One of its layers, the figure too, in its place and in the inks of the drawing. */
export function Layer({ of, kind, transform, o, fill }: { of: LayerId; kind?: Kind; transform?: string; o?: number; fill?: (ink: number) => string }) {
	if (of !== 'figure') return <Plane {...{ of, kind, transform, o }} />;
	return <g transform={transform} opacity={o}><Figure day {...HOME} palette={kind === 'other' ? ALTERNATIVE_PALETTE : FIXED_PALETTE} fill={fill} /></g>;
}
/** The whole of it, in a window of the scene. `kinds`: the layers that are not as always. `figure`: what goes in the place of the figure, among the others. */
export function Country({ x = 0, y = 0, w = W, h = H, r = 0, kinds, without, figure: other, children }: { x?: number; y?: number; w?: number; h?: number; r?: number; kinds?: Partial<Record<LayerId, Kind>>; without?: LayerId[]; figure?: React.ReactNode; children?: React.ReactNode }) {
	return <Pane {...{ x, y, w, h, r }}>{LAYERS.filter(p => !without?.includes(p)).map(p => (p === 'figure' && other ? <g key={p}>{other}</g> : <Layer key={p} of={p} kind={kinds?.[p]} />))}{children}</Pane>;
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
const { bends, inks: INKS } = figure as unknown as { bends: { parts: number[]; from: [number, number]; to: [number, number] }[]; inks: { swap: number; night: Inks; onPaper: Record<string, string> } };
type Inks = Record<string, number>;
/** Its largest form. */
export const BODY = figure.body, COUNT = PARTS.length;
export const bodyAt = PARTS[BODY].at as [number, number][];
/** What is painted inside the figure stays in these. */
export const Holds = ({ transform }: { transform?: string }) => <>{figure.holds.map(i => <path key={i} d={d(PARTS[i].at)} transform={transform} />)}</>;
/** The ink that the `swap` pictures are painted with. */
export const SWAP = INKS.swap;
/** An ink that is in the figure and also in one of the planes, and what there is of it there. */
export const SHARED = figure.shared.ink;
export const Shared = ({ color }: { color: string }) => <>{(figure.shared.at as number[][][]).map((at, i) => <path key={i} d={`M${at.map(p => p.join(' ')).join('L')}Z`} fill={color} />)}</>;

/** On the paper of a drawing turned dark, whatever the palette. */
export const onPaper = (palette: readonly string[]) => (ink: number) => INKS.onPaper[ink] ?? palette[ink];
/** On dark paper: its darkest inks would not be seen, and the figure goes lighter. */
export const Night = createContext(false);
export const useInks = (palette: readonly string[]) => (useContext(Night) ? palette.map((c, i) => palette[INKS.night[i]] ?? c) : palette);
const bent = (part: number, much: number) => {
	const b = bends.find(one => one.parts.includes(part));
	return b && `translate(${b.from}) scale(${b.to.map(v => (1 + (v - 1) * much).toFixed(3))}) translate(${b.from.map(v => -v)})`;
};
/** The figure, `k` of its size in figure.json. `fill`: what each part is painted with; by itself, its ink. */
export function Figure({ x, y, k = .6, turn = 0, palette, fill, only, o, bend = 0, day }: { x: number; y: number; k?: number; turn?: number; palette: readonly string[]; fill?: (ink: number, part: number) => string; only?: (part: number) => boolean; o?: number; /** How far its loose parts have moved, 0 to 1. */ bend?: number; /** Over the drawing, in its own inks also at night. */ day?: boolean }) {
	const night = useInks(palette), inks = day ? palette : night;
	return (
		<g transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${k.toFixed(3)})`} opacity={o}>
			<clipPath id="nu-figure"><Holds /></clipPath>
			{PARTS.map((p, i) => (!only || only(i)) && <path key={i} d={d(p.at)} fill={fill?.(p.ink, i) ?? inks[p.ink]} clipPath={p.inside ? 'url(#nu-figure)' : undefined} transform={bend ? bent(i, bend) : undefined} />)}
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
/** Half its size, in its own px. */
