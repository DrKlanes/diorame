// The scenes of the layers: the strip and its options, with the drawing beside it answering; and the larger view.
import type { ReactNode } from 'react';
import type { GlyphName } from '../glyphs';
import { claspOf, GRIP_DOTS, GRIP_SIX, gripPath, tabOutline } from '../layers/geometry';
import { mix } from '../springs';
import { Figure, HOME, Layer, Pane, type LayerId } from './drawing';
import { along, during, H, Hand, Orb, Pic, Press, seg, Sheet, Slab, W, Wave, type Demo, type Spot } from './stage';

const SW = 46, SH = 32;
/** What there is on a layer, on its sheet. */
type On = LayerId | 'both' | 'none';
function Painting({ of, palette }: { of: On; palette: readonly string[] }) {
	if (of === 'none') return null;
	return (
		<svg x={1} y={1} width={SW - 2} height={SH - 2} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
			{of === 'both' ? <><Figure {...HOME} palette={palette} /><Layer of="front" /></> : of === 'figure' ? <Figure x={W / 2} y={H / 2} k={1.5} palette={palette} /> : <Layer of={of as LayerId} />}
		</svg>
	);
}
const X = 241, EDGE = 197, YS = [116, 78, 40], EYE_X = 205, BASE: On[] = ['middle', 'figure', 'front'];
const Strip = ({ children }: { children: ReactNode }) => <><Slab x={EDGE} y={-20} w={72} h={186} />{children}</>;
/** The eye of a sheet, between it and the edge. */
const Eye = ({ y, off = 0, o = 1 }: { y: number; off?: number; o?: number }) => <g opacity={o * (1 - .66 * off)}><Pic name={off > .5 ? 'eyeOff' : 'eye'} at={[EYE_X, y]} size={12} /></g>;
function One({ of, y, on = 0, x = X, k = 1, o = 1, off, palette }: { of: On; y: number; on?: number; x?: number; k?: number; o?: number; /** Hidden. */ off?: number; palette: readonly string[] }) {
	return <>{x === X && <Eye y={y} off={off} o={o} />}<g opacity={o * (1 - .55 * (off ?? 0))} transform={`translate(${x} ${y}) scale(${k.toFixed(3)})`}><Sheet at={[0, 0]} w={SW} h={SH} on={on}><Painting of={of} palette={palette} /></Sheet></g></>;
}
/** The drawing, at the left, with the same layers. */
const PANE = { x: 8, y: 14, w: 146, h: 118 }, AT: Spot = [175, 73];
/** What is over the sheets, larger and beside them: the larger view, alone, the line, and the four. `at`: where each one is. */
const HEAD = { x: 134, y: 28, w: 58, h: 90 }, BY_HEAD = { ...PANE, w: 122 }, FOUR = { plus: [150, 77], duplicate: [176, 77], merge: [150, 102], trash: [176, 102] } satisfies Partial<Record<GlyphName, Spot>>;
function Head({ on }: { on: number }) {
	return (
		<>
			<Slab {...HEAD} /><Pic name="layers" at={[163, 45]} size={20} /><rect x={156} y={59.6} width={14} height={1.4} rx={.7} fill="var(--nu-grey)" />
			{(Object.keys(FOUR) as (keyof typeof FOUR)[]).map(name => { const [x, y] = FOUR[name], k = name === 'plus' ? on : 0; return <g key={name}><circle cx={x} cy={y} r={12 * mix(.72, 1, k)} className="nu-solid" opacity={k} /><g className={k > .5 ? 'nu-on-ink' : undefined}><Pic name={name} at={[x, y]} size={20} /></g></g>; })}
		</>
	);
}
/** What comes out of the chosen sheet, `w` px of it at the height of that one: its options, from `from` on and `by` px apart. */
function Tab({ y, w, keys, from = 20, by, out = 1, press, on = 0, line }: { y: number; w: number; keys: GlyphName[]; from?: number; by: number; out?: number; press: GlyphName; on?: number; /** After how many of them there is a line. */ line?: number }) {
	const { body, edge } = tabOutline(w), x = (i: number) => from + i * by + (line && i >= line ? 8 : 0);
	return (
		<>
			<clipPath id="nu-help-tab"><rect x={0} y={0} width={EDGE + 1} height={H} /></clipPath>
			<g clipPath="url(#nu-help-tab)">
				<g transform={`translate(${(EDGE - w * out).toFixed(1)} ${y - 20})`} visibility={out > .01 ? undefined : 'hidden'}>
					<path d={body} className="nu-piece-fill" /><path d={edge} className="nu-piece-line" />
					{line && <path d={`M${x(line) - by / 2 - 4} 13V27`} className="nu-thread" />}
					{keys.map((name, i) => <g key={name}>{name === press && <circle cx={x(i)} cy={20} r={13} className="nu-solid" opacity={on * .14} />}<Pic name={name} at={[x(i), 20]} size={20} /></g>)}
				</g>
			</g>
		</>
	);
}
/** The three that have to do with a whole layer, as they are in its options; one of them, pressed. */
const MAKING: GlyphName[] = ['trash', 'merge', 'duplicate'], BY_TAB = { ...PANE, w: 98 }, OUT = 84;
function Made({ t, y, press }: { t: number; y: number; press: GlyphName }) {
	const at: Spot = [EDGE - OUT + 20 + MAKING.indexOf(press) * 24, y];
	return <><Tab y={y} w={OUT} by={24} keys={MAKING} press={press} on={during(t, .85, 1.1)} /><Press t={t} at={.85} on={at} from={[150, 132]} to={[154, 122]} /></>;
}
function Seen({ pane = PANE, figure = 1, front = 1, sway = 0, still = 1, children }: { pane?: typeof PANE;  figure?: number; front?: number; sway?: number; still?: number; /** Right over the figure. */ children?: ReactNode }) {
	const go = (deep: number) => `translate(${(sway * deep).toFixed(2)} 0)`;
	return <Pane {...pane}><Layer of="back" transform={go(5 * still)} /><Layer of="middle" transform={go(9)} /><Layer of="figure" o={figure} transform={go(16)} />{children}<Layer of="front" o={front} transform={go(26)} /></Pane>;
}

export const layers: Demo = {
	for: 4.2, still: 2.2,
	show: ({ t, palette, inCinema }) => {
		// In CINEMA no layer is made or taken away.
		const out = seg(t, .95, 1.35) - seg(t, 3.75, 4), is = inCinema ? { w: 112, by: 32, from: 24, keys: ['up', 'down', 'pin'] as GlyphName[] } : { w: 178, by: 23, from: 18, keys: [...MAKING, 'up', 'down', 'pin', 'solo'] as GlyphName[], line: 3 }, sheet: Spot = [X, 78];
		const key: Spot = [EDGE - is.w + is.from + (inCinema ? 0 : 3 * is.by + 8), 78];
		// The one of the middle goes up once, and its options stay.
		const up = seg(t, 2.1, 2.5) - seg(t, 3.9, 4.15), at = along(t, [[0, 214, 128], [.65, X, 80], [1.3, X, 80], [1.9, ...key], [2.2, ...key], [2.8, key[0] + 26, 116]]);
		const y = (i: number) => (i === 1 ? mix(YS[1], YS[2], up) : i === 2 ? mix(YS[2], YS[1], up) : YS[0]);
		return (
			<>
				<Strip>
					<Tab y={YS[1]} {...is} out={out} press="up" on={during(t, 1.95, 2.15)} />
					{[0, 2, 1].map(i => <One key={i} of={BASE[i]} y={y(i)} on={i === 1 ? 1 : 0} palette={palette} />)}
				</Strip>
				<Wave at={sheet} t={t} from={.85} /><Wave at={key} t={t} from={2.12} />
				<Hand at={at} down={during(t, .65, .82) + during(t, 1.92, 2.08)} o={seg(t, 0, .25) - seg(t, 2.8, 3.1)} />
			</>
		);
	},
};

const add: Demo = {
	for: 4, still: 2.4,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.3) - seg(t, 3.7, 3.95);
		return <><Seen pane={BY_HEAD} /><Strip>{[0, 1, 2].map(i => <One key={i} of={BASE[i]} y={YS[i] + 38 * k} on={i === 2 ? 1 - k : 0} palette={palette} />)}<One of="none" y={38} x={X} on={k} k={mix(.5, 1, k)} o={k} palette={palette} /></Strip><Head on={during(t, .85, 1.1)} /><Press t={t} at={.85} on={FOUR.plus} from={[172, 138]} to={[176, 128]} /></>;
	},
};
/** From the menu of the file: the row after the one that opens. */
const ROWS = [38, 26, 52, 34], ROW: Spot = [48, 95];
const picture: Demo = {
	for: 4.2, still: 2.8,
	show: ({ t, palette }) => {
		const k = seg(t, 1.1, 1.7) - seg(t, 3.9, 4.15), on = during(t, .85, 1.1);
		return (
			<>
				<Seen pane={{ x: 98, y: 27, w: 98, h: 92 }} figure={k} front={0} />
				<Strip><One of="back" y={118} palette={palette} /><One of="middle" y={80} on={1 - k} palette={palette} /></Strip>
				<Slab x={8} y={10} w={80} h={126} /><Pic name="file" at={[26, 27]} size={20} /><Pic name="save" at={[54, 27]} size={20} />
				<rect x={12} y={ROW[1] - 11} width={72} height={22} rx={8} className="nu-solid" opacity={on * .14} />
				{ROWS.map((w, i) => <rect key={i} x={18} y={49 + i * 22} width={w} height={4} rx={2} className="nu-solid" opacity={i === 2 ? .9 : .3} />)}
				<One of="figure" x={mix(ROW[0], X, k)} y={mix(ROW[1], 40, k)} on={k} k={mix(.6, 1, k)} o={k} palette={palette} />
				<Press t={t} at={.85} on={ROW} from={[88, 138]} to={[84, 124]} />
			</>
		);
	},
};
const duplicate: Demo = {
	for: 4, still: 2.4,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.35) - seg(t, 3.7, 3.95);
		return <><Seen pane={BY_TAB} front={0}><Layer of="figure" o={k} transform={`translate(${30 * k} ${14 * k})`} /></Seen><Strip><One of="middle" y={mix(96, 124, k)} palette={palette} /><One of="figure" y={mix(46, 86, k)} on={1 - k} palette={palette} /><One of="figure" y={46} on={1} o={k} palette={palette} /></Strip><Made t={t} y={46} press="duplicate" /></>;
	},
};
const merge: Demo = {
	for: 4, still: 2.6,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.45), back = 1 - seg(t, 3.7, 3.95);
		return <><Seen pane={BY_TAB} /><g opacity={k > .98 ? back : 1}><Strip><One of="middle" y={mix(120, 84, k)} palette={palette} />{k < .98 ? <><One of="figure" y={mix(82, 42, k)} palette={palette} /><One of="front" y={42} on={1} palette={palette} /></> : <One of="both" y={42} on={1} palette={palette} />}</Strip></g><Made t={t} y={42} press="merge" /></>;
	},
};
const order: Demo = {
	for: 4.8, still: 1.9,
	show: ({ t, palette }) => {
		const a = seg(t, .95, 1.25), b = seg(t, 1.85, 2.15), home = seg(t, 4.4, 4.7), place = (a + b) * (1 - home), at = place < 1 ? 1 : place < 1.5 ? 2 : 3;
		// The figure starts behind the sky and the trees, and comes out in front of both.
		const y = mix(YS[0], YS[1], Math.min(1, place)) + (YS[2] - YS[1]) * Math.max(0, place - 1);
		return (
			<>
				<Pane {...PANE}>{(['back', 'middle', 'front'] as const).flatMap((of, i) => [<Layer key={of} of={of} />, at === i + 1 && <Layer key="figure" of="figure" transform={`translate(${188 - HOME.x} ${62 - HOME.y})`} />])}</Pane>
				<Strip><One of="middle" y={mix(YS[1], YS[0], Math.min(1, place))} palette={palette} /><One of="front" y={mix(YS[2], YS[1], Math.max(0, place - 1))} palette={palette} /><One of="figure" y={y} on={1} palette={palette} /></Strip>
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
		// Not the chosen one, that goes on being it.
		const at: Spot = [EYE_X, YS[1]];
		return <><Seen figure={1 - off} /><Strip>{[0, 1, 2].map(i => <One key={i} of={BASE[i]} y={YS[i]} on={i === 2 ? 1 : 0} off={i === 1 ? off : 0} palette={palette} />)}</Strip><Press t={t} at={.85} on={at} from={[172, 132]} to={at} /><Press t={t} at={2.65} on={at} from={at} to={[172, 124]} /></>;
	},
};
const solo: Demo = {
	for: 4.4, still: 2,
	show: ({ t, palette }) => {
		const on = seg(t, .95, 1.1) - seg(t, 3.15, 3.3);
		// What is left out is only dimmed on its sheet: its eye stays as it was.
		return (
			<>
				<Pane {...PANE}><g opacity={1 - on}><Layer of="back" /><Layer of="middle" /></g><Layer of="figure" /><Layer of="front" o={1 - on} /></Pane>
				<Strip>{[0, 1, 2].map(i => <g key={i} opacity={i === 1 ? 1 : 1 - .55 * on}><One of={BASE[i]} y={YS[i]} on={i === 1 ? 1 : 0} palette={palette} /></g>)}</Strip>
				<Orb name="solo" at={AT} on={on} k={1.05} /><Press t={t} at={.85} on={AT} from={[172, 132]} to={AT} /><Press t={t} at={3.05} on={AT} from={AT} to={[176, 124]} />
			</>
		);
	},
};
const pin: Demo = {
	for: 6, still: 3.8,
	show: ({ t, palette }) => {
		const on = seg(t, 2.35, 2.5) - seg(t, 5.8, 6), still = 1 - (seg(t, 2.3, 2.6) - seg(t, 5.8, 6));
		return <><Seen sway={Math.sin(t * Math.PI * 2 / 3)} still={still * 2.4} /><Strip><One of="back" y={112} on={1} palette={palette} />{on > .5 && <circle cx={X - 20} cy={101} r={4} className="nu-knob" />}<One of="middle" y={70} palette={palette} /><One of="figure" y={34} palette={palette} /></Strip><Orb name="pin" at={AT} on={on} k={1.05} /><Press t={t} at={2.25} on={AT} from={[172, 132]} to={[176, 124]} /></>;
	},
};
const trash: Demo = {
	for: 4, still: 2.2,
	show: ({ t, palette }) => {
		const k = seg(t, .95, 1.25) - seg(t, 3.6, 3.9);
		return <><Seen pane={BY_TAB} front={1 - k} /><Strip><One of="middle" y={mix(120, 84, k)} palette={palette} /><One of="figure" y={mix(82, 42, k)} on={k} palette={palette} /><One of="front" y={42} on={1 - k} k={mix(1, .6, k)} o={1 - k} palette={palette} /></Strip><Made t={t} y={42} press="trash" /></>;
	},
};

/** The larger view: `at`, the height of each sheet; `lit`, the ones in hand. */
function Tower({ at, lit, off, palette, x = 24, rail = 226, only }: { at: number[]; lit: number[]; off?: number[]; palette: readonly string[]; x?: number; rail?: number; only: On[] }) {
	const y = (p: number) => 112 - p * 24, drawn = only.map((of, i) => ({ of, i })).sort((a, b) => at[a.i] - at[b.i]);
	return (
		<>
			<line x1={rail} y1={14} x2={rail} y2={132} className="nu-rail" />
			{drawn.map(({ of, i }) => {
				const h = y(at[i]), hidden = off?.[i] ?? 0, on = lit.includes(i);
				return (
					<g key={i}>
						<line x1={x + 113} y1={h + 9} x2={rail} y2={h + 9} className="nu-rail" />
						<g transform={`matrix(.886 -.23 .5 .43 ${x} ${h + 5}) scale(2)`} opacity={1 - hidden * .55}><rect width={SW} height={SH} rx={3.5} className="nu-mini" fillOpacity={on ? .86 : .5} /><g opacity={1 - hidden}><Painting of={of} palette={palette} /></g><rect width={SW} height={SH} rx={3.5} className={on ? 'nu-mini-on' : 'nu-mini-edge'} style={{ strokeWidth: on ? 1.1 : .6 }} /></g>
						<circle cx={rail} cy={h + 9} r={on ? 6 : 4} className="nu-knob" />
					</g>
				);
			})}
		</>
	);
}
const railY = (p: number) => 121 - p * 24;
/** With what comes nearer at the end of them. */
const THREE: On[] = ['back', 'middle', 'figure'];
export const depth: Demo = {
	for: 4.6, still: 2.3,
	show: ({ t, palette }) => {
		const up = seg(t, 1, 2) - seg(t, 4.1, 4.5), p = 2 + 1.3 * up, at: Spot = [226, railY(p)];
		return <><Tower at={[0, 1, p]} lit={[2]} only={THREE} palette={palette} /><Hand at={t < 1 ? along(t, [[0, 250, 116], [.7, ...at]]) : t < 2.6 ? at : along(t, [[2.6, 226, railY(3.3)], [3.1, 252, 60]])} down={during(t, .7, 2.35)} o={seg(t, 0, .25) - seg(t, 2.8, 3.1)} /></>;
	},
};
/** Beside it, what the camera of CINEMA sees of the same. */
const closer: Demo = {
	for: 5, still: 2.6,
	show: ({ t, palette }) => {
		const go = seg(t, .9, 2.1) - seg(t, 4.5, 4.9), p = 2 + 1.5 * go, sway = Math.sin(t * 2.5), k = 1 + .55 * go;
		return (
			<>
				<Pane x={8} y={14} w={122} h={118}><Layer of="back" transform={`translate(${sway * 3} 0)`} /><Layer of="middle" transform={`translate(${sway * 6} 0)`} /><Figure day x={HOME.x + sway * mix(12, 36, go)} y={HOME.y} k={.9 * k} palette={palette} /></Pane>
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
		return <><Tower at={[0, p, other]} lit={[1]} only={['middle', 'figure', 'front']} palette={palette} /><circle cx={226} cy={railY(1.95)} r={10 + 3 * Math.sin(t * 9)} className="nu-hold" opacity={caught * .8} /><Hand at={t < .9 ? along(t, [[0, 250, 128], [.7, 226, railY(1)]]) : along(t, [[2.9, 226, railY(hand)], [3.5, 254, 60]])} down={during(t, .7, 3)} o={seg(t, 0, .2) - seg(t, 3.3, 3.6)} /></>;
	},
};
/** One is chosen already and the hand takes another: by the handle of the bracket they go up together, and the dot at its end takes one further from the other. */
const several: Demo = {
	for: 6, still: 2.6,
	show: ({ t, palette }) => {
		const back = seg(t, 5.5, 5.9), go = (seg(t, 1.9, 2.7) - back) * .9, open = (seg(t, 3.9, 4.6) - back) * .9, one = 1 + go, two = 2 + go + open, both = t > .85 && t < 5.7, out = seg(t, .85, 1.05) - seg(t, 5.3, 5.5);
		// A little smaller than the real one, as everything here.
		const k = .85, x = 245, { over, grip } = claspOf((two - one) * 24 / k), top = railY(two) - over * k, low = railY(one) + over * k, middle: Spot = [x, (top + low) / 2], end: Spot = [x, top], up: Spot = [226, railY(2)];
		const held = (p: number): [number, number] => [x, railY(p)];
		return (
			<>
				<Tower at={[0, one, two]} lit={both ? [1, 2] : [1]} only={THREE} palette={palette} />
				<g opacity={out}>
					<path d={`M232 ${railY(one)}H${x}M232 ${railY(two)}H${x}M${x} ${top}V${low}`} fill="none" stroke="var(--nu-ink)" strokeWidth={1.7} />{[top, low].map((y, i) => <circle key={i} cx={x} cy={y} r={4.6} className="nu-knob" />)}
					<g transform={`translate(${middle[0]} ${middle[1].toFixed(1)}) scale(${k})`}><path d={gripPath(grip)} className="nu-knob" />{GRIP_DOTS.filter((_, i) => i === 1 || grip >= GRIP_SIX).flat().map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={1.65} fill="var(--nu-body)" />)}</g>
				</g>
				<Wave at={up} t={t} from={.8} />
				<Hand at={t < 1.9 ? along(t, [[0, 250, 134], [.7, ...up], [1.25, ...up], [1.68, ...held(1.5)]]) : t < 2.8 ? middle : t < 3.9 ? along(t, [[2.9, ...held(2.4)], [3.5, ...end]]) : t < 4.7 ? end : along(t, [[4.7, ...end], [5.2, 260, 62]])} down={during(t, .75, .9, .1) + during(t, 1.7, 2.8) + during(t, 3.7, 4.7)} o={seg(t, 0, .2) - seg(t, 4.9, 5.2)} />
			</>
		);
	},
};
const home: Demo = {
	for: 4.2, still: 2.4,
	show: ({ t, palette }) => {
		const p = mix(3.5, 2, seg(t, 1.35, 1.8) - seg(t, 3.8, 4.15));
		return <><Tower at={[0, 1, p]} lit={[2]} only={THREE} palette={palette} /><Wave at={[118, 26]} t={t} from={.95} /><Wave at={[118, 26]} t={t} from={1.25} /><Hand at={along(t, [[0, 176, 110], [.7, 118, 26], [1.5, 118, 26], [2.1, 178, 24]])} down={during(t, .75, .88, .1) + during(t, 1.08, 1.2, .1)} o={seg(t, 0, .2) - seg(t, 1.9, 2.2)} /></>;
	},
};
const crown: Demo = {
	for: 4.6, still: 2.6,
	show: ({ t, palette }) => {
		const go = seg(t, .95, 1.35) - seg(t, 4.2, 4.5), keys: GlyphName[] = ['up', 'down', 'pin'], at = (i: number): Spot => [122 + i * 36, 21];
		return <><g transform="translate(0 22) scale(1 .86)"><Tower at={[0, mix(1.2, 2.4, go), mix(2.4, 1.2, go)]} lit={[1]} only={['middle', 'figure', 'front']} palette={palette} /></g><Slab x={8} y={4} w={208} h={34} />{keys.map((name, i) => <g key={name}><circle cx={at(i)[0]} cy={21} r={14} className="nu-solid" opacity={i === 0 ? during(t, .85, 1.05) * .14 : 0} /><Pic name={name} at={at(i)} size={21} /></g>)}<Press t={t} at={.85} on={at(0)} from={[176, 110]} to={[150, 62]} /></>;
	},
};

export const LAYER_DEMOS = { add, picture, duplicate, merge, order, eye, pin, solo, trash, closer, pass, several, home, crown };
