// The scenes of the layers: the strip and its options, with the drawing beside it answering; and the larger view.
import type { ReactNode } from 'react';
import type { GlyphName } from '../glyphs';
import { tabOutline } from '../layers/geometry';
import { mix } from '../springs';
import { Figure, Pane, Plane, type PlaneId } from './drawing';
import { along, during, H, Hand, Orb, Pic, Press, seg, Sheet, Slab, W, Wave, type Demo, type Spot } from './stage';

const SW = 46, SH = 32;
/** What there is on a layer, on its sheet. */
type On = PlaneId | 'figure' | 'both' | 'none';
function Painting({ of, palette }: { of: On; palette: readonly string[] }) {
	if (of === 'none') return null;
	return (
		<svg x={1} y={1} width={SW - 2} height={SH - 2} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
			{of === 'both' ? <><Plane of="near" /><Figure day x={W / 2 - 30} y={H / 2 - 16} k={1.1} palette={palette} /></> : of === 'figure' ? <Figure x={W / 2} y={H / 2} k={1.35} palette={palette} /> : <Plane of={of} />}
		</svg>
	);
}
const X = 238, YS = [116, 78, 40], BASE: On[] = ['middle', 'near', 'figure'];
const Strip = ({ children }: { children: ReactNode }) => <><Slab x={203} y={-20} w={66} h={186} />{children}</>;
function One({ of, y, on = 0, x = X, k = 1, o = 1, palette }: { of: On; y: number; on?: number; x?: number; k?: number; o?: number; palette: readonly string[] }) {
	return <g opacity={o} transform={`translate(${x} ${y}) scale(${k.toFixed(3)})`}><Sheet at={[0, 0]} w={SW} h={SH} on={on}><Painting of={of} palette={palette} /></Sheet></g>;
}
/** The drawing, at the left, with the same layers. */
const PANE = { x: 8, y: 14, w: 146, h: 118 }, AT: Spot = [179, 73];
function Seen({ palette, figure = 1, middle = 1, near = 1, sway = 0, still, children }: { palette: readonly string[]; figure?: number; middle?: number; near?: number; sway?: number; still?: number; children?: ReactNode }) {
	const go = (deep: number) => `translate(${(sway * deep).toFixed(2)} 0)`;
	return <Pane {...PANE}><Plane of="back" transform={go(5 * (still ?? 1))} /><Plane of="middle" o={middle} transform={go(9)} /><Plane of="near" o={near} transform={go(18)} /><Figure x={118 + sway * 30} y={54} k={.5} palette={palette} o={figure} />{children}</Pane>;
}

export const layers: Demo = {
	for: 4.2, still: 2.2,
	show: ({ t, palette }) => {
		const out = seg(t, .95, 1.35) - seg(t, 3.75, 4), w = 176, body = tabOutline(w), left = 203 - w * out, keys: GlyphName[] = ['trash', 'up', 'down', 'eye', 'pin'], tap = during(t, 1.95, 2.15), sheet: Spot = [X, 78];
		// The one of the middle goes up once.
		const up = seg(t, 2.1, 2.5) - seg(t, 3.9, 4.15), at = along(t, [[0, 214, 128], [.65, X, 80], [1.3, X, 80], [1.9, 203 - w + 64, 78], [2.5, 203 - w + 64, 78], [3, 203 - w + 90, 110]]);
		const y = (i: number) => (i === 1 ? mix(YS[1], YS[2], up) : i === 2 ? mix(YS[2], YS[1], up) : YS[0]);
		return (
			<>
				<Strip>
					<clipPath id="nu-help-tab"><rect x={0} y={40} width={204} height={76} /></clipPath>
					<g clipPath="url(#nu-help-tab)">
						<g transform={`translate(${left.toFixed(1)} 58)`} visibility={out > .01 ? undefined : 'hidden'}>
							<path d={body.body} className="nu-piece-fill" /><path d={body.edge} className="nu-piece-line" />
							{keys.map((name, i) => <g key={name}>{i === 1 && <circle cx={64} cy={20} r={14} className="nu-solid" opacity={tap * .12} />}<Pic name={name} at={[24 + i * 32 + (i ? 8 : 0), 20]} /></g>)}
						</g>
					</g>
					{[0, 2, 1].map(i => <One key={i} of={BASE[i]} y={y(i)} on={i === 1 ? 1 : 0} palette={palette} />)}
				</Strip>
				<Wave at={sheet} t={t} from={.85} /><Wave at={[203 - w + 64, 78]} t={t} from={2.12} />
				<Hand at={at} down={during(t, .65, .82) + during(t, 1.92, 2.08)} o={seg(t, 0, .25) - seg(t, 2.8, 3.1)} />
			</>
		);
	},
};

const add: Demo = {
	for: 4, still: 2.4,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.3) - seg(t, 3.7, 3.95);
		return <><Seen palette={palette} /><Strip>{[0, 1, 2].map(i => <One key={i} of={BASE[i]} y={YS[i] + 38 * k} on={i === 2 ? 1 - k : 0} palette={palette} />)}<One of="none" y={38} x={X} on={k} k={mix(.5, 1, k)} o={k} palette={palette} /></Strip><Orb name="plus" at={AT} on={during(t, .85, 1.1)} k={1.05} /><Press t={t} at={.85} on={AT} from={[172, 132]} to={[176, 120]} /></>;
	},
};
const picture: Demo = {
	for: 4.2, still: 2.8,
	show: ({ t, palette }) => {
		const k = seg(t, 1.1, 1.7) - seg(t, 3.9, 4.15);
		return <><Seen palette={palette} figure={k} /><Strip><One of="middle" y={118} palette={palette} /><One of="near" y={80} on={1 - k} palette={palette} /><One of="figure" x={mix(120, X, k)} y={mix(70, 40, k)} on={k} k={mix(2, 1, k)} o={k} palette={palette} /></Strip><Orb name="image" at={AT} on={during(t, .85, 1.1)} k={1.05} /><Press t={t} at={.85} on={AT} from={[172, 132]} to={[176, 122]} /></>;
	},
};
const duplicate: Demo = {
	for: 4, still: 2.4,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.35) - seg(t, 3.7, 3.95);
		return <><Seen palette={palette}><Figure x={mix(118, 170, k)} y={mix(54, 84, k)} k={.5} palette={palette} o={k} /></Seen><Strip><One of="near" y={mix(100, 118, k)} palette={palette} /><One of="figure" y={mix(56, 78, k)} on={1 - k} palette={palette} /><One of="figure" y={mix(56, 36, k)} on={k} o={k} palette={palette} /></Strip><Orb name="copy" at={AT} on={during(t, .85, 1.1)} k={1.05} /><Press t={t} at={.85} on={AT} from={[172, 132]} to={[176, 122]} /></>;
	},
};
const merge: Demo = {
	for: 4, still: 2.6,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.45), back = 1 - seg(t, 3.7, 3.95);
		return <><Seen palette={palette} /><g opacity={k > .98 ? back : 1}><Strip><One of="middle" y={mix(116, 100, k)} palette={palette} />{k < .98 ? <><One of="near" y={mix(78, 56, k)} palette={palette} /><One of="figure" y={mix(38, 56, k)} on={1} palette={palette} /></> : <One of="both" y={56} on={1} palette={palette} />}</Strip></g><Orb name="merge" at={AT} on={during(t, .85, 1.1)} k={1.05} /><Press t={t} at={.85} on={AT} from={[172, 132]} to={[176, 122]} /></>;
	},
};
const order: Demo = {
	for: 4.8, still: 1.9,
	show: ({ t, palette }) => {
		const a = seg(t, .95, 1.25), b = seg(t, 1.85, 2.15), home = seg(t, 4.4, 4.7), place = (a + b) * (1 - home), under = place < 1;
		// The figure starts behind the walker's plane and the hills, and comes out in front.
		const y = mix(YS[0], YS[1], Math.min(1, place)) + (YS[2] - YS[1]) * Math.max(0, place - 1);
		return (
			<>
				<Pane {...PANE}><Plane of="back" />{under && <Figure x={160} y={66} k={.8} palette={palette} />}<Plane of="middle" />{!under && place < 1.5 && <Figure x={160} y={66} k={.8} palette={palette} />}<Plane of="near" />{place >= 1.5 && <Figure x={160} y={66} k={.8} palette={palette} />}</Pane>
				<Strip><One of="middle" y={mix(YS[1], YS[0], Math.min(1, place))} palette={palette} /><One of="near" y={mix(YS[2], YS[1], Math.max(0, place - 1))} palette={palette} /><One of="figure" y={y} on={1} palette={palette} /></Strip>
				<Orb name="up" at={AT} on={during(t, .85, 1.05) + during(t, 1.75, 1.95)} k={1.05} /><Wave at={AT} t={t} from={1.85} />
				<Hand at={along(t, [[0, 172, 132], [.7, ...AT], [2.2, ...AT], [2.7, 176, 122]])} down={during(t, .8, 1) + during(t, 1.7, 1.9)} o={seg(t, 0, .2) - seg(t, 2.5, 2.8)} />
			</>
		);
	},
};
const eye: Demo = {
	for: 4, still: 1.9,
	show: ({ t, palette }) => {
		const off = seg(t, .95, 1.1) - seg(t, 2.75, 2.9);
		return <><Seen palette={palette} near={1 - off} /><Strip>{[0, 2, 1].map(i => <One key={i} of={BASE[i]} y={YS[i]} on={i === 1 ? 1 : 0} o={i === 1 ? 1 - off * .55 : 1} palette={palette} />)}</Strip><Orb name={off > .5 ? 'eyeOff' : 'eye'} at={AT} k={1.05} /><Press t={t} at={.85} on={AT} from={[172, 132]} to={AT} /><Press t={t} at={2.65} on={AT} from={AT} to={[172, 124]} /></>;
	},
};
const pin: Demo = {
	for: 6, still: 3.8,
	show: ({ t, palette }) => {
		const on = seg(t, 2.35, 2.5) - seg(t, 5.8, 6), still = 1 - (seg(t, 2.3, 2.6) - seg(t, 5.8, 6));
		return <><Seen palette={palette} sway={Math.sin(t * Math.PI * 2 / 3)} still={still * 2.4} /><Strip><One of="back" y={112} on={1} palette={palette} />{on > .5 && <circle cx={X - 20} cy={101} r={4} className="nu-knob" />}<One of="middle" y={70} palette={palette} /><One of="near" y={34} palette={palette} /></Strip><Orb name="pin" at={AT} on={on} k={1.05} /><Press t={t} at={2.25} on={AT} from={[172, 132]} to={[176, 124]} /></>;
	},
};
const trash: Demo = {
	for: 4, still: 2.2,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.25) - seg(t, 3.6, 3.9);
		return <><Seen palette={palette} figure={1 - k} /><Strip><One of="middle" y={mix(116, 96, k)} palette={palette} /><One of="near" y={mix(78, 54, k)} on={k} palette={palette} /><One of="figure" y={38} on={1 - k} k={mix(1, .6, k)} o={1 - k} palette={palette} /></Strip><Orb name="trash" at={AT} on={during(t, .85, 1.1)} k={1.05} /><Press t={t} at={.85} on={AT} from={[172, 132]} to={[176, 122]} /></>;
	},
};

const STACK: On[] = ['back', 'middle', 'near', 'figure'];
/** The larger view: `at`, the height of each sheet; `lit`, the one in hand. */
function Tower({ at, lit, off, palette, x = 24, rail = 226, only = STACK }: { at: number[]; lit: number; off?: number[]; palette: readonly string[]; x?: number; rail?: number; only?: On[] }) {
	const y = (p: number) => 112 - p * 24, drawn = only.map((of, i) => ({ of, i })).sort((a, b) => at[a.i] - at[b.i]);
	return (
		<>
			<line x1={rail} y1={14} x2={rail} y2={132} className="nu-rail" />
			{drawn.map(({ of, i }) => {
				const h = y(at[i]), hidden = off?.[i] ?? 0;
				return (
					<g key={i}>
						<line x1={x + 113} y1={h + 9} x2={rail} y2={h + 9} className="nu-rail" />
						<g transform={`matrix(.886 -.23 .5 .43 ${x} ${h + 5}) scale(2)`} opacity={1 - hidden * .55}><rect width={SW} height={SH} rx={3.5} className="nu-mini" fillOpacity={i === lit ? .86 : .5} /><g opacity={1 - hidden}><Painting of={of} palette={palette} /></g><rect width={SW} height={SH} rx={3.5} className={i === lit ? 'nu-mini-on' : 'nu-mini-edge'} style={{ strokeWidth: i === lit ? 1.1 : .6 }} /></g>
						<circle cx={rail} cy={h + 9} r={i === lit ? 6 : 4} className="nu-knob" />
					</g>
				);
			})}
		</>
	);
}
const railY = (p: number) => 121 - p * 24;
const THREE: On[] = ['middle', 'near', 'figure'];
export const depth: Demo = {
	for: 4.6, still: 2.3,
	show: ({ t, palette }) => {
		const up = seg(t, 1, 2) - seg(t, 4.1, 4.5), p = 2 + 1.3 * up, at: Spot = [226, railY(p)];
		return <><Tower at={[0, 1, p]} lit={2} only={THREE} palette={palette} /><Hand at={t < 1 ? along(t, [[0, 250, 116], [.7, ...at]]) : t < 2.6 ? at : along(t, [[2.6, 226, railY(3.3)], [3.1, 252, 60]])} down={during(t, .7, 2.35)} o={seg(t, 0, .25) - seg(t, 2.8, 3.1)} /></>;
	},
};
/** Beside it, what the camera of CINEMA sees of the same. */
const closer: Demo = {
	for: 5, still: 2.6,
	show: ({ t, palette }) => {
		const go = seg(t, .9, 2.1) - seg(t, 4.5, 4.9), p = 2 + 1.5 * go, sway = Math.sin(t * 2.5), k = 1 + .55 * go;
		return (
			<>
				<Pane x={8} y={14} w={122} h={118}><Plane of="back" transform={`translate(${sway * 3} 0)`} /><Plane of="middle" transform={`translate(${sway * 6} 0)`} /><Plane of="near" transform={`translate(${sway * 12} 0)`} /><Figure x={128 + sway * mix(16, 40, go)} y={60} k={.62 * k} palette={palette} /></Pane>
				<g transform="translate(118 0)"><Mini at={[0, 1, p]} lit={2} palette={palette} /></g>
				<Hand at={along(t, [[0, 262, 126], [.7, 252, railY(2)], [.9, 252, railY(2)], [2.1, 252, railY(3.5)], [2.7, 252, railY(3.5)], [3.2, 262, 70]])} down={during(t, .75, 2.4)} o={seg(t, 0, .2) - seg(t, 2.9, 3.2)} />
			</>
		);
	},
};
/** The same tower, narrow. */
function Mini({ at, lit, palette }: { at: number[]; lit: number; palette: readonly string[] }) {
	return (
		<>
			<line x1={134} y1={14} x2={134} y2={132} className="nu-rail" />
			{THREE.map((of, i) => { const h = 112 - at[i] * 24; return <g key={i}><line x1={92} y1={h + 9} x2={134} y2={h + 9} className="nu-rail" /><g transform={`matrix(.886 -.23 .5 .43 21 ${h + 3}) scale(1.34)`}><rect width={SW} height={SH} rx={3.5} className="nu-mini" fillOpacity={.8} /><Painting of={of} palette={palette} /><rect width={SW} height={SH} rx={3.5} className={i === lit ? 'nu-mini-on' : 'nu-mini-edge'} style={{ strokeWidth: i === lit ? 1.4 : .8 }} /></g><circle cx={134} cy={h + 9} r={i === lit ? 6 : 4} className="nu-knob" /></g>; })}
		</>
	);
}
const pass: Demo = {
	for: 5.2, still: 3.3,
	show: ({ t, palette }) => {
		// It catches on the next one, the hand goes on, and it goes past.
		const hand = 1 + seg(t, .9, 1.7) * .9 + seg(t, 2.1, 2.6) * .7, home = seg(t, 4.7, 5.1), past = seg(t, 2.5, 2.62), p = mix(mix(Math.min(hand, 1.86), 2.75, past), 1, home), other = mix(mix(2, 1.4, past), 2, home), caught = during(t, 1.6, 2.5);
		return <><Tower at={[0, p, other]} lit={1} only={['middle', 'figure', 'near']} palette={palette} /><circle cx={226} cy={railY(1.95)} r={10 + 3 * Math.sin(t * 9)} className="nu-hold" opacity={caught * .8} /><Hand at={t < .9 ? along(t, [[0, 250, 128], [.7, 226, railY(1)]]) : along(t, [[2.9, 226, railY(hand)], [3.5, 254, 60]])} down={during(t, .7, 3)} o={seg(t, 0, .2) - seg(t, 3.3, 3.6)} /></>;
	},
};
const home: Demo = {
	for: 4.2, still: 2.4,
	show: ({ t, palette }) => {
		const p = mix(3.5, 2, seg(t, 1.35, 1.8) - seg(t, 3.8, 4.15));
		return <><Tower at={[0, 1, p]} lit={2} only={THREE} palette={palette} /><Wave at={[118, 26]} t={t} from={.95} /><Wave at={[118, 26]} t={t} from={1.25} /><Hand at={along(t, [[0, 176, 110], [.7, 118, 26], [1.5, 118, 26], [2.1, 178, 24]])} down={during(t, .75, .88, .1) + during(t, 1.08, 1.2, .1)} o={seg(t, 0, .2) - seg(t, 1.9, 2.2)} /></>;
	},
};
const eyes: Demo = {
	for: 4.4, still: 2.9,
	show: ({ t, palette }) => {
		const a = seg(t, .95, 1.1) - seg(t, 4.1, 4.35), b = seg(t, 2.05, 2.2) - seg(t, 4.1, 4.35), key = (i: number): Spot => [252, railY(i * 1.35)];
		return <><Tower at={[0, 1.35, 2.7]} lit={2} off={[0, a, b]} only={THREE} palette={palette} rail={214} />{[0, a, b].map((off, i) => <Pic key={i} name={off > .5 ? 'eyeOff' : 'eye'} at={key(i)} size={22} />)}<Press t={t} at={.85} on={key(1)} from={[240, 134]} to={key(1)} /><Press t={t} at={1.95} on={key(2)} from={key(1)} to={[236, 20]} /></>;
	},
};
const crown: Demo = {
	for: 4.6, still: 2.6,
	show: ({ t, palette }) => {
		const go = seg(t, .95, 1.35) - seg(t, 4.2, 4.5), keys: GlyphName[] = ['trash', 'up', 'down', 'pin'], at = (i: number): Spot => [[26, 122, 158, 194][i], 21];
		return <><g transform="translate(0 22) scale(1 .86)"><Tower at={[0, mix(1.2, 2.4, go), mix(2.4, 1.2, go)]} lit={1} only={['middle', 'figure', 'near']} palette={palette} /></g><Slab x={8} y={4} w={208} h={34} />{keys.map((name, i) => <g key={name}><circle cx={at(i)[0]} cy={21} r={14} className="nu-solid" opacity={i === 1 ? during(t, .85, 1.05) * .14 : 0} /><Pic name={name} at={at(i)} size={21} /></g>)}<Press t={t} at={.85} on={at(1)} from={[176, 110]} to={[150, 62]} /></>;
	},
};

export const LAYER_DEMOS = { add, picture, duplicate, merge, order, eye, pin, trash, closer, pass, home, eyes, crown };
