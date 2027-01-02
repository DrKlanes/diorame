// The scenes of the palette: its colours, its finishes and, beside it, the light.
import type { ReactNode } from 'react';
import { ALTERNATIVE_PALETTE, FIXED_PALETTE } from '../../../../constants/palette';
import { basePath, BOX, corePath, PLACES, swatchPath } from '../fan';
import { FinishSign } from '../finishSign';
import type { GlyphName } from '../glyphs';
import { clamp, mix } from '../springs';
import { Country, Figure, figureInks, Layer, Lights, SHARED, Shared, SWAP, useInks, type Light } from './drawing';
import { along, during, H, Hand, Orb, Pic, Press, seg, W, Wave, type Demo, type Look, type Spot } from './stage';

export const DROP = 'M1.8 -41.6C3.1 -35.6 7.7 -30.6 11.7 -25.3C15.2 -20.7 17.2 -16.5 16.3 -11.4C15 -4 8.1 0.2 0.2 0C-8.6 -0.2 -15.6 -5.3 -16.3 -13C-16.7 -18.7 -13.6 -22.9 -9.9 -27.3C-6.2 -31.7 -3.7 -35.6 -2.9 -41.1C-2.4 -43.8 1.1 -44.2 1.8 -41.6Z';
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
/** The ring of the eyedropper: above, what it has found. */
const Found = ({ at, k, color, now }: { at: Spot; k: number; color: string; now: string }) => (
	<g transform={`translate(${at[0]} ${at[1]}) scale(${(.72 * mix(.8, 1, k)).toFixed(3)})`} opacity={k}>
		<circle className="nu-base" r={38.5} />
		{[now, color].map((ink, i) => <circle key={i} r={27.5} fill="none" stroke={ink} strokeWidth={17} pathLength={200} strokeDasharray="100 100" strokeDashoffset={-100 * i} />)}
		<rect className="nu-thread" x={-37} y={-1} width={74} height={2} /><circle className="nu-rim" data-hub r={19} />
		<Pic name="dropper" at={[0, 0]} />
	</g>
);
/** The blue of the lake, and the drawing in the inks of the palette in hand. */
const LAKE = 12, INKS_OF = { primary: undefined, alternative: { back: 'other', middle: 'other', figure: 'other', near: 'other', front: 'other' } } as const;
/** Held still on an ink, and it is the one in hand. */
const pick: Demo = {
	for: 4.6, still: 2.1,
	show: ({ t, palette, paletteId, color }) => {
		const to: Spot = [62, 96], k = during(t, 1.5, 2.75), has = t > 2.9 && t < 4.35, now = has ? palette[LAKE] : color;
		return (
			<>
				<Country kinds={INKS_OF[paletteId]} />
				<Fan palette={palette} paletteId={paletteId} chosen={palette.indexOf(now)} color={now} />
				<Wave at={[CORNER[0] - 29 * FAN_K, CORNER[1] - 29 * FAN_K]} t={t} from={2.9} />
				<Hand at={along(t, [[0, 92, 138], [.8, ...to], [2.9, ...to], [3.5, 92, 138]])} down={during(t, .75, 2.75)} o={seg(t, 0, .25) - seg(t, 3.2, 3.5)} />
				<Found at={[to[0], to[1] - 56]} k={k} color={palette[LAKE]} now={color} />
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
				<Country /><g opacity={on}><Country kinds={INKS_OF.alternative} /></g>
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
type Kind = Light['finish'];
const KINDS: Kind[] = ['flat', 'gradient', 'fade'];
/** The sign of a finish, as it is in the core. */
const Sign = ({ kind, at, on, k = 1 }: { kind: Kind; at: Spot; on: boolean; k?: number }) => (
	<g transform={`translate(${at[0]} ${at[1]}) scale(${k})`}>
		<circle r={17.5} className="nu-solid" />
		{on && <circle r={14.4} className="nu-sign-hold" />}
		<g transform="scale(1.3)"><FinishSign finish={kind} /></g>
	</g>
);
/** A finish of the core: its sign is tapped, and the layer takes it. */
function finishOf(to: Kind, from: Kind, behind?: ReactNode): Demo {
	return {
		for: 4, still: 2.2,
		show: ({ t, palette }) => {
			const isOn = t > 1.05 && t < 3.8, now = isOn ? to : from, at = (i: number): Spot => [38, 32 + i * 41], pop = 1 + .05 * (during(t, 1.05, 1.2));
			return (
				<>
					{behind}
					<Lit x={172} y={73} k={1.4 * pop} light={{ finish: now, intensity: .8 }} palette={palette} day={!!behind} />
					{KINDS.map((kind, i) => <Sign key={kind} kind={kind} at={at(i)} on={now === kind} />)}
					<Press t={t} at={.95} on={at(KINDS.indexOf(to))} from={[84, 128]} to={[84, 118]} />
				</>
			);
		},
	};
}
const flat = finishOf('flat', 'gradient'), gradient = finishOf('gradient', 'flat'), fade = finishOf('fade', 'flat', <Country without={['figure', 'front']} />);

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
				<Sign kind="gradient" at={b} k={1.1} on={one || every} />
				<Press t={t} at={.85} on={b} from={[84, 130]} to={[70, 82]} /><Press t={t} at={2.2} on={a} from={[70, 82]} to={[64, 74]} /><Press t={t} at={3.35} on={b} from={[64, 74]} to={[82, 130]} />
			</>
		);
	},
};

const D: Spot = [74, 73], RIM = 40, MARKS = 51, MIDDLE = '#999999';
/** The dial: its greys, its marks and its ball, that says where the light goes and not where it comes from (hand.ts). */
function Dial({ light, ball, lit }: { light: Light; ball: Spot; /** From a point, how much of its rim is on. */ lit?: number }) {
	return (
		<>
			<Lights id="nu-face" colors={{ c: MIDDLE }} light={{ ...light, finish: 'gradient' }} />
			<circle cx={D[0]} cy={D[1]} r={60} className="nu-piece-body" />
			{Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, step = (i + 16) % 24; return lit !== undefined && step > 20 ? null : <circle key={i} cx={D[0] + Math.cos(a) * MARKS} cy={D[1] + Math.sin(a) * MARKS} r={lit !== undefined && step <= lit * 20 ? 1.9 : 1.1} className="nu-solid" opacity={lit === undefined ? .6 : step <= lit * 20 ? 1 : .35} />; })}
			<circle cx={D[0]} cy={D[1]} r={RIM} fill="url(#nu-face-c)" />
			<circle cx={ball[0]} cy={ball[1]} r={6} fill="#fff" stroke="#1b1b1a" strokeOpacity={.6} />
		</>
	);
}
/** A sign of the core, and its dial comes out; the loaded colour puts it away. */
export const finish: Demo = {
	for: 6, still: 3.6,
	show: ({ t, palette, color }) => {
		const C: Spot = [52, 92], isOn = t > 1.05 && t < 5.8, at = (i: number): Spot => [C[0] + Math.cos((-172 + i * 41) * Math.PI / 180) * 41, C[1] + Math.sin((-172 + i * 41) * Math.PI / 180) * 41], on = at(1), come = seg(t, 1.05, 1.25) - seg(t, 5.05, 5.2);
		const angle = mix(-140, 20, seg(t, 2.3, 3.6)), a = angle * Math.PI / 180, ball: Spot = [D[0] + Math.cos(a) * 25, D[1] + Math.sin(a) * 25], light: Light = { finish: isOn ? 'gradient' : 'flat', angle, intensity: .8 };
		// The dial is drawn in its own place, and here it is smaller and farther to the right.
		const k = .72, [dx, dy] = [147 - D[0] * k, 62 - D[1] * k], held: Spot = [ball[0] * k + dx, ball[1] * k + dy];
		return (
			<>
				<Lights id="nu-core" colors={{ c: color }} light={light} />
				<circle cx={C[0]} cy={C[1]} r={56} className="nu-solid" />
				<circle cx={C[0] + 6} cy={C[1] + 12} r={23} fill={isOn ? 'url(#nu-core-c)' : color} />
				{KINDS.map((kind, i) => <g key={kind} transform={`translate(${at(i)[0].toFixed(1)} ${at(i)[1].toFixed(1)})`}>{kind === light.finish && <circle r={11.5} className="nu-sign-hold" />}<FinishSign finish={kind} /></g>)}
				<g opacity={come} transform={`translate(${dx} ${dy}) scale(${k})`}><Dial light={light} ball={ball} /></g>
				<Lit x={232} y={76} k={1.2} light={light} palette={palette} />
				<Wave at={on} t={t} from={1} /><Wave at={[C[0] + 6, C[1] + 12]} t={t} from={5} />
				<Hand at={t < 2.2 ? along(t, [[0, 118, 138], [.7, ...on], [1.3, ...on], [2, ...held]]) : t < 3.9 ? held : along(t, [[3.9, ...held], [4.7, C[0] + 6, C[1] + 12]])} down={during(t, .8, .98) + during(t, 2.1, 3.75) + during(t, 4.8, 4.98)} o={seg(t, 0, .25) - seg(t, 5.4, 5.7)} />
			</>
		);
	},
};

const light: Demo = {
	for: 5, still: 2.4,
	show: ({ t, palette }) => {
		const angle = mix(-150, 30, seg(t, .9, 2.4)), strong = mix(.35, 1, seg(t, 2.7, 3.5) - seg(t, 4.6, 4.95)), a = angle * Math.PI / 180, r = mix(8, RIM - 4, strong), ball: Spot = [D[0] + Math.cos(a) * r, D[1] + Math.sin(a) * r], is: Light = { finish: 'gradient', angle, intensity: strong };
		return <><Dial light={is} ball={ball} /><Lit x={208} y={73} k={1.4} light={is} palette={palette} /><Hand at={t < .8 ? along(t, [[0, 130, 128], [.7, ...ball]]) : [ball[0] + 2, ball[1] + 3]} down={during(t, .75, 3.7)} o={seg(t, 0, .2) - seg(t, 4, 4.3)} /></>;
	},
};
/** The whole figure, for one single light. */
const ALL = { x: 0, y: 0, r: 46 };
const strength: Demo = {
	for: 4.8, still: 2.6,
	show: ({ t, palette }) => {
		const much = mix(.15, 1, seg(t, .9, 2.8) - seg(t, 4.3, 4.75)), a = (120 + 300 * much) * Math.PI / 180, dial: Light = { finish: 'gradient', radial: true, intensity: much, at: [-.4, -.45] }, is: Light = { ...dial, whole: ALL }, hand: Spot = [D[0] + Math.cos(a) * MARKS, D[1] + Math.sin(a) * MARKS];
		return <><Dial light={dial} lit={much} ball={[D[0] - .4 * RIM, D[1] - .45 * RIM]} /><Lit x={208} y={73} k={1.4} light={is} palette={palette} /><Hand at={t < .8 ? along(t, [[0, 20, 136], [.7, ...hand]]) : hand} down={during(t, .75, 3)} o={seg(t, 0, .2) - seg(t, 3.3, 3.6)} /></>;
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

export const INK_DEMOS = { carry, pick, flat, gradient, fade, all, other, light, spread, way, strength };
