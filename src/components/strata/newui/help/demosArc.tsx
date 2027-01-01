// The scenes with a tool and all its options around it, as the app sets them (ring.ts): the tools themselves, and the line between what can still
// be changed after drawing and what is decided when drawing.
import type { ReactNode } from 'react';
import { generateStrokeForMode } from '../../../../utils/strokeGenerators';
import type { GlyphName } from '../glyphs';
import { arc } from '../ring';
import { clamp, mix } from '../springs';
import { bow, fine, inkArea, paint, partly, penOn, spots } from './demosTools';
import { HOME, Layer, SWAP } from './drawing';
import { along, during, H, Hand, Orb, seg, Tool, W, Wave, type Demo, type Look, type Spot } from './stage';

/** The options of each one, in order, and how many of them go before the line (useOptions.tsx). */
const OPTIONS = {
	blob: { i: 0, names: ['organic', 'smooth', 'inside', 'behind', 'under', 'symmetry', 'shapes'], first: 2 },
	brush: { i: 1, names: ['tapered', 'size', 'smooth', 'inside', 'behind', 'under', 'symmetry', 'shapes'], first: 3 },
	eraser: { i: 2, names: ['eraseStroke', 'symmetry', 'uniform', 'size', 'smooth', 'shapes'], first: 0 },
} as const;
type Of = keyof typeof OPTIONS;
type Name = GlyphName | 'size';
const K = .66, HEAD = 98, REST = 84, X: Record<Of, number> = { blob: 76, brush: 82, eraser: 72 };
/** Where one of them is, `out` of the way to its place. */
function orbAt(of: Of, name: Name, out = 1): Spot {
	const { names, first } = OPTIONS[of], { r, at } = arc(names.length, first), a = -Math.PI / 2 + at[(names as readonly Name[]).indexOf(name)], far = mix(r * .6, r, out) * K;
	return [X[of] + Math.cos(a) * far, H - HEAD + 33 + Math.sin(a) * far];
}
/** `group`: how much there is of the ones before the line, and of the others. */
function Around({ of, out, on = {}, group = [1, 1], color }: { of: Of; out: number; on?: Partial<Record<Name, number>>; group?: [number, number]; color: string }) {
	const { i, names, first } = OPTIONS[of], { r, at } = arc(names.length, first), middle = first ? (at[first - 1] + at[first]) / 2 : 0, seen = clamp(out * 2 - .6, 0, 1), R = r * K;
	return (
		<>
			<Tool i={i} x={X[of]} out={mix(REST, HEAD, out)} color={color} />
			{names.map((name, q) => <Orb key={name} name={name === 'size' ? undefined : name} at={orbAt(of, name, out)} on={on[name]} k={K * mix(.5, 1, out)} o={seen * group[q < first || !first ? 0 : 1]}>{name === 'size' && <><circle r={11} className="nu-rail" /><circle r={5.5} className="nu-solid" /></>}</Orb>)}
			{first > 0 && <path d={`M0 ${-R - 5}V${-R + 5}`} className="nu-thread" transform={`translate(${X[of]} ${H - HEAD + 33}) rotate(${(middle * 180 / Math.PI).toFixed(1)})`} opacity={seen} />}
		</>
	);
}

/** One loose form, as they come out of the Blob: a single line, thick here and thin there. */
const FREE = fine([[170, 90], [160, 66], [174, 44], [196, 48], [208, 36], [234, 28], [258, 44], [254, 70], [234, 78], [240, 100], [222, 118], [202, 106], [186, 112]], 110);
/** The same, with the tremor of the hand. */
const SHAKY = FREE.map(([x, y], i): Spot => [x + Math.sin(i * .83) * 1.7, y + Math.sin(i * .71 + 1) * 1.9 + Math.sin(i * 1.4) * .8]);
const CURL = Array.from({ length: 60 }, (_, i) => { const u = i / 59; return { x: 160 + u * 100, y: 72 + Math.cos(u * 6.6) * (30 - 6 * u) }; }), CURL_SHAKY = CURL.map((p, i) => ({ x: p.x, y: p.y + Math.sin(i * 1.1) * 1.7 + Math.sin(i * .57) * 1.9 }));
const stroke = (points: { x: number; y: number }[], size: number, fill: string) => <path d={paint(generateStrokeForMode('tapered', points, size))} fill={fill} />;

/** Its head is tapped, its options come out, and they are put away with the first stroke. */
function drawn(of: Of, long: number, draws: (look: Look, k: number) => ReactNode, pen: (k: number) => Spot): Demo {
	const head: Spot = [X[of], H - 58], TAP = .85, FROM = 2.5;
	return {
		for: FROM + long + 1.7, still: 1.9,
		show: look => {
			const { t, color } = look, out = seg(t, TAP, TAP + .4) - seg(t, FROM - .1, FROM + .2), k = seg(t, FROM, FROM + long), end = FROM + long + 1.7;
			return (
				<>
					<g opacity={1 - seg(t, end - .3, end)}>{draws(look, k)}</g>
					<Around of={of} out={out} color={color} />
					<Wave at={head} t={t} from={TAP} />
					<Hand at={t > FROM ? pen(k) : along(t, [[0, 128, 128], [.6, ...head], [1.7, ...head], [FROM - .1, ...pen(0)]])} down={during(t, .62, .8) + during(t, FROM - .12, FROM + long)} o={seg(t, 0, .25) - seg(t, FROM + long + .2, FROM + long + .5)} />
				</>
			);
		},
	};
}
const onCurl = (k: number): Spot => { const p = CURL[Math.min(59, Math.round(k * 59))]; return [p.x, p.y]; };
export const blob = drawn('blob', 1.3, ({ color }, k) => k > .02 && inkArea(partly(FREE, k), color), penOn(FREE));
export const brush = drawn('brush', 1.6, ({ color }, k) => k > .02 && stroke(partly(CURL, k), 15, color), onCurl);

const RUB: Spot[] = Array.from({ length: 34 }, (_, i) => [170 + i * 2.2, 76 + Math.sin(i * .85) * 25]);
/** Over the layer that is chosen, and through it, the others. */
export const eraser = drawn('eraser', 1.9, (_, k) => (
	<>
		<mask id="nu-help-rub" maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><rect width={W} height={H} fill="#fff" />{k > .04 && <path d={paint(generateStrokeForMode('uniform', spots(partly(RUB, k)), 22))} fill="#000" />}</mask>
		<Layer of="back" /><Layer of="middle" />
		<g mask="url(#nu-help-rub)"><g transform={`translate(${206 - HOME.x * 1.15} ${78 - HOME.y * 1.15}) scale(1.15)`}><Layer of="figure" /></g></g>
	</>
), penOn(RUB));

const FULL = fine([[118, 24], [180, 16], [256, 28], [262, 76], [250, 126], [182, 132], [120, 122], [110, 74]], 90), PATCH = fine([[156, 62], [182, 42], [222, 52], [226, 88], [196, 104], [160, 94]], 70), KEY: Spot = [38, 73];
/** Three lines that cross, and the one that is touched. */
const CROSSED = [bow([104, 106], [170, 6], [262, 92]), bow([112, 34], [190, 150], [264, 40]), bow([176, 14], [214, 74], [168, 132])], TOUCHED: Spot = [189, 93.5];
const WAYS = ['erasePatch', 'eraseStroke', 'eraseElement'] as const;
/** The three ways, one after another: a patch taken out of the ink, a stroke, and a whole element. */
export const cut: Demo = {
	for: 8.4, still: 6.95,
	show: ({ t, color }) => {
		const way = t > 5.7 ? 2 : t > 2.9 ? 1 : 0, isStroke = way === 1, k = isStroke ? seg(t, 3.6, 5.1) : seg(t, .4, 1.6), pen = penOn(isStroke ? RUB : PATCH), hole = isStroke ? generateStrokeForMode('uniform', spots(partly(RUB, k)), 20) : spots(partly(PATCH, k));
		return (
			<>
				<mask id="nu-help-cut" maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><rect width={W} height={H} fill="#fff" />{k > .04 && <path d={paint(hole)} fill="#000" opacity={isStroke ? 1 : 1 - seg(t, 2.8, 2.9)} />}</mask>
				{way < 2 ? <g mask="url(#nu-help-cut)">{inkArea(FULL, color)}</g> : <g opacity={seg(t, 5.7, 5.9) - seg(t, 8.15, 8.4)}>{CROSSED.map((at, i) => <g key={i} opacity={i === 1 ? 1 - seg(t, 6.85, 7.05) : 1}>{stroke(at, 15, color)}</g>)}</g>}
				<Orb name={WAYS[way]} at={KEY} k={1.2} />
				<Wave at={KEY} t={t} from={2.9} /><Wave at={KEY} t={t} from={5.7} /><Wave at={TOUCHED} t={t} from={6.85} />
				<Hand at={(isStroke ? t > 3.6 && t < 5.1 : t < 1.6) ? pen(k) : along(t, [[1.7, ...pen(1)], [2.7, ...KEY], [3.05, ...KEY], [3.55, ...RUB[0]], [5.1, ...RUB[RUB.length - 1]], [5.55, ...KEY], [5.85, ...KEY], [6.55, ...TOUCHED], [7.1, ...TOUCHED], [7.7, TOUCHED[0] + 22, TOUCHED[1] + 30]])}
					down={during(t, .28, 1.65) + during(t, 2.8, 2.98) + during(t, 3.48, 5.1) + during(t, 5.6, 5.78) + during(t, 6.7, 6.9)} o={seg(t, 0, .2) - seg(t, 7.4, 7.7)} />
			</>
		);
	},
};

const ZIG: { x: number; y: number }[] = Array.from({ length: 80 }, (_, i) => ({ x: 160 + i * 1.3, y: 74 + Math.sin(i * .3) * 46 }));
/** What each side of the line is for: with it drawn already, one of the first changes it; one of the others, only what comes next. */
export const split: Demo = {
	for: 7.6, still: 1.9,
	show: ({ t, color, palette, tool }) => {
		const of: Of = tool === 'brush' ? 'brush' : 'blob', a = orbAt(of, 'smooth'), b = orbAt(of, of === 'blob' ? 'inside' : 'behind'), clean = seg(t, 1.35, 1.65), next = seg(t, 3.75, 3.9), k = seg(t, 4.7, 6), over = palette[SWAP] === color ? palette[SWAP + 3] : palette[SWAP];
		const before = 1 - .72 * during(t, 2.9, 6.9, .3), after = 1 - .72 * during(t, .2, 2.6, .3), zig = k > .02 && <path d={paint(generateStrokeForMode('uniform', partly(ZIG, k), 9))} fill={over} />, p = ZIG[Math.min(79, Math.round(k * 79))];
		const line = CURL_SHAKY.map((q, i) => ({ x: mix(q.x, CURL[i].x, clean), y: mix(q.y, CURL[i].y, clean) })), form = SHAKY.map(([x, y], i): Spot => [mix(x, FREE[i][0], clean), mix(y, FREE[i][1], clean)]);
		return (
			<>
				<g opacity={1 - seg(t, 7.3, 7.6)}>
					{of === 'blob' ? <><clipPath id="nu-help-free"><path d={paint(spots(FREE))} /></clipPath>{inkArea(form, color)}<g clipPath="url(#nu-help-free)">{zig}</g></> : <>{zig}{stroke(line, 21, color)}</>}
				</g>
				<Around of={of} out={1} group={[before, after]} on={{ smooth: seg(t, 1.3, 1.45) - seg(t, 7.3, 7.6), [of === 'blob' ? 'inside' : 'behind']: next - seg(t, 7.3, 7.6) }} color={color} />
				<Wave at={a} t={t} from={1.35} /><Wave at={b} t={t} from={3.8} />
				<Hand at={t > 4.7 ? [p.x, p.y] : along(t, [[0, 150, 128], [1.1, ...a], [2.7, ...a], [3.6, ...b], [4, ...b], [4.6, ZIG[0].x, ZIG[0].y]])} down={during(t, 1.15, 1.35) + during(t, 3.65, 3.82) + during(t, 4.55, 6.05)} o={seg(t, 0, .25) - seg(t, 6.3, 6.6)} />
			</>
		);
	},
};

const MIRROR = 216, HALF = fine([[219, 112], [232, 122], [252, 108], [264, 82], [259, 48], [244, 28], [231, 42], [229, 68], [222, 88]], 80), HALF_SHAKY = HALF.map(([x, y], i): Spot => [x + Math.sin(i * .83) * 1.6 + Math.sin(i * 1.4) * .7, y + Math.sin(i * .71 + 1) * 1.6]);
/** The second step of the round: one of each side. */
export const options: Demo = {
	for: 6.4, still: 3.2,
	show: ({ t, color }) => {
		const a = orbAt('blob', 'symmetry'), b = orbAt('blob', 'smooth'), on = seg(t, .95, 1.1) - seg(t, 6.1, 6.4), k = seg(t, 1.9, 3.1), clean = seg(t, 4.25, 4.55), side = partly(HALF_SHAKY.map(([x, y], i): Spot => [mix(x, HALF[i][0], clean), mix(y, HALF[i][1], clean)]), k);
		return (
			<>
				<path d={`M${MIRROR} 10V136`} className="nu-hold" strokeDasharray="1 6" strokeLinecap="round" opacity={on} />
				{k > .02 && <g opacity={1 - seg(t, 6.1, 6.4)}>{inkArea(side, color)}{inkArea(side.map(([x, y]): Spot => [2 * MIRROR - x, y]), color)}</g>}
				<Around of="blob" out={1} on={{ symmetry: on, smooth: seg(t, 4.2, 4.35) - seg(t, 6.1, 6.4) }} color={color} />
				<Wave at={a} t={t} from={1} /><Wave at={b} t={t} from={4.25} />
				<Hand at={t > 1.9 && t < 3.1 ? penOn(HALF_SHAKY)(k) : t < 2 ? along(t, [[0, 150, 128], [.75, ...a], [1.2, ...a], [1.8, ...HALF_SHAKY[0]]]) : along(t, [[3.1, ...HALF_SHAKY[79]], [4, ...b], [4.5, ...b], [5.1, 120, 128]])} down={during(t, .8, .98) + during(t, 1.8, 3.12) + during(t, 4.05, 4.22)} o={seg(t, 0, .2) - seg(t, 4.8, 5.1)} />
			</>
		);
	},
};
