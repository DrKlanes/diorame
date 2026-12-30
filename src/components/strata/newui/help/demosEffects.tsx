// The scenes of the effects: the column that is dragged, and the drawing with that effect. The pictures are the app's own, one with each effect
// (drawing/fx/), and not an imitation; what depends on how far each layer is, or moves, is done here over the same planes.
import type { ReactNode } from 'react';
import { clamp, mix } from '../springs';
import type { GlyphName } from '../glyphs';
import { World } from './demosCinema';
import { LAYERS } from './drawing';
import { along, during, H, Hand, Orb, Pic, seg, W, Wave, type Demo, type Look, type Spot } from './stage';
import type { InnerId } from './ids';

const FILES = import.meta.glob<string>('./drawing/fx/*.webp', { eager: true, query: '?url', import: 'default' });
const Photo = ({ of, o = 1, k }: { of: string; o?: number; k?: string }) => <image href={FILES[`./drawing/fx/${of}.webp`]} width={W} height={H} preserveAspectRatio="xMidYMid slice" opacity={o} transform={k} />;

/** Where the column is, how tall its foot, and what it can grow. */
const X = 34, FOOT = 34, GROWS = 62, BASE = H - 11;
const topOf = (share: number) => BASE - FOOT - GROWS * share;
/** The column of one, as in the row: with nothing, only its icon. */
function Column({ name, on, share, dots = 0, middle }: { name: GlyphName; on: number; share: number; dots?: number; /** Its nothing is in the middle, with a mark. */ middle?: boolean }) {
	const top = mix(BASE - 15, topOf(share), on), tall = BASE - top;
	return (
		<>
			<rect x={X - 23} y={mix(BASE - 38, topOf(share) - 8 - dots * 12, on)} width={46} height={H + 30} rx={21} className="nu-piece-body" />
			{middle && [-19, 19].map(x => <circle key={x} cx={X + x} cy={topOf(.5)} r={1.6} className="nu-solid" opacity={on} />)}
			<rect x={X - 15} y={top} width={30} height={tall} rx={15} className="nu-solid" opacity={clamp(on * 3, 0, 1)} />
			{on > .5 && <rect x={X - 5} y={top + 6} width={10} height={2.2} rx={1.1} style={{ fill: 'var(--nu-body)' }} />}
			{[-6, 0, 6].map(x => <circle key={x} cx={X + x} cy={top - 7} r={1.7} className="nu-solid" opacity={dots * on} />)}
			<g className={on > .5 ? 'nu-on-ink' : undefined}><Pic name={name} at={[X, mix(BASE - 15, top + 21, on)]} size={20} /></g>
		</>
	);
}
const LONG = 5.2;
/** A tap turns it on, and a drag takes it all the way up. */
const pulled = (t: number, low = .5) => ({ on: seg(t, .75, .95) - seg(t, LONG - .4, LONG - .1), share: mix(low, 1, seg(t, 1.5, 2.7)) });
const Hands = ({ t, low = .5 }: { t: number; low?: number }) => {
	const a: Spot = [X, topOf(low) + 22], b: Spot = [X, topOf(1) + 22];
	return <><Wave at={a} t={t} from={.75} /><Hand at={along(t, [[0, 96, 128], [.6, ...a], [1.45, ...a], [2.7, ...b], [3.4, 92, b[1] + 26]])} down={during(t, .62, .8, .1) + during(t, 1.3, 2.7)} o={seg(t, 0, .25) - seg(t, 2.9, 3.3)} /></>;
};
/** `shown`: the drawing with `k` of the effect, 0 to 1. */
const column = (name: GlyphName, shown: (k: number, look: Look) => ReactNode, { low, dots, middle, still = 3.4 }: { low?: number; dots?: boolean; middle?: boolean; still?: number } = {}): Demo => ({
	for: LONG, still,
	show: look => { const { on, share } = pulled(look.t, low); return <>{shown(on * share, look)}<Column name={name} on={on} share={share} dots={dots ? 1 : 0} middle={middle} /><Hands t={look.t} low={low} /></>; },
});
const photo = (name: GlyphName, of: string, more?: Parameters<typeof column>[2]) => column(name, k => <><Photo of="none" /><Photo of={of} o={k} /></>, more);
/** What moves the edges is not faded, that would show them twice: it changes at once. */
const aberration = column('chromaticAberration', k => <><Photo of="none" /><Photo of="chromaticAberration" o={k > .25 ? 1 : 0} /></>);
/** On, it bends one way; up past its middle, the other. */
const distortion = column('distortion', (k, { t }) => <Photo of={k > .72 ? 'distortion' : k > .1 && k < .46 && t < 3 ? 'distortion-in' : 'none'} />, { low: .35, middle: true });
/** From one to another of several pictures, as many as it takes a second. */
const every = (t: number, a: number, n: number) => Math.floor(t * a) % n;

const MOTES = Array.from({ length: 16 }, (_, i) => ({ x: (i * 73.7) % W, y: (i * 41.3) % H, r: 1.6 + (i * 1.7) % 3, go: 5 + (i * 3.1) % 9, dark: i % 3 === 0 }));
const FORMS = ['circle', 'square', 'stroke'] as const;
const Motes = ({ t, k, form = 'circle' }: { t: number; k: number; form?: (typeof FORMS)[number] }) => <>{MOTES.slice(0, Math.round(MOTES.length * k)).map((m, i) => { const x = (m.x + t * m.go) % (W + 12) - 6, y = m.y + Math.sin(t * .9 + i) * 5, fill = m.dark ? '#121212' : '#f7f5f0'; return form === 'circle' ? <circle key={i} cx={x} cy={y} r={m.r} fill={fill} /> : form === 'square' ? <rect key={i} x={x - m.r} y={y - m.r} width={m.r * 2} height={m.r * 2} fill={fill} transform={`rotate(${i * 23} ${x} ${y})`} /> : <path key={i} d={`M${x - m.r * 1.8} ${y + m.r}Q${x} ${y - m.r * 1.6} ${x + m.r * 1.8} ${y}`} stroke={fill} strokeWidth={m.r * .8} strokeLinecap="round" fill="none" />; })}</>;

const dof: Demo = column('dof', (k, { t }) => {
	// The sharp one: the figure's, and then the nearest.
	const at = 2 + seg(t, 3.5, 4.1) * 2;
	return (
		<>
			<defs>{LAYERS.map((of, i) => <filter key={of} id={`nu-soft-${of}`} x="-.05" y="-.05" width="1.1" height="1.1"><feGaussianBlur stdDeviation={(Math.min(2.2, Math.max(0, Math.abs(i - at) - .25)) * 2.1 * k).toFixed(2)} /></filter>)}</defs>
			<World x={Math.sin(t * 1.2) * 14} zoom={1.03} filter={of => `url(#nu-soft-${of})`} />
		</>
	);
}, { dots: true });
const FOG = { back: .62, middle: .42, figure: .16, near: 0, front: 0 };
const fog: Demo = column('fog', (k, { t }) => <World x={Math.sin(t * 1.2) * 14} over={of => FOG[of] > 0 && <rect x={-40} y={-40} width={W + 80} height={H + 80} fill="#ece7dc" opacity={FOG[of] * k} />} />);

const printed = (from: string, to: string, name: GlyphName): Demo => ({
	for: 5, still: 3,
	show: ({ t }) => { const k = seg(t, 1.05, 1.6) - seg(t, 4.5, 4.9), at: Spot = [X, 44]; return <><Photo of={from} /><Photo of={to} o={k} /><Column name="superRiso" on={1} share={.35} dots={1} /><Orb name={name} at={at} k={1.05} /><Wave at={at} t={t} from={1} /><Hand at={along(t, [[.2, 92, 92], [.85, ...at], [1.3, ...at], [1.9, 88, 74]])} down={during(t, .85, 1.03)} o={during(t, .25, 1.6, .25)} /></>; },
});

const FX: Record<Extract<InnerId, `fx_${string}`>, Demo> = {
	fx_grain: photo('grain', 'grain'), fx_grunge: photo('grunge', 'grunge', { low: .67 }), fx_riso: photo('riso', 'riso'), fx_vignette: photo('vignette', 'vignette'), fx_glow: photo('glow', 'glow'),
	fx_chromaticAberration: aberration, fx_distortion: distortion,
	fx_dof: dof, fx_fog: fog,
	fx_particles: column('particles', (k, { t }) => <><Photo of="none" /><Motes t={t} k={k} /></>, { dots: true }),
	fx_wiggle: column('wiggle', (k, { t }) => <><Photo of="none" />{k > .1 && ['wiggle', 'wiggle-1', 'wiggle-2', 'wiggle-3'].map((of, i) => <Photo key={of} of={of} o={every(t, 5, 4) === i ? 1 : 0} />)}</>, { low: .67 }),
	fx_livingInk: column('livingInk', (k, { t }) => <><Photo of="ink" />{k > .05 && [0, 1, 2, 3].map(i => <Photo key={i} of={`ink-${i}`} o={every(t, 5, 4) === i ? 1 : 0} />)}</>, { dots: true }),
	fx_pixelArt: column('pixelArt', k => <><Photo of="none" />{[['pixel-3', .1], ['pixel-7', .5], ['pixel-12', .85]].map(([of, from]) => <Photo key={of} of={of as string} o={k > (from as number) ? 1 : 0} />)}</>, { low: .27, dots: true }),
	fx_superRiso: photo('superRiso', 'print-riso', { low: .2, dots: true }),
};

/** One already on: its dots, and what comes out over them. */
const form: Demo = {
	for: 6, still: 2.6,
	show: ({ t }) => {
		const out = seg(t, .95, 1.2) - seg(t, 5.5, 5.8), dots: Spot = [X, topOf(.2) - 7], a: Spot = [X, 30], b: Spot = [X + 42, 30], i = t < 2.4 ? 0 : t < 3.7 ? 1 : 2;
		return (
			<>
				<Photo of="none" /><Motes t={t} k={1} form={FORMS[i]} />
				<Column name="particles" on={1} share={.2} dots={1} />
				<g opacity={out} transform={`translate(0 ${(6 * (1 - out)).toFixed(1)})`}><Orb name={`op_${FORMS[i]}`} at={a} k={1.08} /><Orb name="op_size_large" at={b} k={1.08} /></g>
				<Wave at={dots} t={t} from={.9} /><Wave at={a} t={t} from={2.4} /><Wave at={a} t={t} from={3.7} />
				<Hand at={along(t, [[0, 100, 122], [.7, ...dots], [1.2, ...dots], [2.1, ...a], [4, ...a], [4.6, 90, 80]])} down={during(t, .75, .92, .08) + during(t, 2.2, 2.38, .08) + during(t, 3.5, 3.68, .08)} o={seg(t, 0, .25) - seg(t, 4.1, 4.5)} />
			</>
		);
	},
};
/** One style after another. */
const settings: Demo = {
	for: 6, still: 2.6,
	show: ({ t }) => {
		const at: Spot = [X, 44], all = ['print-riso', 'print-style-1', 'print-style-2'], i = t < 1.2 ? 0 : t < 3.1 ? 1 : 2;
		return <><Photo of={all[0]} /><Photo of={all[1]} o={seg(t, 1.2, 1.6) - seg(t, 5.6, 5.95)} /><Photo of={all[2]} o={seg(t, 3.1, 3.5) - seg(t, 5.6, 5.95)} /><Column name="superRiso" on={1} share={.35} dots={1} /><Orb at={at} k={1.05}><text y={5} className="nu-word-in" style={{ fontSize: 14 }}>{i + 1}</text></Orb><Wave at={at} t={t} from={1.2} /><Wave at={at} t={t} from={3.1} /><Hand at={along(t, [[.2, 96, 100], [1, ...at], [3.3, ...at], [4, 90, 80]])} down={during(t, 1, 1.18, .08) + during(t, 2.9, 3.08, .08)} o={during(t, .25, 3.5, .25)} /></>;
	},
};
const everyOne: Demo = {
	for: 4.6, still: 1,
	show: ({ t }) => { const off = seg(t, 1.35, 1.5) - seg(t, 3.15, 3.3), at: Spot = [30, 30]; return <><Photo of="none" /><Photo of="every" o={1 - off} /><Orb name="EFFECTS" at={at} on={1 - off} k={1.05} /><Wave at={at} t={t} from={1.35} /><Wave at={at} t={t} from={3.15} /><Hand at={along(t, [[.4, 88, 80], [1.1, ...at], [3.3, ...at], [3.9, 86, 76]])} down={during(t, 1.15, 1.32, .08) + during(t, 2.95, 3.12, .08)} o={during(t, .45, 3.5, .25)} /></>; },
};

export const effects: Demo = photo('vignette', 'vignette');
export const riso: Demo = {
	for: 7.2, still: 1.2,
	show: ({ t }) => { const all = ['print-riso', 'print-xerox', 'print-stencil'], names = ['riso', 'op_xerox', 'op_stencil'] as const, u = t % 7.2, i = Math.floor(u / 2.4); return <><Photo of={all[(i + 2) % 3]} /><Photo of={all[i]} o={seg(u % 2.4, 0, .35)} /><Orb name={names[i]} at={[30, 30]} k={1.05} /></>; },
};
export const EFFECT_DEMOS = { ...FX, form, xerox: printed('print-riso', 'print-xerox', 'op_xerox'), stencil: printed('print-xerox', 'print-stencil', 'op_stencil'), settings, every: everyOne };
/** Before its card is open: their pictures, so that none is waited for. */
export const loadEffects = () => { for (const url of Object.values(FILES)) new Image().src = url; };
