// The scenes of the palette: its colours, its finishes and, beside it, the light.
import type { ReactNode } from 'react';
import { ALTERNATIVE_PALETTE, FIXED_PALETTE } from '../../../../constants/palette';
import { basePath, BOX, corePath, PLACES, swatchPath } from '../fan';
import type { GlyphName } from '../glyphs';
import { clamp, mix } from '../springs';
import { Country, Figure, figureInks, Layer, Lights, SHARED, Shared, SWAP, useInks, type Light } from './drawing';
import { along, during, H, Hand, Orb, Press, seg, W, Wave, type Demo, type Look, type Spot } from './stage';

/** The ink of the finish button in one of the scenes: one of the palette, whatever is drawn. */
const PINK = 18;
const DROP = 'M1.8 -41.6C3.1 -35.6 7.7 -30.6 11.7 -25.3C15.2 -20.7 17.2 -16.5 16.3 -11.4C15 -4 8.1 0.2 0.2 0C-8.6 -0.2 -15.6 -5.3 -16.3 -13C-16.7 -18.7 -13.6 -22.9 -9.9 -27.3C-6.2 -31.7 -3.7 -35.6 -2.9 -41.1C-2.4 -43.8 1.1 -44.2 1.8 -41.6Z';
const FAN_K = .74, CORNER: Spot = [W - 6, H - 6];
/** The palette at rest, in its corner. */
const swatch = (place: number): Spot => {
	const rows = [6, 8, 10], at = [80, 100.5, 121], j = place < 6 ? 0 : place < 14 ? 1 : 2, i = place - [0, 6, 14][j], a = Math.PI / 4 + (i - (rows[j] - 1) / 2) * 2 * Math.asin(17.8 / 2 / at[j]);
	return [CORNER[0] - Math.cos(a) * at[j] * FAN_K, CORNER[1] - Math.sin(a) * at[j] * FAN_K];
};
function Fan({ palette, paletteId, chosen, color, born }: { palette: readonly string[]; paletteId: Look['paletteId']; chosen: number; color: string; /** Its colours coming in, one after another, 0 to 1. */ born?: number }) {
	return (
		<>
			<g transform={`translate(${CORNER[0] - BOX * FAN_K} ${CORNER[1] - BOX * FAN_K}) scale(${FAN_K})`}>
				<path d={basePath(138)} className="nu-base" /><path d={corePath(0)} className="nu-core" />
				<circle cx={BOX - 29} cy={BOX - 29} r={16} fill={color} />
			</g>
			{PLACES[paletteId].map((index, place) => {
				const [x, y] = swatch(place), k = born === undefined ? 1 : clamp(born * 1.8 - place / 24 * .8, 0, 1);
				return <g key={place} transform={`translate(${x} ${y}) scale(${7.2 * FAN_K * mix(.3, 1, k)})`} opacity={k}><path d={swatchPath(place)} fill={palette[index]} />{index === chosen && <path d={swatchPath(place)} transform="scale(1.32)" className="nu-ring" strokeWidth={1.3} />}</g>;
			})}
		</>
	);
}
/** The colour in the hand, over the field that takes it. */
const Drop = ({ at, k, color }: { at: Spot; k: number; color: string }) => <g transform={`translate(${at[0].toFixed(1)} ${(at[1] - 9).toFixed(1)}) scale(${(.62 * k).toFixed(3)})`}><path d={DROP} className="nu-drop-paper" /><path d={DROP} fill={color} className="nu-drop" /></g>;

/** Tapping one: what is painted next goes in it. */
export const ink: Demo = {
	for: 4.6, still: 2.3,
	show: ({ t, palette, paletteId, color }) => {
		const from = swatch(PLACES[paletteId].indexOf(SWAP)), to: Spot = [66, 24], at = along(t, [[0, from[0] - 34, from[1] - 40], [.55, ...from], [.9, ...from], [1.75, ...to], [2.45, ...to], [3, to[0] + 30, to[1] + 26]]);
		// What it would change lights up as soon as it is over it, and stays once it is let go.
		const lit = seg(t, 1.6, 1.85) - seg(t, 4.3, 4.6), held = during(t, .8, 2.35);
		return (
			<>
				<Country /><g opacity={lit}><Country kinds={{ middle: 'swap' }} /></g>
				<Fan palette={palette} paletteId={paletteId} chosen={palette.indexOf(color)} color={color} />
				<Wave at={to} t={t} from={2.4} />
				<Hand at={at} down={during(t, .6, 2.4)} o={seg(t, 0, .25) - seg(t, 2.9, 3.2)} />
				<Drop at={at} k={held} color={palette[SWAP]} />
			</>
		);
	},
};
/** What is offered after letting it go: that ink, in the other layers too. */
const carry: Demo = {
	for: 5.2, still: 3.4,
	show: ({ t, palette }) => {
		const to: Spot = [148, 57], face = (ink: number) => (ink === SHARED ? palette[SWAP] : FIXED_PALETTE[ink]), lit = seg(t, .75, .95) - seg(t, 4.9, 5.2), more = seg(t, 2.75, 3) - seg(t, 4.9, 5.2), chip = seg(t, 1.45, 1.7) - seg(t, 3.3, 3.5), key: Spot = [184, 88];
		return (
			<>
				<Country figure={<><g opacity={more}><Shared color={palette[SWAP]} /></g><Layer of="figure" /><Layer of="figure" o={lit} fill={face} /></>} />
				<Orb name="inkAllLayers" at={key} k={1.05 * mix(.5, 1, chip)} o={chip} on={during(t, 2.65, 3.3)} />
				<Wave at={to} t={t} from={1.25} /><Wave at={key} t={t} from={2.7} />
				<Hand at={along(t, [[0, 208, 118], [.85, ...to], [1.7, ...to], [2.5, ...key], [3, ...key], [3.6, 214, 122]])} down={during(t, -.2, 1.2) + during(t, 2.55, 2.72)} o={seg(t, 0, .2) - seg(t, 3.4, 3.7)} />
				<Drop at={along(t, [[0, 208, 118], [.85, ...to]])} k={during(t, -.2, 1.2)} color={palette[SWAP]} />
			</>
		);
	},
};
const other: Demo = {
	for: 4.4, still: 2.4,
	show: ({ t, palette, paletteId, color }) => {
		const on = seg(t, 1, 1.4) - seg(t, 4, 4.35), now = on > .5;
		const shown = now && paletteId === 'primary' ? ALTERNATIVE_PALETTE : palette, chosen = Math.max(0, palette.indexOf(color)), key: Spot = [160, 34];
		return (
			<>
				<Country /><g opacity={on}><Country kinds={{ back: 'other', middle: 'other', figure: 'other', near: 'other', front: 'other' }} /></g>
				<Fan palette={shown} paletteId={now && paletteId === 'primary' ? 'alternative' : paletteId} chosen={chosen} color={shown[chosen]} born={now ? clamp((t - 1.15) / .7, 0, 1) : undefined} />
				<Orb name="otherPalette" at={key} k={1.05} on={during(t, .9, 1.15)} />
				<Press t={t} at={.9} on={key} from={[120, 100]} to={[112, 74]} />
			</>
		);
	},
};

/** The figure under a light, with its inks. */
function Lit({ x, y, k, light, palette, day }: { x: number; y: number; k: number; light: Light; palette: readonly string[]; day?: boolean }) {
	const night = useInks(palette), inks = day ? palette : night;
	return light.finish === 'flat' ? <Figure day={day} x={x} y={y} k={k} palette={palette} /> : <><Lights id="nu-lit" colors={figureInks(inks)} light={light} /><Figure x={x} y={y} k={k} palette={palette} fill={ink => `url(#nu-lit-${ink})`} /></>;
}
/** A finish of the core: its disc is tapped, and the layer takes it. */
function finishOf(to: Light['finish'], from: Light['finish'], behind?: ReactNode): Demo {
	const kinds: Light['finish'][] = ['flat', 'gradient', 'fade'];
	return {
		for: 4, still: 2.2,
		show: ({ t, palette, color }) => {
			const isOn = t > 1.05 && t < 3.8, now = isOn ? to : from, at = (i: number): Spot => [38, 32 + i * 41], pop = 1 + .05 * (during(t, 1.05, 1.2));
			return (
				<>
					{behind}
					<Lights id="nu-disc" colors={{ g: color }} light={{ finish: 'gradient' }} /><Lights id="nu-disc-f" colors={{ f: color }} light={{ finish: 'fade', intensity: 1 }} />
					<Lit x={172} y={73} k={1.4 * pop} light={{ finish: now, intensity: .8 }} palette={palette} day={!!behind} />
					{kinds.map((kind, i) => <Orb key={kind} at={at(i)} k={1}>{now === kind && <circle r={14.4} className="nu-hold" />}{kind === 'fade' && <circle r={10.5} fill="url(#nu-chequer)" />}<circle r={10.5} fill={kind === 'flat' ? color : kind === 'gradient' ? 'url(#nu-disc-g)' : 'url(#nu-disc-f-f)'} /></Orb>)}
					<Press t={t} at={.95} on={at(kinds.indexOf(to))} from={[84, 128]} to={[84, 118]} />
				</>
			);
		},
	};
}
const flat = finishOf('flat', 'gradient'), gradient = finishOf('gradient', 'flat'), fade = finishOf('fade', 'flat', <Country without={['figure', 'front']} />);

export const finish: Demo = {
	for: 6, still: 4.4,
	show: ({ t, palette, color }) => {
		const kind = t < 1 ? 'flat' : t < 2 ? 'gradient' : t < 2.9 ? 'fade' : 'gradient', C: Spot = [70, 74], angle = mix(-140, 20, seg(t, 3.9, 5.1)), a = angle * Math.PI / 180, r = 34, ball: Spot = kind === 'flat' ? C : [C[0] + Math.cos(a) * 21, C[1] + Math.sin(a) * 21];
		const light: Light = { finish: kind, angle, intensity: .8 };
		return (
			<>
				<Lights id="nu-core" colors={{ c: color }} light={light} />
				<circle cx={C[0]} cy={C[1]} r={50} className="nu-solid" />
				{kind === 'fade' && <circle cx={C[0]} cy={C[1]} r={r} fill="url(#nu-chequer)" />}
				<circle cx={C[0]} cy={C[1]} r={r} fill={kind === 'flat' ? color : 'url(#nu-core-c)'} />
				{kind !== 'flat' && <circle cx={ball[0]} cy={ball[1]} r={4.5} fill="#fff" stroke="#1b1b1a" strokeOpacity={.6} />}
				<Lit x={200} y={73} k={1.4} light={light} palette={palette} />
				{[.95, 1.95, 2.85].map(from => <Wave key={from} at={[C[0] + 6, C[1] + 8]} t={t} from={from} />)}
				<Hand at={t < 3.8 ? along(t, [[0, 118, 132], [.6, C[0] + 6, C[1] + 8], [3.3, C[0] + 6, C[1] + 8], [3.8, ...ball]]) : ball} down={during(t, .72, .9) + during(t, 1.72, 1.9) + during(t, 2.62, 2.8) + during(t, 3.75, 5.2)} o={seg(t, 0, .25) - seg(t, 5.4, 5.7)} />
			</>
		);
	},
};

/** In three layers: with «all» on, the finish is everybody's. */
const all: Demo = {
	for: 5.6, still: 4.6,
	show: ({ t, palette }) => {
		const a: Spot = [38, 46], b: Spot = [38, 100], one = t > .95 && t < 1.8, every = t > 3.45 && t < 5.4, on = seg(t, 2.25, 2.4) - seg(t, 5.4, 5.6);
		const lights = (is: boolean): Light => ({ finish: is ? 'gradient' : 'flat', intensity: .85 });
		return (
			<>
				<Lit x={122} y={56} k={.72} light={lights(every)} palette={palette} /><Lit x={238} y={50} k={.6} light={lights(every)} palette={palette} /><Lit x={182} y={78} k={1.2} light={lights(one || every)} palette={palette} />
				<Orb name="allLayers" at={a} on={on} k={1.1} />
				<Lights id="nu-disc" colors={{ g: palette[PINK] }} light={{ finish: 'gradient' }} />
				<Orb at={b} k={1.1}>{(one || every) && <circle r={14.4} className="nu-hold" />}<circle r={10.5} fill="url(#nu-disc-g)" /></Orb>
				<Press t={t} at={.85} on={b} from={[84, 130]} to={[70, 82]} /><Press t={t} at={2.2} on={a} from={[70, 82]} to={[64, 74]} /><Press t={t} at={3.35} on={b} from={[64, 74]} to={[82, 130]} />
			</>
		);
	},
};

const D: Spot = [74, 73], RIM = 40, MARKS = 51;
/** The dial: its paint, its marks and its ball, that says where the light goes and not where it comes from (hand.ts). */
function Dial({ light, color, ball, lit }: { light: Light; color: string; ball: Spot; /** From a point, how much of its rim is on. */ lit?: number }) {
	return (
		<>
			<Lights id="nu-face" colors={{ c: color }} light={light} />
			<circle cx={D[0]} cy={D[1]} r={60} className="nu-piece-body" />
			{Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, step = (i + 16) % 24; return lit !== undefined && step > 20 ? null : <circle key={i} cx={D[0] + Math.cos(a) * MARKS} cy={D[1] + Math.sin(a) * MARKS} r={lit !== undefined && step <= lit * 20 ? 1.9 : 1.1} className="nu-solid" opacity={lit === undefined ? .6 : step <= lit * 20 ? 1 : .35} />; })}
			<circle cx={D[0]} cy={D[1]} r={RIM} fill="url(#nu-face-c)" />
			<circle cx={ball[0]} cy={ball[1]} r={6} fill="#fff" stroke="#1b1b1a" strokeOpacity={.6} />
		</>
	);
}
const light: Demo = {
	for: 5, still: 2.4,
	show: ({ t, palette, color }) => {
		const angle = mix(-150, 30, seg(t, .9, 2.4)), strong = mix(.35, 1, seg(t, 2.7, 3.5) - seg(t, 4.6, 4.95)), a = angle * Math.PI / 180, r = mix(8, RIM - 4, strong), ball: Spot = [D[0] + Math.cos(a) * r, D[1] + Math.sin(a) * r], is: Light = { finish: 'gradient', angle, intensity: strong };
		return <><Dial light={is} color={color} ball={ball} /><Lit x={208} y={73} k={1.4} light={is} palette={palette} /><Hand at={t < .8 ? along(t, [[0, 130, 128], [.7, ...ball]]) : [ball[0] + 2, ball[1] + 3]} down={during(t, .75, 3.7)} o={seg(t, 0, .2) - seg(t, 4, 4.3)} /></>;
	},
};
/** The whole figure, for one single light. */
const ALL = { x: 0, y: 0, r: 46 };
const strength: Demo = {
	for: 4.8, still: 2.6,
	show: ({ t, palette, color }) => {
		const much = mix(.15, 1, seg(t, .9, 2.8) - seg(t, 4.3, 4.75)), a = (120 + 300 * much) * Math.PI / 180, dial: Light = { finish: 'gradient', radial: true, intensity: much, at: [-.4, -.45] }, is: Light = { ...dial, whole: ALL }, hand: Spot = [D[0] + Math.cos(a) * MARKS, D[1] + Math.sin(a) * MARKS];
		return <><Dial light={dial} color={color} lit={much} ball={[D[0] - .4 * RIM, D[1] - .45 * RIM]} /><Lit x={208} y={73} k={1.4} light={is} palette={palette} /><Hand at={t < .8 ? along(t, [[0, 20, 136], [.7, ...hand]]) : hand} down={during(t, .75, 3)} o={seg(t, 0, .2) - seg(t, 3.3, 3.6)} /></>;
	},
};
/** One of two, and then the other. */
const either = (names: [GlyphName, GlyphName], lights: [Light, Light]): Demo => ({
	for: 5, still: 3.2,
	show: ({ t, palette }) => {
		const two = t > 2.35 && t < 4.8 ? 1 : 0, at = (i: number): Spot => [38, 50 + i * 46], pop = 1 + .04 * during(t, 2.35, 2.5);
		return <><Lit x={172} y={73} k={1.45 * pop} light={lights[two]} palette={palette} />{names.map((name, i) => <Orb key={name} name={name} at={at(i)} on={i === two ? 1 : 0} k={1.12} />)}<Press t={t} at={2.25} on={at(1)} to={[84, 122]} /></>;
	},
});
const spread = either(['perShape', 'wholeLayer'], [{ finish: 'gradient', angle: 15, intensity: 1 }, { finish: 'gradient', angle: 15, intensity: 1, whole: ALL }]);
const way = either(['linear', 'radial'], [{ finish: 'gradient', angle: 15, intensity: 1, whole: ALL }, { finish: 'gradient', radial: true, intensity: 1, at: [-.1, -.3], whole: ALL }]);

export const INK_DEMOS = { carry, flat, gradient, fade, all, other, light, spread, way, strength };
