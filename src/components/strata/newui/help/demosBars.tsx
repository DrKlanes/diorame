// The scenes of the bars: the file, the two modes, the view and where the drawing goes.
import type { ReactNode } from 'react';
import { FIXED_PALETTE } from '../../../../constants/palette';
import type { GlyphName } from '../glyphs';
import { clamp, mix } from '../springs';
import { BODY, bodyAt, COUNT, Country, Figure, HOME, Layer, LAYERS, onPaper, Pane, type LayerId } from './drawing';
import { along, during, H, Hand, KEY, Orb, Pic, Press, seg, Sheet, Slab, W, Wave, type Demo, type Spot } from './stage';

/** The planes opening up, `go`, with the camera going from side to side. */
const DEEP: Record<LayerId, number> = { back: .1, middle: .5, figure: 1.1, near: 1.5, front: 2.4 };
function Deep({ go, sway }: { go: number; sway: number }) {
	const plane = (deep: number) => { const k = 1 + go * deep * .11; return `translate(${(W / 2 + sway * deep * 9).toFixed(2)} ${(100 + go * deep * 1.5).toFixed(2)}) scale(${k.toFixed(4)}) translate(${-W / 2} -100)`; };
	return <>{LAYERS.map(of => <Layer key={of} of={of} transform={plane(DEEP[of])} />)}</>;
}
/** The switch of the top bar over the drawing, that comes apart. */
export const modes: Demo = {
	for: 6, still: 2.7,
	show: ({ t, words }) => {
		const inside = seg(t, 1, 1.35) - seg(t, 5.6, 5.9), go = seg(t, 1.1, 2.3) - seg(t, 5.5, 6), sway = Math.sin((t - 1.1) * 1.55) * go, word: Spot = [178, 23], x = mix(83, 151, inside);
		return (
			<>
				<Deep go={go} sway={sway} />
				<rect x={80} y={7} width={128} height={32} rx={14} className="nu-piece-body" />
				<rect x={x} y={10} width={mix(66, 54, inside)} height={26} rx={13} className="nu-solid" />
				<text x={116} y={27} className="nu-word-in" style={{ fill: inside < .5 ? 'var(--nu-body)' : 'currentColor' }}>{words.draw}</text>
				<text x={178} y={27} className="nu-word-in" style={{ fill: inside > .5 ? 'var(--nu-body)' : 'currentColor' }}>{words.cinema}</text>
				<Wave at={word} t={t} from={.95} />
				<Hand at={along(t, [[0, 214, 84], [.7, ...word], [1.2, ...word], [1.8, 222, 70]])} down={during(t, .72, .9)} o={seg(t, 0, .25) - seg(t, 1.5, 1.85)} />
			</>
		);
	},
};
export const hide: Demo = {
	for: 4.4, still: 2.3,
	show: ({ t }) => {
		const off = seg(t, .95, 1.25) - seg(t, 3.3, 3.55), key: Spot = [246, 24], o = 1 - off;
		return (
			<>
				<Country />
				<g opacity={o}><Slab x={10} y={10} w={70} h={28} /><Slab x={10} y={86} w={28} h={50} /><Slab x={104} y={10} w={64} h={28} /><rect x={110} y={14} width={28} height={20} rx={10} className="nu-solid" /><Slab x={236} y={50} w={28} h={62} />{[0, 1, 2].map(i => <circle key={i} cx={24 + i * 21} cy={24} r={3} className="nu-solid" />)}{[0, 1].map(i => <circle key={i} cx={24} cy={101 + i * 20} r={3} className="nu-solid" />)}</g>
				<Orb name={off > .5 ? 'eye' : 'eyeOff'} at={key} k={1.05} />
				<Press t={t} at={.85} on={key} from={[190, 110]} to={[200, 92]} /><Press t={t} at={3.2} on={key} from={[200, 92]} to={[190, 110]} />
			</>
		);
	},
};

export const file: Demo = {
	for: 4.6, still: 1.35,
	show: ({ t }) => {
		const gone = seg(t, 1.1, 1.3) - seg(t, 2.9, 3.1), undo = during(t, .9, 1.2), redo = during(t, 2.7, 3), two: Spot[] = [[132, 100], [164, 88]], three: Spot[] = [[116, 104], [148, 88], [181, 92]];
		return (
			<>
				<Country figure={<Layer of="figure" o={1 - gone} />} />
				<Slab x={12} y={10} w={148} h={36} />
				{(['file', 'save', 'undo', 'redo'] as const).map((name, i) => <g key={name}><circle cx={31 + i * 36.5} cy={28} r={14.5} className="nu-solid" opacity={name === 'undo' ? undo * .14 : name === 'redo' ? redo * .14 : 0} /><Pic name={name} at={[31 + i * 36.5, 28]} size={20} /></g>)}
				{two.map((at, i) => <g key={i}><Wave at={at} t={t} from={1.08} /><Hand at={at} down={during(t, .85, 1.05)} o={during(t, .45, 1.6, .25)} /></g>)}
				{three.map((at, i) => <g key={i}><Wave at={at} t={t} from={2.88} /><Hand at={at} down={during(t, 2.65, 2.85)} o={during(t, 2.2, 3.4, .25)} /></g>)}
			</>
		);
	},
};
const save: Demo = {
	for: 4.4, still: 1.2,
	show: ({ t }) => {
		const came = seg(t, .4, .8) - seg(t, 4.1, 4.4), isSaved = t < .55 || t > 2.35;
		return <><Country x={86} y={16} w={176} h={114} r={8} figure={<g transform={`translate(${HOME.x} ${HOME.y}) scale(${mix(.7, 1, came).toFixed(3)}) translate(${-HOME.x} ${-HOME.y})`}><Layer of="figure" o={came} /></g>} /><Orb name={isSaved ? 'saved' : 'save'} at={KEY} k={1.25} />{!isSaved && <circle cx={KEY[0] + 13} cy={KEY[1] - 13} r={4.5} className="nu-knob" />}<Press t={t} at={2.2} /></>;
	},
};
/** The folders, after the drawings: how long the name of each one is. */
const FOLDERS = [36, 26, 40];
const open: Demo = {
	for: 4.4, still: 1.1,
	show: ({ t, palette }) => {
		const go = seg(t, 1.15, 1.6) - seg(t, 4.1, 4.35), at = (i: number) => ({ x: 14 + i % 3 * 85, y: 9 + Math.floor(i / 3) * 51, w: 78, h: 45 }), box = at(1), r = { x: mix(box.x, 0, go), y: mix(box.y, 0, go), w: mix(box.w, W, go), h: mix(box.h, H, go) };
		const cards: ReactNode[] = [<Figure key="f" x={138} y={73} k={1.5} palette={palette} />, null, <><Layer of="back" kind="other" /><Layer of="middle" kind="other" /></>, <><Layer of="back" /><Layer of="front" /></>, <><Layer of="back" /><Layer of="middle" kind="swap" /></>];
		return (
			<>
				<g opacity={1 - go}>{cards.map((c, i) => c && <Pane key={i} {...at(i)} over={i > 0}>{c}</Pane>)}{FOLDERS.map((long, i) => { const x = 14 + i * 85; return <g key={i}><rect x={x} y={112} width={78} height={24} rx={7} className="nu-solid" opacity={.09} /><Pic name="open" at={[x + 14, 124]} size={17} /><rect x={x + 27} y={122} width={long} height={4} rx={2} className="nu-solid" opacity={.9} /></g>; })}</g>
				<Pane {...r} edge={go < .98}>{LAYERS.map(of => <Layer key={of} of={of} />)}</Pane>
				<Wave at={[138, 34]} t={t} from={1} /><Hand at={along(t, [[0, 196, 126], [.75, 138, 34], [1.3, 138, 34], [1.9, 180, 60]])} down={during(t, .8, .97)} o={seg(t, 0, .2) - seg(t, 1.6, 1.9)} />
			</>
		);
	},
};
const twin: Demo = {
	for: 4.4, still: 3,
	show: ({ t }) => {
		const go = seg(t, .7, 1.3) - seg(t, 4, 4.35), swap = seg(t, 2, 2.3) - seg(t, 4, 4.3), w = 118, h = 78, x = mix(79, 12, go), X = mix(79, 146, go);
		return <><Pane x={x} y={34} w={w} h={h}>{LAYERS.map(p => <Layer key={p} of={p} />)}</Pane><Pane x={X + .01} y={34} w={w} h={h}>{LAYERS.map(p => <Layer key={p} of={p} />)}<g opacity={swap}>{LAYERS.map(p => <Layer key={p} of={p} kind="other" />)}</g></Pane></>;
	},
};
/** Three layers, three frames: how it moves. */
const animation: Demo = {
	for: 4, still: .3,
	show: ({ t, palette }) => {
		const now = Math.floor(t * 6) % 4, frame = now === 3 ? 1 : now, bends = [0, .5, 1];
		return (
			<>
				<Slab x={14} y={-20} w={68} h={186} />
				{bends.map((bend, i) => { const y = 114 - i * 41; return <g key={i}><Sheet at={[48, y]} w={46} h={33} on={i === frame ? 1 : 0}><svg x={1} y={1} width={44} height={31} viewBox="0 0 140 98"><Figure x={70} y={50} k={1.08} palette={palette} bend={bend} /></svg></Sheet><text x={32} y={y + 12} className="nu-word-in" style={{ fontSize: 9 }}>{i + 1}</text></g>; })}
				<Figure x={178} y={78 + Math.sin(t * Math.PI) * 3} k={1.25} palette={palette} bend={bends[frame]} />
			</>
		);
	},
};
const paper: Demo = {
	for: 4.2, still: 2.2,
	show: ({ t, palette, dark }) => {
		const k = seg(t, .95, 1.25) - seg(t, 3.7, 4), now = dark ? 1 - k : k;
		return <><rect width={W} height={H} fill="#fdfcf9" /><rect width={W} height={H} fill="#151514" opacity={now} /><Figure x={172} y={74} k={1.2} palette={palette} fill={onPaper(palette)} /><Orb name="darkPaper" at={KEY} on={k} k={1.2} /><Press t={t} at={.85} /></>;
	},
};

const PLACES: GlyphName[] = ['capture', 'svg', 'timelapse', 'diorama', 'print'];
/** The button of «Llevar a…», that grows into its panel. `go`: how far. */
export function TakeKey({ go, w, h, word }: { go: number; w: number; h: number; word: string }) {
	const wide = mix(116, w, go), tall = mix(36, h, go);
	return <><Slab x={266 - wide} y={8} w={wide} h={tall} /><rect x={153} y={11} width={110} height={30} rx={15} className="nu-solid" opacity={go * .1} /><text x={197} y={30} className="nu-word-in">{word}</text><Pic name="export" at={[247, 26]} /></>;
}
export const exportTo: Demo = {
	for: 4.4, still: 2.5,
	show: ({ t, words }) => {
		const go = seg(t, .9, 1.25) - seg(t, 4.1, 4.4), on = seg(t, 1.95, 2.1), foot = seg(t, 2.05, 2.4), key: Spot = [247, 26], spot = (i: number): Spot => [66 + i * 42, 72], show = seg(go, .55, 1);
		return (
			<>
				<Country />
				<TakeKey go={go} w={226} h={mix(90, 128, foot)} word={words.take} />
				<g opacity={show}>{PLACES.map((name, i) => <Orb key={name} name={name} at={spot(i)} on={i === 2 ? on : 0} />)}<Pic name="export" at={[66 + 4 * 42 + 13, 62]} size={13} /></g>
				<g opacity={foot * show}>{[0, 1, 2].map(i => <rect key={i} x={92 + i * 40} y={104} width={34} height={20} rx={10} className={i === 0 ? 'nu-solid' : 'nu-piece-line'} />)}</g>
				<Wave at={key} t={t} from={.85} /><Wave at={spot(2)} t={t} from={2} />
				<Hand at={along(t, [[0, 210, 116], [.6, ...key], [1.2, ...key], [1.75, ...spot(2)], [2.3, ...spot(2)], [2.8, spot(2)[0] + 30, 122]])} down={during(t, .65, .82) + during(t, 1.8, 1.97)} o={seg(t, 0, .25) - seg(t, 2.6, 2.9)} />
			</>
		);
	},
};
/** With its paper, and without it. */
const capture: Demo = {
	for: 5, still: 3.6,
	show: ({ t }) => {
		const bare = seg(t, 2.4, 2.75) - seg(t, 4.6, 4.95), flash = Math.max(0, 1 - Math.abs(t - .95) * 7) + Math.max(0, 1 - Math.abs(t - 3.3) * 7), k = 1 - .04 * (during(t, .95, 1.1) + during(t, 3.3, 3.45));
		return (
			<g transform={`translate(${W / 2} ${H / 2}) scale(${k}) translate(${-W / 2} ${-H / 2})`}>
				<clipPath id="nu-shot"><rect x={32} y={13} width={212} height={120} rx={8} /></clipPath>
				<g clipPath="url(#nu-shot)"><rect width={W} height={H} fill="url(#nu-chequer)" opacity={bare} /><g opacity={1 - bare}><Country /></g><Layer of="figure" /><rect width={W} height={H} fill="#fff" opacity={flash * .85} /></g>
				<path d="M20 30V9Q20 5 24 5H46M230 5H252Q256 5 256 9V30M256 116V137Q256 141 252 141H230M46 141H24Q20 141 20 137V116" className="nu-hold" />
			</g>
		);
	},
};
const NODES = bodyAt.reduce<[number, number][]>((all, p) => (all.length && Math.hypot(p[0] - all[all.length - 1][0], p[1] - all[all.length - 1][1]) < 6.5 ? all : [...all, p]), []);
/** Under the paint, its outline and its points. */
const svg: Demo = {
	for: 4.6, still: 2.2,
	show: ({ t, palette }) => {
		const x = mix(10, 262, seg(t, .7, 2.3) - seg(t, 3, 4.3)), F = { x: 138, y: 76, k: 1.42 };
		return (
			<>
				<clipPath id="nu-over"><rect x={x} width={W} height={H} /></clipPath><clipPath id="nu-lines"><rect width={x} height={H} /></clipPath>
				<g clipPath="url(#nu-over)"><Figure {...F} palette={palette} /></g>
				<g clipPath="url(#nu-lines)" className="nu-wires"><Figure {...F} palette={palette} fill={() => 'none'} />{NODES.map(([a, b], i) => <rect key={i} x={F.x + a * F.k - 2.4} y={F.y + b * F.k - 2.4} width={4.8} height={4.8} className="nu-knob" />)}</g>
				<path d={`M${x} 6V140`} className="nu-hold" /><circle cx={x} cy={73} r={7} className="nu-knob" />
			</>
		);
	},
};
const timelapse: Demo = {
	for: 5.4, still: 3,
	show: ({ t }) => {
		const k = clamp((t - .3) / 4.1, 0, 1), o = 1 - seg(t, 5.1, 5.4), step = Math.floor(k * 24) / 24, of = (i: number) => clamp(step * 5 - i, 0, 1);
		return (
			<>
				<g opacity={o}>
					{LAYERS.map((p, i) => (p === 'figure'
						? <Figure key={p} day {...HOME} palette={FIXED_PALETTE} only={part => part < of(i) * COUNT || (part === BODY && of(i) > 0)} />
						: <g key={p}><clipPath id={`nu-lapse-${p}`}><path d={`M-40 -40H${-40 + 380 * of(i)}L${-90 + 380 * of(i)} 200H-40Z`} /></clipPath><g clipPath={`url(#nu-lapse-${p})`}><Layer of={p} /></g></g>))}
				</g>
				<rect x={52} y={126} width={172} height={5} rx={2.5} className="nu-piece-body" /><rect x={52} y={126} width={Math.max(5, 172 * k)} height={5} rx={2.5} className="nu-solid" />
			</>
		);
	},
};
/** A window with its planes behind, that a finger turns. */
const diorama: Demo = {
	for: 5, still: 1.7,
	show: ({ t }) => {
		const go = Math.sin(t * Math.PI * 2 / 5), F = { x: 40, y: 14, w: 196, h: 108 }, B = { x: 62 - go * 12, y: 26, w: 152, h: 82 };
		const corners = [[F.x, F.y, B.x, B.y], [F.x + F.w, F.y, B.x + B.w, B.y], [F.x, F.y + F.h, B.x, B.y + B.h], [F.x + F.w, F.y + F.h, B.x + B.w, B.y + B.h]];
		return (
			<>
				<clipPath id="nu-stage"><rect {...{ x: F.x, y: F.y, width: F.w, height: F.h }} rx={4} /></clipPath>
				<g clipPath="url(#nu-stage)">
					<rect x={F.x} y={F.y} width={F.w} height={F.h} className="nu-mini" />
					<svg {...{ x: B.x, y: B.y, width: B.w, height: B.h }} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice"><Layer of="back" /></svg>
					{corners.map(([a, b, c, d], i) => <path key={i} d={`M${a} ${b}L${c} ${d}`} className="nu-piece-line" />)}<rect x={B.x} y={B.y} width={B.w} height={B.h} className="nu-piece-line" />
					{([['middle', -9, 176, 21], ['figure', 2, 190, 19], ['near', 6, 198, 18], ['front', 15, 218, 11]] as const).map(([of, far, w, y]) => <svg key={of} x={W / 2 - w / 2 + go * far} y={y} width={w} height={w * H / W} viewBox={`0 0 ${W} ${H}`} overflow="visible"><Layer of={of} /></svg>)}
				</g>
				<rect x={F.x} y={F.y} width={F.w} height={F.h} rx={4} className="nu-hold" />
				<Hand at={[138 + go * 62, 134]} down={1} />
			</>
		);
	},
};
/** Three inks, one after another, and none quite in its place until the end. */
const print: Demo = {
	for: 5, still: 2.1,
	show: ({ t }) => {
		const inks = ['1 0 0 0 0  0 0 0 0 1  0 0 0 0 1', '0 0 0 0 1  0 1 0 0 0  0 0 0 0 1', '0 0 0 0 1  0 0 0 0 1  0 0 1 0 0'], off = [[9, 4], [-8, 5], [3, -7]], end = 1 - seg(t, 4.7, 5);
		return (
			<>
				<defs>{inks.map((m, i) => <filter key={i} id={`nu-ink-of-${i}`} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix values={`${m}  0 0 0 1 0`} /></filter>)}</defs>
				<rect width={W} height={H} fill="#fff" />
				<g opacity={end}>{inks.map((_, i) => { const came = seg(t, .3 + i * .75, .75 + i * .75), set = 1 - seg(t, 2.7, 3.2); return <g key={i} style={{ mixBlendMode: 'multiply' }} opacity={came} transform={`translate(${(off[i][0] * set - 60 * (1 - came)).toFixed(2)} ${(off[i][1] * set).toFixed(2)})`}><g filter={`url(#nu-ink-of-${i})`}><Country /></g></g>; })}</g>
			</>
		);
	},
};

export const view: Demo = {
	for: 5.2, still: 1.6,
	show: ({ t }) => {
		const apart = seg(t, .7, 1.8), back = seg(t, 3.25, 3.7), k = mix(mix(1, 1.75, apart), 1, back), dx = mix(mix(0, -26, apart), 0, back), c: Spot = [162, 76], span = mix(22, 50, apart);
		const a: Spot = [c[0] - span * .8 + dx * .4, c[1] + span * .6], b: Spot = [c[0] + span * .8 + dx * .4, c[1] - span * .6];
		return (
			<>
				<g transform={`translate(${c[0] + dx} ${c[1]}) scale(${k.toFixed(3)}) translate(${-c[0]} ${-c[1]})`}><Country /></g>
				<Slab x={9} y={8} w={36} h={130} />
				{(['recentre', 'format', 'darkPaper', 'guide'] as const).map((name, i) => <Pic key={name} name={name} at={[27, 27 + i * 31]} size={20} />)}
				{[a, b].map((at, i) => <Hand key={i} at={at} down={during(t, .5, 1.95)} o={during(t, .2, 2.1, .25)} />)}
				<Wave at={[27, 27]} t={t} from={3.2} /><Hand at={along(t, [[2.3, 74, 88], [2.9, 27, 27], [3.6, 27, 27], [4.1, 70, 60]])} down={during(t, 2.98, 3.15)} o={during(t, 2.35, 3.8, .25)} />
			</>
		);
	},
};
const centre: Demo = {
	for: 4, still: 2.4,
	show: ({ t }) => {
		const go = seg(t, 1, 1.6) - seg(t, 3.6, 3.95);
		return <><g transform={`translate(${mix(214, 172, go)} ${mix(126, 73, go)}) rotate(0) scale(${mix(.3, .62, go)}) translate(${-W / 2} ${-H / 2})`}><Country r={6} /></g><Orb name="recentre" at={KEY} on={during(t, .9, 1.15) * .9} k={1.2} /><Press t={t} at={.85} /></>;
	},
};
const format: Demo = {
	for: 6.6, still: 3,
	show: ({ t, words }) => {
		// The standard ones, and then one's own, from a corner.
		const sizes = [[W, 2 * H], [158, 89], [71, 89], [89, 89], [146, 76]], i = Math.min(4, Math.floor(t / 1.2)), own = i === 4, go = i === 0 ? 0 : own ? seg(t, 5.05, 5.9) : seg(t - i * 1.2, 0, .35), a = sizes[Math.max(0, i - 1)], b = sizes[i], w = mix(a[0], b[0], go), h = mix(a[1], b[1], go), x = 138 - w / 2, y = 91 - h / 2;
		const names = [words.free, 'A', '16:9', '4:3', '4:5', '1:1'], chosen = [0, 2, 4, 5, -1][i], corner: Spot = [x + w, y + h], knobs = own ? seg(t, 4.8, 4.95) : 0;
		return (
			<>
				{/* Lower than always: the sheet goes over its sky, and not over the figure. */}
				{LAYERS.map(of => <Layer key={of} of={of} transform="translate(0 16)" />)}
				{i > 0 && <><path d={`M-2 -2H${W + 2}V${H + 2}H-2ZM${x} ${y}V${y + h}H${x + w}V${y}Z`} fillRule="evenodd" className="nu-piece-fill" opacity={.72} /><rect x={x} y={y} width={w} height={h} className="nu-hold" /></>}
				{[[x, y], [x + w, y], corner, [x, y + h]].map(([cx, cy], q) => <circle key={q} cx={cx} cy={cy} r={4.6} className="nu-knob" opacity={knobs} />)}
				<Slab x={9} y={7} w={258} h={32} />
				{names.map((name, q) => { const cx = [35, 77, 115, 157, 198, 239][q], isOn = q === chosen; return <g key={name}><rect x={cx - 21} y={11} width={42} height={24} rx={12} className="nu-solid" opacity={isOn ? 1 : 0} /><text x={cx} y={27} className="nu-word-in" style={{ fontSize: 11, fill: isOn ? 'var(--nu-body)' : 'currentColor' }}>{name}</text></g>; })}
				{own && <Hand at={corner} down={during(t, 4.95, 6)} o={seg(t, 4.8, 4.95) - seg(t, 6.2, 6.45)} />}
			</>
		);
	},
};
const guide: Demo = {
	for: 3.8, still: 2,
	show: ({ t }) => {
		const on = seg(t, .95, 1.2) - seg(t, 3.4, 3.7);
		return (
			<>
				<Pane x={82} y={12} w={184} h={122}>{LAYERS.map(of => <Layer key={of} of={of} />)}{Array.from({ length: 13 * 8 }, (_, i) => { const cx = 138 + (i % 13 - 6) * 19, cy = 73 + (Math.floor(i / 13) - 3.5) * 19 + 9.5, isMid = i === 13 * 3 + 6; return <circle key={i} cx={cx} cy={cy} r={isMid ? 3.4 : 1.35} fill="#fff" opacity={on * (isMid ? 1 : .85)} />; })}</Pane>
				<Orb name="guide" at={KEY} on={on} k={1.2} /><Press t={t} at={.85} />
			</>
		);
	},
};

export const BAR_DEMOS: Record<string, Demo> = { save, open, twin, animation, paper, capture, svg, timelapse, diorama, print, centre, format, guide };

