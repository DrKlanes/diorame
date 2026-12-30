// The scenes of CINEMA but for the effects (demosEffects.tsx): the drawing with its planes at their distances, and a camera that goes among them as each
// one of the app's does (canvas/cinematicCamera.ts), shorter.
import type { ReactNode } from 'react';
import { Level, Steps } from '../cinema/Level';
import type { GlyphName } from '../glyphs';
import { clamp, mix } from '../springs';
import { Figure, Pane, Plane, type PlaneId } from './drawing';
import { along, during, H, Hand, Orb, Pic, Press, seg, Slab, W, Wave, type Demo, type Look, type Spot } from './stage';
import type { InnerId } from './ids';

const TAU = Math.PI * 2;
/** How far each plane is. */
const FAR: Record<PlaneId | 'figure', number> = { back: 14, middle: 7, near: 4.4, figure: 3.5, front: 2.8 };
const ORDER = ['back', 'middle', 'near', 'figure', 'front'] as const, C: Spot = [W / 2, 84];
export type Pose = { x?: number; y?: number; z?: number; turn?: number; zoom?: number };
/** `apart`: how much there is between the planes, 1 as it is and 0 all together. `long`: a longer lens, from further away. `over`: what goes on each plane, or in front of it. */
export function World({ x = 0, y = 0, z = 0, turn = 0, zoom = 1, apart = 1, long = 0, palette, filter, over, pinned }: Pose & { apart?: number; long?: number; palette: readonly string[]; filter?: (of: PlaneId | 'figure') => string | undefined; over?: (of: PlaneId | 'figure') => ReactNode; /** It does not go with the camera. */ pinned?: PlaneId }) {
	return (
		<g transform={`translate(${C[0]} ${C[1]}) rotate(${turn.toFixed(2)}) scale(${zoom.toFixed(4)}) translate(${-C[0]} ${-C[1]})`}>
			{ORDER.map(of => {
				const far = mix(5, FAR[of], apart) + long, left = far - z;
				if (left < .35) return null;
				const isPinned = pinned === of, k = isPinned ? 1.04 : far / left, dx = isPinned ? 0 : -x * k / far, dy = isPinned ? 0 : -y * k / far, o = clamp((left - .35) / .5, 0, 1);
				return (
					<g key={of} opacity={o} filter={filter?.(of)}>
						<g transform={`translate(${(C[0] + dx).toFixed(2)} ${(C[1] + dy).toFixed(2)}) scale(${k.toFixed(4)}) translate(${-C[0]} ${-C[1]})`}>{of === 'figure' ? <Figure day x={92} y={62} k={.42} palette={palette} /> : <Plane of={of} />}</g>
						{over?.(of)}
					</g>
				);
			})}
		</g>
	);
}
/** A camera that does not come round: it goes out and comes in again. */
const cut = (t: number, long: number) => seg(t, 0, .3) * (1 - seg(t, long - .35, long));
const shot = (long: number, still: number, pose: (t: number) => Pose, isCut = false): Demo => ({ for: long, still, show: ({ t, palette }) => <g opacity={isCut ? cut(t, long) : 1}><World {...pose(t)} palette={palette} /></g> });
const turnOf = (t: number, long: number) => t / long * TAU;
/** The stops of Narrativa, one for each plane. */
const STOPS: [at: number, Pose][] = [[0, { z: 0 }], [.9, { z: .2 }], [2.1, { x: 40, z: 1.4 }], [2.8, { x: 44, z: 1.55 }], [4, { x: -46, y: 6, z: 1.6 }], [4.7, { x: -50, y: 6, z: 1.72 }], [5.9, { x: 60, y: -26, z: 1.35, zoom: 1.3 }], [6.8, { x: 62, y: -28, z: 1.42, zoom: 1.34 }]];
function story(t: number): Pose {
	const i = Math.max(1, STOPS.findIndex(s => s[0] > t)), [a, from] = STOPS[i - 1], [b, to] = STOPS[i] ?? STOPS[STOPS.length - 1], k = seg(t, a, b), of = (key: keyof Pose, no: number) => mix(from[key] ?? no, to[key] ?? no, k);
	return { x: of('x', 0), y: of('y', 0), z: of('z', 0), zoom: of('zoom', 1) };
}

const CAMERAS: Record<Extract<InnerId, `cam_${string}`>, Demo> = {
	cam_flat: {
		for: 4.6, still: 1.6,
		show: ({ t, palette }) => { const go = along(t, [[.6, 0, 0], [1.8, 22, 8], [3.2, -20, -7], [4.2, 0, 0]]); return <><g transform={`translate(${go[0]} ${go[1]})`}><World palette={palette} /></g><Hand at={[150 + go[0], 100 + go[1]]} down={during(t, .4, 4.2)} o={during(t, .15, 4.35, .2)} /></>; },
	},
	cam_orbit: {
		for: 5, still: 1.7,
		show: ({ t, palette }) => { const go = along(t, [[.6, 0, 0], [1.9, 74, 20], [3.5, -74, -20], [4.6, 0, 0]]); return <><World x={-go[0]} y={-go[1]} turn={go[0] * .018} zoom={1.05} palette={palette} /><Hand at={[138 + go[0] * .8, 104 + go[1] * .8]} down={during(t, .4, 4.6)} o={during(t, .15, 4.7, .2)} /></>; },
	},
	cam_zoom: shot(5, 2.5, t => ({ zoom: 1 + .34 * (1 - Math.cos(turnOf(t, 5))) / 2 })),
	cam_forward: shot(5.4, 3, t => ({ x: Math.sin(t) * 9, y: Math.cos(t * .7) * 6, z: t * .62 }), true),
	cam_twist: shot(5.4, 2.4, t => ({ z: .25 + t * .5, turn: Math.sin(t * 1.5) * 9, zoom: 1.1 }), true),
	cam_truck: shot(7, 1.75, t => ({ x: Math.sin(turnOf(t, 7)) * 46 })),
	cam_crane: shot(6, 1.5, t => ({ y: Math.sin(turnOf(t, 6)) * 40, z: .12, zoom: 1.05 })),
	cam_arc: shot(4.4, 1.1, t => ({ x: Math.sin(turnOf(t, 4.4)) * 88 })),
	cam_spiral: shot(5.4, 2.8, t => ({ x: Math.cos(t * 2.4) * 34, y: Math.sin(t * 2.4) * 26, z: .2 + t * .52, zoom: 1.04 }), true),
	cam_yoyo: shot(5.6, 2.8, t => ({ z: 2.1 * (1 - Math.cos(turnOf(t, 5.6))) / 2 })),
	cam_pulse: shot(4.8, 2.6, t => ({ x: Math.sin(t * 13) * 5, y: Math.cos(t * 13) * 4, z: .1 + t * .5 - Math.cos(t * 7.85) * .13 }), true),
	cam_storytelling: shot(6.8, 2.6, story, true),
};

/** The viewfinder, or one of the three around it: an arc that fills up, dragged from where the hand is. */
const AT: Spot = [238, 108];
function Dial({ share, name, steps, on = 0, k = 1.25 }: { share: number; name?: GlyphName; steps?: number; on?: number; k?: number }) {
	return (
		<g transform={`translate(${AT[0]} ${AT[1]}) scale(${k})`}>
			<circle r={21} className="nu-solid" />
			<g className="nu-on-ink">
				{steps ? <Steps r={15} of={steps} on={on} /> : <Level r={15.5} share={share} mark={2.6} />}
				{name ? <Pic name={name} at={[0, 0]} size={18} /> : <g fill="currentColor">{[[-5, -3, 1.7], [4, -5, 1.2], [6, 3, 1.9], [-2, 5, 1.3], [0, 0, 1]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>}
			</g>
		</g>
	);
}
/** The hand on it: takes it, goes up `far` px, and leaves. */
const Pull = ({ t, from, to, far = 46 }: { t: number; from: number; to: number; far?: number }) => <Hand at={along(t, [[from - .6, AT[0] - 26, 138], [from, AT[0], AT[1]], [to, AT[0], AT[1] - far], [to + .6, AT[0] - 30, AT[1] - far + 12]])} down={during(t, from - .05, to)} o={during(t, from - .55, to + .15, .25)} />;

const speed: Demo = {
	for: 6, still: 2.4,
	show: ({ t, palette }) => {
		// Slow, then faster under the hand, and a tap stops it.
		const go = seg(t, 1.1, 2.1), stop = 4.35, u = Math.min(t, stop), turns = u * .9 + Math.max(0, Math.min(u, 2.1) - 1.1) ** 2 * 1.5 + Math.max(0, u - 2.1) * 3;
		return <><g opacity={cut(t, 6)}><World x={Math.sin(turns) * 56} palette={palette} /></g><Dial share={mix(.35, .85, go)} /><Pull t={t} from={1.1} to={2.1} /><Press t={t} at={4.2} on={AT} from={[196, 126]} to={[200, 130]} />{t > stop && <Pic name="pause" at={[AT[0], AT[1] - 42]} size={20} />}</>;
	},
};
const focal: Demo = {
	for: 6, still: 1.4,
	show: ({ t, palette }) => { const go = seg(t, 1.6, 2.9) - seg(t, 5.3, 5.9); return <><World x={Math.sin(turnOf(t, 3)) * mix(66, 100, go)} z={mix(1, 0, go)} long={mix(0, 12, go)} zoom={mix(1, 1.12, go)} palette={palette} /><Dial share={mix(.12, .9, go)} name="FOCAL" /><Pull t={t} from={1.6} to={2.9} /></>; },
};
const distance: Demo = {
	for: 5, still: 2.6,
	show: ({ t, palette }) => { const go = seg(t, 1, 2.3) - seg(t, 4.2, 4.9); return <><World z={1.7 * go} palette={palette} /><Dial share={mix(.3, .85, go)} name="DISTANCE" /><Pull t={t} from={1} to={2.3} /></>; },
};
const hand: Demo = {
	for: 6, still: 3,
	show: ({ t, palette }) => {
		const at = [.9, 2.3, 3.7], on = at.filter(a => t > a + .1).length, k = on * 1.5 * (1 - seg(t, 5.6, 5.9));
		return <><World x={(Math.sin(t * 4.1) + Math.sin(t * 10.4) * .4) * k * 5} y={(Math.cos(t * 3.4) + Math.sin(t * 12) * .4) * k * 4} turn={Math.sin(t * 2.9) * k * .25} zoom={1.04} palette={palette} /><Dial share={0} name="HANDHELD" steps={3} on={on} />{at.map(a => <Wave key={a} at={AT} t={t} from={a + .1} />)}<Hand at={along(t, [[.2, 200, 136], [.8, ...AT], [4, ...AT], [4.7, 204, 128]])} down={at.reduce((n, a) => n + during(t, a - .05, a + .12, .08), 0)} o={during(t, .2, 4.2, .25)} /></>;
	},
};

/** The corner, with some of its cameras: touching another one, the drawing goes another way. */
export const cameras: Demo = {
	for: 7, still: 3.6,
	show: ({ t, palette }) => {
		const spots: [GlyphName, Spot][] = [['truck', [170, 128]], ['forward', [184, 94]], ['spiral', [212, 72]], ['crane', [246, 60]]], picks: [at: number, i: number][] = [[0, 0], [2.2, 1], [4.6, 3]], now = picks.filter(p => t >= p[0]).pop()!, u = t - now[0];
		const pose: Pose = now[1] === 0 ? { x: Math.sin(t * 1.5) * 52 } : now[1] === 1 ? { z: u * .72, x: Math.sin(u) * 8 } : { y: Math.sin(u * 2.1) * 40, z: .12, zoom: 1.05 }, o = seg(t, 0, .25) * (1 - seg(t, 6.75, 7)) * (now[0] ? seg(u, 0, .22) : 1) * (1 - Math.max(...picks.slice(1).map(p => during(t, p[0] - .2, p[0] - .02, .02) )));
		return (
			<>
				<g opacity={clamp(o, 0, 1)}><World {...pose} palette={palette} /></g>
				<path d={`M${W + 2} 22A124 124 0 0 0 138 ${H + 2}H${W + 2}Z`} className="nu-piece-body" /><path d={`M${W + 2} 96A50 50 0 0 0 226 ${H + 2}H${W + 2}Z`} className="nu-solid" />
				{spots.map(([name, at], i) => <g key={name}><circle cx={at[0]} cy={at[1]} r={14} className="nu-solid" opacity={i === now[1] ? 1 : 0} /><g className={i === now[1] ? 'nu-on-ink' : undefined}><Pic name={name} at={at} size={20} /></g></g>)}
				<Wave at={spots[1][1]} t={t} from={2.2} /><Wave at={spots[3][1]} t={t} from={4.6} />
				<Hand at={along(t, [[1.2, 120, 112], [2, ...spots[1][1]], [2.5, ...spots[1][1]], [3.2, 130, 60], [3.8, 140, 40], [4.4, ...spots[3][1]], [4.9, ...spots[3][1]], [5.5, 196, 24]])} down={during(t, 2.05, 2.25, .1) + during(t, 4.45, 4.65, .1)} o={during(t, 1.3, 2.9, .3) + during(t, 3.7, 5.2, .3)} />
			</>
		);
	},
};
export const lens: Demo = speed;

const aim: Demo = {
	for: 6, still: 2.2,
	show: ({ t, palette }) => {
		const go = seg(t, 1.25, 2.2) - seg(t, 4.2, 5), at: Spot = [196, 70], key: Spot = [30, 30], near = 1.55;
		return (
			<>
				<g transform={`translate(${mix(0, C[0] - at[0] * near, go)} ${mix(0, 74 - at[1] * near, go)}) scale(${mix(1, near, go)})`}><World x={Math.sin(turnOf(t, 3)) * 26} palette={palette} /></g>
				<Orb name="recentre" at={key} on={during(t, 4.1, 4.4)} k={1.05} />
				<Wave at={at} t={t} from={.95} /><Wave at={at} t={t} from={1.25} /><Hand at={at} down={during(t, .85, .95, .06) + during(t, 1.12, 1.22, .06)} o={during(t, .4, 1.5, .25)} /><Press t={t} at={4.1} on={key} from={[84, 72]} to={[80, 66]} />
			</>
		);
	},
};
const air: Demo = {
	for: 6, still: 3,
	show: ({ t, palette }) => { const go = seg(t, 1.3, 2.7) - seg(t, 5.3, 5.9); return <><World x={Math.sin(turnOf(t, 3)) * 62} z={mix(0, .7, go)} apart={mix(.06, 1, go)} zoom={mix(1.13, 1, go)} palette={palette} /><Dial share={mix(.06, .9, go)} name="SPACING" /><Pull t={t} from={1.3} to={2.7} /></>; },
};
/** What is seen, in a window with its corners: for what comes out of it. */
const Frame = ({ children, w = 212, h = 120, x = 32 }: { children: ReactNode; w?: number; h?: number; x?: number }) => <><Pane x={x} y={10} w={w} h={h} r={8}>{children}</Pane></>;
const shotOf: Demo = {
	for: 4.4, still: 1.8,
	show: ({ t, palette }) => {
		const at = 1.5, u = Math.min(t, at), flash = Math.max(0, 1 - Math.abs(t - at - .08) * 6), k = t > at ? 1 - .06 * seg(t, at, at + .2) : 1;
		return <g opacity={cut(t, 4.4)}><g transform={`translate(${W / 2} ${H / 2}) scale(${k}) translate(${-W / 2} ${-H / 2})`}><Frame><World x={Math.sin(u * 2) * 60} z={u * .3} palette={palette} /><rect width={W} height={H} fill="#fff" opacity={flash * .85} /></Frame><path d="M20 28V7Q20 3 24 3H46M230 3H252Q256 3 256 7V28M256 112V133Q256 137 252 137H230M46 137H24Q20 137 20 133V112" className="nu-hold" /></g></g>;
	},
};
const Bar = ({ k }: { k: number }) => <><rect x={52} y={135} width={172} height={5} rx={2.5} className="nu-piece-line" /><rect x={52} y={135} width={Math.max(5, 172 * k)} height={5} rx={2.5} className="nu-solid" /></>;
const video: Demo = { for: 5, still: 2.6, show: ({ t, palette }) => { const k = clamp((t - .2) / 4.5, 0, 1); return <><Frame><g opacity={cut(t, 5)}><World x={Math.sin(t * 1.3) * 40} z={t * .5} palette={palette} /></g></Frame><Bar k={k} /></>; } };
/** Moved by hand, and then the same again on its own. */
const takeIt: Demo = {
	for: 6.8, still: 1.6,
	show: ({ t, palette }) => {
		const way: [number, number, number][] = [[0, 0, 0], [.9, 62, 18], [1.8, -50, -14], [2.6, -14, 6]], isTaking = t < 3.4, u = isTaking ? clamp(t - .5, 0, 2.6) : clamp(t - 3.7, 0, 2.6), go = along(u, way), k = u / 2.6;
		return (
			<>
				<Frame><g opacity={seg(t, 0, .25) * (1 - seg(t, 6.5, 6.8)) * (1 - during(t, 3.25, 3.5, .12) * .9)}><World x={-go[0]} y={-go[1]} turn={go[0] * .02} zoom={1.05} palette={palette} /></g></Frame>
				<Bar k={k} />
				<circle cx={38} cy={137.5} r={4.5} className="nu-knob" opacity={isTaking ? (Math.floor(t * 2) % 2 ? .25 : 1) : 0} />
				<Hand at={[138 + go[0], 78 + go[1]]} down={1} o={isTaking ? during(t, .25, 3.1, .2) : 0} />
			</>
		);
	},
};
const GOES: GlyphName[] = ['capture', 'video', 'take', 'diorama'];
export const take: Demo = {
	for: 4.8, still: 2.6,
	show: ({ t, palette }) => {
		const go = seg(t, .9, 1.25) - seg(t, 4.4, 4.75), on = seg(t, 1.95, 2.1), foot = seg(t, 2.05, 2.4), key: Spot = [247, 26], w = mix(38, 196, go), h = mix(36, mix(90, 128, foot), go), spot = (i: number): Spot => [96 + i * 45, 72], show = seg(go, .55, 1);
		return (
			<>
				<World x={Math.sin(turnOf(t, 4.8)) * 50} palette={palette} />
				<Slab x={266 - w} y={8} w={w} h={h} /><circle cx={247} cy={26} r={14.5} className="nu-solid" opacity={go * .1} /><Pic name="export" at={key} />
				<g opacity={show}>{GOES.map((name, i) => <Orb key={name} name={name} at={spot(i)} on={i === 1 ? on : 0} />)}</g>
				<g opacity={foot * show}>{[0, 1, 2].map(i => <rect key={i} x={118 + i * 40} y={104} width={34} height={20} rx={10} className={i === 0 ? 'nu-solid' : 'nu-piece-line'} />)}</g>
				<Wave at={key} t={t} from={.85} /><Wave at={spot(1)} t={t} from={2} />
				<Hand at={along(t, [[0, 210, 116], [.6, ...key], [1.2, ...key], [1.75, ...spot(1)], [2.3, ...spot(1)], [2.8, spot(1)[0] - 40, 122]])} down={during(t, .65, .82) + during(t, 1.8, 1.97)} o={seg(t, 0, .25) - seg(t, 2.6, 2.9)} />
			</>
		);
	},
};
/** The five of the column, one after another. */
export const look: Demo = {
	for: 5, still: 1.6,
	show: ({ t, palette }: Look) => {
		const names: GlyphName[] = ['recentre', 'format', 'darkPaper', 'EFFECTS', 'SPACING'], i = Math.min(4, Math.floor(t));
		return <><World x={Math.sin(turnOf(t, 5)) * 56} z={.2} palette={palette} /><Slab x={9} y={-8} w={38} h={162} />{names.map((name, q) => <g key={name}><circle cx={28} cy={17 + q * 28} r={13} className="nu-solid" opacity={q === i ? 1 : 0} /><g className={q === i ? 'nu-on-ink' : undefined}><Pic name={name} at={[28, 17 + q * 28]} size={20} /></g></g>)}</>;
	},
};

export const CINEMA_DEMOS = { ...CAMERAS, speed, focal, distance, hand, aim, air, shot: shotOf, video, takeIt };
