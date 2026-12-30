// The scenes of the tools and of what comes out around each one. A switch is told by doing the same twice: without it, and with it.
import type { ReactNode } from 'react';
import { cleanInkStroke } from '../../../../utils/cleanInk';
import { generateStrokeForMode } from '../../../../utils/strokeGenerators';
import { TEXT_FONTS } from '../../../../utils/textLayout';
import type { GlyphName } from '../glyphs';
import { clamp, mix } from '../springs';
import { airy, bodyAt, Country, Figure, pathOf, Plane, sideAt, SWAP } from './drawing';
import { along, during, H, Hand, line, Orb, Press, seg, Slab, Tool, W, Wave, type Demo, type Look, type Spot } from './stage';

type P = { x: number; y: number };
export const paint = (points: readonly P[]) => `${line(points.map(p => [p.x, p.y]))}Z`;
const spots = (points: readonly Spot[]) => points.map(([x, y]) => ({ x, y }));
/** More points between the ones there are: a hand does not go from corner to corner. */
function fine(at: readonly (readonly [number, number])[], n = 72): Spot[] {
	const mid = (i: number): Spot => { const a = at[i % at.length], b = at[(i + 1) % at.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
	return Array.from({ length: n }, (_, q) => { const u = q / n * at.length, i = Math.floor(u), k = u - i, a = mid(i), c = at[(i + 1) % at.length], b = mid(i + 1), m = 1 - k; return [m * m * a[0] + 2 * m * k * c[0] + k * k * b[0], m * m * a[1] + 2 * m * k * c[1] + k * k * b[1]]; });
}
const SIDE_AT = fine(sideAt, 48);
const put = (at: Spot[], x: number, y: number, k: number): Spot[] => at.map(([a, b]) => [x + a * k, y + b * k]);

/** One loose form, as they come out of the Blob: a single line, thick here and thin there. */
const FREE = fine([[158, 88], [150, 62], [166, 40], [190, 46], [204, 34], [232, 28], [256, 44], [252, 70], [230, 78], [236, 100], [218, 118], [196, 106], [178, 112]], 110);
export const blob: Demo = {
	for: 5.6, still: 5,
	show: ({ t, color }) => {
		const X = 74, out = seg(t, .75, 1.15), on = seg(t, 1.95, 2.1), top = mix(84, 98, out), names: GlyphName[] = ['organic', 'smooth', 'inside', 'behind', 'symmetry'];
		const orb = (i: number): Spot => { const a = -Math.PI / 2 + (i - 2) * .66, r = mix(20, 56, out); return [X + Math.cos(a) * r, H - top + 33 + Math.sin(a) * r]; };
		const shape = FREE, many = Math.floor(seg(t, 2.95, 4.1) * shape.length), pen = shape[Math.min(many, shape.length - 1)];
		const at = along(t, [[0, 128, 128], [.6, X, H - 58], [1.2, X, H - 58], [1.8, ...orb(1)], [2.3, ...orb(1)], [2.9, ...shape[0]]]);
		return (
			<g opacity={1 - seg(t, 5.4, 5.6)}>
				{many > 2 && <path d={paint(spots(shape.slice(0, many)))} fill={color} />}
				<Tool i={0} x={X} out={top} color={color} />
				{names.map((name, i) => <Orb key={name} name={name} at={orb(i)} on={i === 1 ? on : 0} k={.7 * mix(.4, 1, out)} o={clamp(out * 2 - .5, 0, 1)} />)}
				<Wave at={[X, H - 58]} t={t} from={.85} /><Wave at={orb(1)} t={t} from={2.05} />
				<Hand at={t > 2.95 ? pen : at} down={during(t, .62, .8) + during(t, 1.82, 2) + during(t, 2.88, 4.1)} o={seg(t, 0, .25) - seg(t, 4.3, 4.6)} />
			</g>
		);
	},
};

const CURL = Array.from({ length: 110 }, (_, i) => { const u = i / 109; return { x: 112 + u * 146, y: 70 + Math.cos(u * 8.6) * (25 - 5 * u) }; });
export const brush: Demo = {
	for: 4.4, still: 3.4,
	show: ({ t, color }) => {
		const n = Math.max(2, Math.floor(seg(t, .8, 2.8) * CURL.length)), pen = CURL[n - 1], out = 1 - seg(t, 4.1, 4.4);
		return (
			<>
				{t > .85 && <path d={paint(generateStrokeForMode('tapered', CURL.slice(0, n), 15))} fill={color} opacity={out} />}
				<Tool i={1} x={62} out={96} k={1.02} color={color} />
				<Hand at={t < .8 ? along(t, [[0, 96, 122], [.7, CURL[0].x, CURL[0].y]]) : [pen.x, pen.y]} down={during(t, .7, 2.85)} o={seg(t, 0, .25) - seg(t, 3.1, 3.4)} />
			</>
		);
	},
};

const RUB: Spot[] = Array.from({ length: 34 }, (_, i) => [158 + i * 2.7, 74 + Math.sin(i * .85) * 25]);
/** Over the layer that is chosen, and through it, the others. */
export const eraser: Demo = {
	for: 4.4, still: 2.6,
	show: ({ t, palette, color }) => {
		const n = Math.floor(seg(t, .9, 2.8) * RUB.length), at = RUB[Math.min(n, RUB.length - 1)], back = seg(t, 4.1, 4.4);
		return (
			<>
				<mask id="nu-help-rub" maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><rect width={W} height={H} fill="#fff" />{n > 1 && back < .5 && <path d={paint(generateStrokeForMode('uniform', spots(RUB.slice(0, n)), 22))} fill="#000" />}</mask>
				<Plane of="back" /><Plane of="middle" />
				<g mask="url(#nu-help-rub)"><Figure x={196} y={76} k={1.05} palette={palette} fill={airy(palette)} /></g>
				<Tool i={2} x={66} out={98} k={1.05} color={color} />
				<Hand at={t < .9 ? along(t, [[0, 120, 122], [.8, ...RUB[0]]]) : at} down={during(t, .8, 2.85)} o={seg(t, 0, .25) - seg(t, 3.1, 3.4)} />
			</>
		);
	},
};

/** The box of Move around something, with its handle above. */
function Hold({ w, h, o }: { w: number; h: number; o: number }) {
	const corners: Spot[] = [[-w, -h], [w, -h], [w, h], [-w, h]];
	return (
		<g opacity={o}>
			{['nu-hold-paper', 'nu-hold'].map(c => <g key={c} className={c}><rect x={-w} y={-h} width={2 * w} height={2 * h} /><path d={`M0 ${-h}V${-h - 13}`} /></g>)}
			{[...corners, [0, -h - 15] as Spot].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={4.6} className="nu-knob" />)}
		</g>
	);
}
export const move: Demo = {
	for: 4.6, still: 2.4,
	show: ({ t, palette, color }) => {
		const box = seg(t, .85, 1.05) - seg(t, 4.2, 4.5), go = seg(t, 1.5, 2.6) - seg(t, 4.2, 4.55), x = 150 + 62 * go, y = 88 - 26 * go;
		return (
			<>
				<Plane of="back" /><Plane of="middle" />
				<g transform={`translate(${x} ${y})`}><Figure x={0} y={0} k={.62} palette={palette} fill={airy(palette)} /><Hold w={37} h={31} o={box} /></g>
				<Tool i={3} x={62} out={96} k={1.02} color={color} />
				<Wave at={[150, 88]} t={t} from={.85} />
				<Hand at={t < 1.4 ? along(t, [[0, 120, 126], [.6, 150, 88]]) : [x, y]} down={during(t, .65, .82) + during(t, 1.3, 2.75)} o={seg(t, 0, .25) - seg(t, 3, 3.3)} />
			</>
		);
	},
};

const type = (font: keyof typeof TEXT_FONTS, size: number) => ({ font: `${TEXT_FONTS[font].weight} ${size.toFixed(1)}px ${TEXT_FONTS[font].family}` });
function SizeBar({ x, y, end }: { x: number; y: number; end: number }) {
	return (
		<>
			<Slab x={x} y={y} w={156} h={36} />
			{Array.from({ length: 11 }, (_, i) => <circle key={i} cx={x + 32 + i * 8.4} cy={y + 18} r={1} className="nu-solid" />)}
			<text x={x + 14} y={y + 22} className="nu-word-in" style={{ fontSize: 11 }}>A</text><text x={x + 138} y={y + 24} className="nu-word-in" style={{ fontSize: 19 }}>A</text>
			<circle cx={x + 32 + 84 * end} cy={y + 18} r={7.5} className="nu-knob" />
		</>
	);
}
export const text: Demo = {
	for: 4.2, still: 2.8,
	show: ({ t, color, words }) => {
		const n = clamp(Math.floor((t - 1.2) / .22), 0, words.text.length), blink = t > .9 && t < 3.9 && (n < words.text.length || t % .9 < .5);
		return (
			<>
				<Tool i={4} x={60} out={92} k={1.02} color={color} />
				<text x={118} y={92} style={type('comic', 58)} fill={color} opacity={1 - seg(t, 3.9, 4.2)}>{words.text.slice(0, n)}{blink && <tspan fill="currentColor" style={type('pharma', 46)}>|</tspan>}</text>
				<Wave at={[122, 76]} t={t} from={.85} />
				<Hand at={along(t, [[0, 172, 124], [.6, 122, 76], [1.1, 122, 76], [1.7, 150, 122]])} down={during(t, .65, .82)} o={seg(t, 0, .2) - seg(t, 1.3, 1.6)} />
			</>
		);
	},
};
const textFonts: Demo = {
	for: 5, still: 1.2,
	show: ({ t, color, words }) => {
		const fonts = ['noir', 'mansion', 'pharma', 'comic', 'dungeons'] as const, i = Math.min(4, Math.floor(t)), key = (q: number): Spot => [46 + q * 46, 114], k = t - i;
		return (
			<>
				<text x={W / 2} y={70} textAnchor="middle" style={type(fonts[i], 52)} fill={color} opacity={seg(k, 0, .14)}>{words.text}</text>
				<Slab x={18} y={94} w={240} h={40} />
				{fonts.map((f, q) => <g key={f}><circle cx={key(q)[0]} cy={114} r={15} className="nu-solid" opacity={q === i ? 1 : 0} /><g className={q === i ? 'nu-on-ink' : undefined}><text x={key(q)[0]} y={119.5} textAnchor="middle" fill="currentColor" style={type(f, 14)}>Aa</text></g></g>)}
				<Wave at={key(i)} t={k} from={0} />
				<Hand at={along(k, [[.45, ...key(i)], [.95, ...key(Math.min(i + 1, 4))]])} down={i < 4 ? during(k, .9, 1.2) + (i ? 1 - seg(k, 0, .15) : 0) : 1 - seg(k, 0, .15)} o={seg(t, 0, .2) - seg(t, 4.5, 4.8)} />
			</>
		);
	},
};
const textSide: Demo = {
	for: 4.2, still: 1.6,
	show: ({ t, color, words }) => {
		const where = seg(t, 1.1, 1.4) + seg(t, 2.4, 2.7) - 2 * seg(t, 3.9, 4.2), on = Math.round(where), key = (q: number): Spot => [100 + q * 38, 116], names = ['left', 'center', 'right'] as const, wide = [words.text.length > 3 ? 62 : 48, 118];
		return (
			<>
				<path d="M138 12V84" className="nu-rail" strokeDasharray="2 4" />
				{[words.text, 'Diorame'].map((w, i) => <text key={i} x={138 - where / 2 * wide[i]} y={42 + i * 36} style={type('comic', 36)} textLength={wide[i]} fill={color}>{w}</text>)}
				<Slab x={76} y={96} w={124} h={40} />
				{names.map((name, q) => <Orb key={name} name={name} at={key(q)} on={q === on ? 1 : 0} k={.94} />)}
				<Press t={t} at={1.05} on={key(1)} from={[180, 80]} to={key(1)} /><Press t={t} at={2.35} on={key(2)} from={key(1)} to={[214, 80]} />
			</>
		);
	},
};
const textSize: Demo = {
	for: 3.8, still: 2.4,
	show: ({ t, color, words }) => {
		const big = seg(t, .9, 2.1) - seg(t, 3.4, 3.75), X = 60 + 32;
		return (
			<>
				<text x={W / 2} y={mix(62, 76, big)} textAnchor="middle" style={type('comic', mix(26, 74, big))} fill={color}>{words.text}</text>
				<SizeBar x={60} y={98} end={mix(.1, .85, big)} />
				<Hand at={along(t, [[0, 120, 84], [.7, X + 8.4, 116], [.9, X + 8.4, 116], [2.1, X + 71, 116], [2.7, 214, 88]])} down={during(t, .72, 2.25)} o={seg(t, 0, .2) - seg(t, 2.5, 2.8)} />
			</>
		);
	},
};

/** The same twice, before and after its switch: `draw`, up to `k` of it; `pen`, where the hand is. */
function twice(name: GlyphName, draw: (look: Look, k: number, on: boolean, /** How long since it was let go (s). */ after: number) => ReactNode, pen: (k: number, look: Look) => Spot, under?: (look: Look) => ReactNode): Demo {
	const FIRST = [.35, 1.45], TAP = 2.15, THEN = [2.95, 4.05];
	return {
		for: 5.7, still: 5,
		show: look => {
			const { t } = look, isOn = t > TAP + .1, k = isOn ? seg(t, THEN[0], THEN[1]) : seg(t, FIRST[0], FIRST[1]), o = isOn ? 1 - seg(t, 5.45, 5.7) : 1 - seg(t, TAP + .02, TAP + .1);
			const drawing = isOn ? during(t, THEN[0] - .12, THEN[1] + .05) : during(t, FIRST[0] - .12, FIRST[1] + .05), start = pen(0, look), end = pen(1, look);
			return (
				<>
					{under?.(look)}
					{k > 0 && <g opacity={o}>{draw(look, k, isOn, t - (isOn ? THEN[1] : FIRST[1]))}</g>}
					<Orb name={name} at={KEY_AT} on={seg(t, TAP, TAP + .15) - seg(t, 5.5, 5.7)} k={1.2} />
					<Wave at={KEY_AT} t={t} from={TAP + .1} />
					<Hand at={drawing > .5 ? pen(k, look) : t < FIRST[1] ? start : along(t, [[FIRST[1] + .1, ...end], [TAP - .1, ...KEY_AT], [TAP + .25, ...KEY_AT], [THEN[0] - .1, ...start], [THEN[1], ...end], [THEN[1] + .6, end[0] + 14, end[1] + 22]])}
						down={drawing + during(t, TAP - .08, TAP + .08)} o={seg(t, 0, .2) - seg(t, 4.3, 4.6)} />
				</>
			);
		},
	};
}
/** Drawn once, and its switch pressed after: on, off and on again. `on`: how much of it, from 0 to 1. */
function afterwards(name: GlyphName, draw: (look: Look, k: number, on: number) => ReactNode, pen: (k: number) => Spot): Demo {
	const DRAWN = [.35, 1.45], TAPS = [2.15, 3.25, 4.25];
	return {
		for: 5.7, still: 5,
		show: look => {
			const { t } = look, k = seg(t, DRAWN[0], DRAWN[1]), drawing = during(t, DRAWN[0] - .12, DRAWN[1] + .05), end = pen(1);
			const on = (takes: number) => TAPS.reduce((sum, at, i) => sum + (i % 2 ? -1 : 1) * seg(t, at, at + takes), 0);
			return (
				<>
					{k > 0 && <g opacity={1 - seg(t, 5.45, 5.7)}>{draw(look, k, on(.28))}</g>}
					<Orb name={name} at={KEY_AT} on={on(.15) - seg(t, 5.5, 5.7)} k={1.2} />
					{TAPS.map(at => <Wave key={at} at={KEY_AT} t={t} from={at + .1} />)}
					<Hand at={drawing > .5 ? pen(k) : t < DRAWN[1] ? pen(0) : along(t, [[DRAWN[1] + .1, ...end], [TAPS[0] - .1, ...KEY_AT], [TAPS[2] + .2, ...KEY_AT], [TAPS[2] + .7, KEY_AT[0] + 14, KEY_AT[1] + 22]])}
						down={drawing + TAPS.reduce((sum, at) => sum + during(t, at - .08, at + .08), 0)} o={seg(t, 0, .2) - seg(t, 4.6, 4.9)} />
				</>
			);
		},
	};
}
const KEY_AT: Spot = [38, 73], C: Spot = [172, 73];
const partly = <T,>(at: readonly T[], k: number) => at.slice(0, Math.max(3, Math.round(at.length * k)));
/** The outline of a hand around C, with its tremor. */
const around = (tremor: (i: number) => number, n = 96, r = 46): Spot[] => Array.from({ length: n }, (_, i) => { const a = -2.2 + i / n * Math.PI * 2, R = r * (1 + .18 * Math.cos(2 * a + .6) + .09 * Math.sin(3 * a)) + tremor(i); return [C[0] + Math.cos(a) * R * 1.25, C[1] + Math.sin(a) * R * .95]; });
const shaky = around(i => Math.sin(i * .9) * 1.9 + Math.sin(i * 2.1) * 1.1), clean = around(() => 0), cut = around(i => Math.sin(i * 1.55) * 1.7 + Math.sin(i * .62) * 2.3);
const penOn = (at: Spot[]) => (k: number) => at[Math.min(at.length - 1, Math.round(k * at.length))];
const area = (at: readonly Spot[], fill: string) => <path d={paint(spots(at))} fill={fill} />;

const LINE: P[] = Array.from({ length: 70 }, (_, i) => ({ x: 92 + i * 2.35, y: 76 - Math.sin(i * .085) * 34 })), LINE_SHAKY = LINE.map((p, i) => ({ x: p.x, y: p.y + Math.sin(i * 1.1) * 2.3 + Math.sin(i * .57) * 2 }));
const between = (a: Spot[], b: Spot[], q: number) => a.map(([x, y], i): Spot => [mix(x, b[i][0], q), mix(y, b[i][1], q)]);
const smoothCut = twice('smooth', ({ color }, k, on, after) => area(partly(between(shaky, clean, on ? seg(after, 0, .28) : 0), k), color), penOn(shaky));
const smoothBlob = afterwards('smooth', ({ color }, k, on) => area(partly(between(shaky, clean, on), k), color), penOn(shaky));
const smoothLine = afterwards('smooth', ({ color }, k, on) => <path d={paint(generateStrokeForMode('tapered', partly(LINE_SHAKY.map((p, i) => ({ x: p.x, y: mix(p.y, LINE[i].y, on) })), k), 18))} fill={color} />, k => { const p = LINE_SHAKY[Math.min(69, Math.round(k * 69))]; return [p.x, p.y]; });
const organicCut = twice('organic', ({ color }, k, on) => area(partly(on ? cut : clean, k), color), penOn(clean));
const organicBlob = afterwards('organic', ({ color }, k, on) => area(partly(between(clean, cut, on), k), color), penOn(clean));
/** The eraser decides them when it is drawn; Blob and the Pincel, also after. */
const smooth: Demo = { ...smoothBlob, show: look => (look.tool === 'brush' ? smoothLine : look.tool === 'eraser' ? smoothCut : smoothBlob).show(look) };
const organic: Demo = { ...organicBlob, show: look => (look.tool === 'eraser' ? organicCut : organicBlob).show(look) };

const ZIG: P[] = Array.from({ length: 90 }, (_, i) => ({ x: 104 + i * 1.55, y: 73 + Math.sin(i * .28) * 50 })), zigPen = (k: number): Spot => { const p = ZIG[Math.min(89, Math.round(k * 89))]; return [p.x, p.y]; };
const zig = (k: number, color: string) => <path d={paint(generateStrokeForMode('uniform', partly(ZIG, k), 10))} fill={color} />;
const HERE = { x: C[0], y: C[1] + 4, k: 1.12 }, inHere = `translate(${HERE.x} ${HERE.y}) scale(${HERE.k})`;
const inside = twice('inside', ({ color }, k, on) => <><clipPath id="nu-help-body"><path d={pathOf(bodyAt)} transform={inHere} /></clipPath><g clipPath={on ? 'url(#nu-help-body)' : undefined}>{zig(k, color)}</g></>, zigPen,
	({ palette }) => <Figure {...HERE} palette={palette} />);
const behind = twice('behind', () => null, penOn(around(() => 0, 96, 58)));
const BIG = around(() => 0, 96, 58);
// Here what is new goes under what there was, so it is painted in its place.
behind.show = (show => (look: Look) => {
	const { t, palette } = look, on = t > 2.25, k = on ? seg(t, 2.95, 4.05) : seg(t, .35, 1.45), o = on ? 1 - seg(t, 5.45, 5.7) : 1 - seg(t, 2.17, 2.25), one = k > 0 && <g opacity={o}>{area(partly(BIG, k), palette[SWAP])}</g>;
	return <>{on && one}<Figure {...HERE} palette={palette} />{!on && one}{show(look)}</>;
})(behind.show);

const SIDE = put(SIDE_AT, 158, 98, 1.05), MIRROR = 172, other = SIDE.map(([x, y]): Spot => [2 * MIRROR - x, y]);
const symmetry = twice('symmetry', ({ color }, k, on) => <>{area(partly(SIDE, k), color)}{on && area(partly(other, k), color)}</>, penOn(SIDE),
	({ t }) => <path d={`M${MIRROR} 12V134`} className="nu-hold" strokeDasharray="1 6" strokeLinecap="round" opacity={seg(t, 2.25, 2.5) - seg(t, 5.4, 5.7)} />);

/** A round one by hand, the wait, and what it becomes. */
const OVAL = around(i => Math.sin(i * .4) * 2.6 + Math.sin(i * .9), 96, 44), oval = (rx: number, ry: number): Spot[] => OVAL.map(([x, y]) => { const a = Math.atan2((y - C[1]) / .95, (x - C[0]) / 1.25); return [C[0] + Math.cos(a) * rx, C[1] + Math.sin(a) * ry]; });
const becomes = (to: Spot[], q: number) => OVAL.map(([x, y], i): Spot => [mix(x, to[i][0], q), mix(y, to[i][1], q)]);
/** The hand that does not lift: a ring that fills up. */
const Waits = ({ k }: { k: number }) => k > 0 && k < 1 ? <circle cx={OVAL[95][0]} cy={OVAL[95][1]} r={15} className="nu-wave" strokeDasharray={`${94.2 * k} 95`} transform={`rotate(-90 ${OVAL[95][0]} ${OVAL[95][1]})`} /> : null;
const shapes: Demo = {
	for: 4.6, still: 3.6,
	show: ({ t, color }) => {
		const k = seg(t, .6, 1.8), snap = seg(t, 2.6, 2.75);
		return (
			<g opacity={1 - seg(t, 4.35, 4.6)}>
				{k > 0 && area(partly(becomes(oval(60, 42), snap), k), color)}
				<Orb name="shapes" at={KEY_AT} on={1} k={1.2} />
				<Waits k={clamp((t - 1.9) / .7, 0, 1)} />
				<Hand at={t < .6 ? along(t, [[0, 104, 26], [.5, ...OVAL[0]]]) : penOn(OVAL)(k)} down={during(t, .5, 2.95)} o={seg(t, 0, .2) - seg(t, 3.3, 3.6)} />
			</g>
		);
	},
};
const perfect = twice('perfect', ({ color }, k, on, after) => area(partly(becomes(on ? oval(49, 49) : oval(60, 42), seg(after, .02, .16)), k), color), penOn(OVAL));

const MODES = ['tapered', 'uniform', 'ink', 'cleanInk'] as const;
const kind: Demo = {
	for: 5.2, still: 2.2,
	show: ({ t, color }) => {
		const i = Math.min(3, Math.floor(t / 1.3)), k = t - i * 1.3, mode = MODES[i];
		return (
			<>
				<path d={paint(mode === 'cleanInk' ? cleanInkStroke(LINE, 21) : generateStrokeForMode(mode, LINE, 21))} fill={color} opacity={seg(k, 0, .12)} />
				<Orb name={MODES[i]} at={KEY_AT} k={1.2} />
				<Wave at={KEY_AT} t={k} from={.02} />
				<Hand at={[KEY_AT[0] + 13, KEY_AT[1] + 17]} down={during(k, -.2, .06) + seg(k, 1.12, 1.28)} o={.85} />
			</>
		);
	},
};
const size: Demo = {
	for: 4.2, still: 2.2,
	show: ({ t, color }) => {
		const big = seg(t, 1, 2.3) - seg(t, 3.8, 4.15), y = 73 - 30 * seg(t, 1, 2.3);
		return (
			<>
				<path d={paint(generateStrokeForMode('tapered', LINE, mix(6, 40, big)))} fill={color} />
				<Orb at={KEY_AT} k={1.2}><circle r={12} className="nu-rail" /><circle r={mix(2.4, 10.5, big)} className="nu-solid" /></Orb>
				<Hand at={along(t, [[0, 74, 128], [.7, ...KEY_AT], [1, ...KEY_AT], [2.3, 38, y], [2.8, 38, y], [3.3, 70, 30]])} down={during(t, .75, 2.5)} o={(seg(t, 0, .25) - seg(t, 3, 3.3)) * mix(1, .75, during(t, .75, 2.5))} />
			</>
		);
	},
};

const allLayers: Demo = {
	for: 4.8, still: 3.2,
	show: ({ t, palette }) => {
		const on = seg(t, .9, 1.05) - seg(t, 4.55, 4.8), go = seg(t, 1.9, 3.1) - seg(t, 4.4, 4.75), k = mix(.5, .62, go), x = 164 + 10 * go, y = 80 - 6 * go, turn = -7 * go;
		return (
			<>
				<g transform={`translate(${x} ${y}) rotate(${turn}) scale(${k})`}>
					<g transform={`translate(${-W / 2} ${-H / 2})`}><Country r={6} /><Figure day x={92} y={50} k={.55} palette={palette} /></g>
				</g>
				<g transform={`translate(${x} ${y}) rotate(${turn})`}><Hold w={W / 2 * k + 3} h={H / 2 * k + 3} o={on} /></g>
				<Orb name="allLayers" at={KEY_AT} on={on} k={1.2} />
				<Press t={t} at={.85} to={[96, 44]} />
				<Hand at={along(t, [[1.45, 128, 60], [1.8, 164 + W / 4, 80 + H / 4], [3.1, 174 + W * .31 * Math.cos(.12), 74 + H * .27]])} down={during(t, 1.8, 3.2)} o={during(t, 1.5, 3.5, .2)} />
			</>
		);
	},
};
const copy: Demo = {
	for: 4.4, still: 3.2,
	show: ({ t, palette }) => {
		const a: Spot = [38, 46], b: Spot = [38, 100], came = seg(t, 2.3, 2.6), k = came * (1 - seg(t, 4.1, 4.4));
		return (
			<>
				<Figure x={136} y={64} k={.72 * mix(1, 1.08, during(t, .95, 1.1))} palette={palette} />
				<Figure x={mix(136, 212, came)} y={mix(64, 92, came)} k={.72} palette={palette} o={k} />
				<Orb name="copy" at={a} on={during(t, .85, 1.05) * .9} k={1.1} /><Orb name="paste" at={b} on={during(t, 2.15, 2.35) * .9} k={1.1} />
				<Press t={t} at={.85} on={a} to={[62, 74]} /><Press t={t} at={2.15} on={b} from={[62, 74]} to={[92, 126]} />
			</>
		);
	},
};
const fit: Demo = {
	for: 4.2, still: 2.6,
	show: ({ t }) => {
		const go = seg(t, 1.05, 1.6) - seg(t, 3.8, 4.15), k = mix(.22, .56, go), x = mix(232, 172, go), y = mix(112, 73, go);
		return (
			<>
				<rect x={90} y={30} width={164} height={87} rx={8} className="nu-rail" strokeDasharray="3 5" />
				<g transform={`translate(${x} ${y}) scale(${k}) translate(${-W / 2} ${-H / 2})`}><Country r={6} /></g>
				<Orb name="fitScreen" at={KEY_AT} on={during(t, .95, 1.2) * .9} k={1.2} />
				<Press t={t} at={.95} />
			</>
		);
	},
};
const box: Demo = {
	for: 6, still: 2,
	show: ({ t, palette }) => {
		const turn = 26 * (seg(t, .9, 1.7) - seg(t, 5.6, 5.95)), big = mix(1, 1.32, seg(t, 2.4, 3.2) - seg(t, 5.6, 5.95)), flip = mix(1, -1, seg(t, 4.2, 4.55) - seg(t, 5.6, 5.95)), w = 40 * big, h = 33 * big, a = turn * Math.PI / 180, X = 116, Y = 80;
		const on = (x: number, y: number): Spot => [X + x * Math.cos(a) - y * Math.sin(a), Y + x * Math.sin(a) + y * Math.cos(a)], keys: Spot[] = [[222, 40], [222, 73], [222, 106]];
		const top = on(0, -h - 15), corner = on(w, h);
		return (
			<>
				<g transform={`translate(${X} ${Y}) rotate(${turn})`}><g transform={`scale(${(flip * big).toFixed(3)} ${big.toFixed(3)})`}><Figure x={0} y={0} k={.68} palette={palette} /></g><Hold w={w} h={h} o={1} /></g>
				<Slab x={203} y={20} w={38} h={106} />
				{(['flipH', 'flipV', 'op_free'] as const).map((name, i) => <Orb key={name} name={name} at={keys[i]} on={i ? 0 : during(t, 4.1, 4.35)} k={.86} />)}
				<Wave at={keys[0]} t={t} from={4.2} />
				<Hand at={t < .9 ? along(t, [[0, 150, 14], [.6, ...top]]) : t < 1.8 ? top : t < 2.4 ? along(t, [[1.8, ...top], [2.3, ...corner]]) : t < 3.3 ? corner : along(t, [[3.3, ...corner], [4, ...keys[0]], [4.5, ...keys[0]], [5, 236, 60]])}
					down={during(t, .7, 1.75) + during(t, 2.35, 3.25) + during(t, 4.05, 4.2)} o={seg(t, 0, .2) - seg(t, 4.8, 5.1)} />
			</>
		);
	},
};

export const TOOL_DEMOS = { organic, smooth, inside, behind, symmetry, shapes, perfect, kind, size, allLayers, copy, fit, box, fonts: textFonts, side: textSide, letter: textSize };
