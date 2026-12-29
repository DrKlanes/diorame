// CINEMA's corner, in the palette's place and with its gesture: the twelve cameras in two rows, always in sight; in the core, the
// viewfinder, that is dragged for the speed and touched to hold the camera; and around it, once open, focal length, distance and handheld.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { analytics } from '../../../../analytics/analytics';
import { useTranslation } from '../../../../i18n';
import { setCameraPaused, useCameraPaused } from '../../../../utils/cameraPause';
import { useStrataCamera } from '../../StrataContext';
import { basePath, BOX, corePath, corner, EDGE, FOLDED, isOver, OPEN } from '../fan';
import { Drawing } from '../glyphs';
import { listen, type Control } from '../press';
import { clamp, mix, pull, spring } from '../springs';
import { nameOnHover, tipAround } from '../tip';
import { addZone, openZone, removeZone } from '../zones';
import { cameraSpot, LENS, lensSpot, LEVEL, partAt, stationSpot, type Part } from './cameraFan';
import { CAMERAS, DISTANCE, FOCAL, HANDHELD } from './cameras';
import { Level, Steps } from './Level';
import { movesAlone } from './motes';
import { dragOf, useCameraDials, type Dial } from './useCameraDials';
import { Viewfinder } from './Viewfinder';

const USED_KEY = 'diorame-camera-speed-used';
const wasUsed = () => { try { return localStorage.getItem(USED_KEY) === '1'; } catch { return false; } };
/** Pencil and mouse on the viewfinder: a tap up to here, a drag from there, and nothing in between (px). A finger has its own (press.ts). */
const TAP = 7, DRAG = 10;
const SAY_MS = 1100;

const place = (g: Element, { x, y, scale }: { x: number; y: number; scale: number }) => g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(3)})`);

/** Its life outside React: how far open it is, and what that paints. */
function makeCorner(root: () => HTMLElement | null) {
	const paint = () => {
		const el = root();
		if (!el) return;
		const e = open.x, lens = lensSpot(e);
		el.querySelector('.nu-base')!.setAttribute('d', basePath(mix(FOLDED, OPEN, e)));
		el.querySelector('.nu-core')!.setAttribute('d', corePath(e));
		el.querySelectorAll('[data-place]').forEach((g, i) => place(g, cameraSpot(i, e)));
		el.querySelectorAll<SVGGElement>('[data-station]').forEach((g, i) => { place(g, stationSpot(i, e)); g.style.opacity = clamp((e - .4) / .45, 0, 1).toFixed(3); });
		place(el.querySelector('[data-loaded]')!, lens);
		el.querySelector<HTMLElement>('.nu-lens')!.style.transform = `translate(${(lens.x - LENS).toFixed(2)}px,${(lens.y - LENS).toFixed(2)}px) scale(${lens.scale.toFixed(3)})`;
	};
	const open = spring(0, 300, paint);
	const zone = addZone(isOver, isOpen => {
		root()?.querySelector('svg')?.classList.toggle('nu-open', isOpen);
		pull(open, isOpen ? 1 : 0, isOpen ? 330 : 190);
	});
	return { open, zone, paint };
}

export function CameraCorner({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrataCamera();
	const { t } = useTranslation();
	const dials = useCameraDials(), { speed, focal, distance, hand } = dials;
	const isPaused = useCameraPaused();
	const root = useRef<HTMLDivElement>(null);
	const [piece] = useState(() => makeCorner(() => root.current));
	const [isUsed, setUsed] = useState(wasUsed);
	const type = state.cinematicType, canPause = movesAlone(type, hand.value !== null);

	useLayoutEffect(() => piece.paint(), [piece]);
	useEffect(() => () => removeZone(piece.zone), [piece]);

	const say = (angle: number, text: string, ms = SAY_MS) => { const c = corner(); tipAround(c.x, c.y, piece.zone.open ? OPEN : FOLDED, angle, { text }, ms); };
	const stations = [
		{ id: 'focal', line: FOCAL, name: focal.name, dial: focal },
		{ id: 'distance', line: DISTANCE, name: distance.name, dial: distance },
		{ id: 'hand', line: HANDHELD, name: t('bottombar.view.handheld.tooltip'), dial: null },
	];

	const choose = (i: number) => {
		const next = CAMERAS[i];
		if (next.type !== getState().cinematicType) { dispatch({ type: 'SET_CINEMATIC_TYPE', payload: next.type }); analytics.cameraPreset(next.type); }
		say(cameraSpot(i, 1).angle, t(next.name));
	};
	const togglePause = () => {
		if (!canPause) { say(Math.PI / 4, t('cinema.byHand'), 1800); return; }
		setCameraPaused(!isPaused);
		say(Math.PI / 4, t(isPaused ? 'cinema.running' : 'cinema.paused'));
	};
	const markUsed = () => { if (isUsed) return; setUsed(true); try { localStorage.setItem(USED_KEY, '1'); } catch { /* it will be shown again */ } };

	// What a drag says is read after the state it has just changed (`latest`).
	const following = (which: 'speed' | 'focal' | 'distance' | 'hand', angle: number, begun?: () => void) => {
		const tell = (ms: number) => requestAnimationFrame(() => latest.current.say(angle, latest.current.dials[which].said, ms));
		return dragOf(() => { begun?.(); return dials[which].drag(); }, () => tell(0), () => tell(SAY_MS));
	};

	const partOf = (target: Element, x: number, y: number): Part | null => {
		const el = target.closest('[data-loaded], [data-station], [data-place]');
		if (el?.hasAttribute('data-loaded')) return { kind: 'lens' };
		if (el?.hasAttribute('data-place')) return { kind: 'camera', at: Number(el.getAttribute('data-place')) };
		if (el) return { kind: 'station', at: stations.findIndex(s => s.id === el.getAttribute('data-station')) };
		const c = corner();
		return partAt(x - c.x + BOX, y - c.y + BOX, piece.open.x);
	};
	const find = (target: Element, x: number, y: number): Control | null => {
		const wasOpen = piece.zone.open, part = partOf(target, x, y);
		const open = () => openZone(piece.zone, x || undefined, y || undefined);
		if (!part) return { open };
		if (part.kind === 'camera') return { open, tap: () => choose(part.at) };
		if (part.kind === 'lens') return { open, tap: togglePause, still: TAP, drag: speed.off ? undefined : { ...following('speed', Math.PI / 4, markUsed), from: DRAG } };
		const { id, dial } = stations[part.at], angle = stationSpot(part.at, 1).angle, isOff = dial ? dial.off : hand.off;
		if (isOff) return { open, tap: () => { if (dial?.reason) say(angle, dial.reason, 1800); } };
		const tap = dial ? () => say(angle, dial.said) : () => { hand.next(); requestAnimationFrame(() => latest.current.say(angle, latest.current.dials.hand.said)); };
		// Folded it is not seen, and a finger cannot drag what it does not see.
		return { open, tap: wasOpen ? tap : undefined, still: TAP, drag: { ...following(id as 'focal' | 'distance' | 'hand', angle), from: DRAG, noFinger: !wasOpen } };
	};
	const sayName = (target: Element) => {
		const el = target.closest('[data-loaded], [data-station], [data-place]');
		if (!el) return;
		const part = partOf(target, 0, 0)!;
		if (part.kind === 'lens') say(Math.PI / 4, t('cinema.viewfinder'), 0);
		else if (part.kind === 'camera') say(cameraSpot(part.at, 1).angle, t(CAMERAS[part.at].name), 0);
		else say(stationSpot(part.at, 1).angle, stations[part.at].name, 0);
	};
	const latest = useRef({ find, sayName, say, dials });
	latest.current = { find, sayName, say, dials };
	useEffect(() => {
		const el = root.current!, svg = el.querySelector('svg')!;
		const focus = (e: FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) openZone(piece.zone); };
		el.addEventListener('focusin', focus);
		const off = [listen(svg, (...args) => latest.current.find(...args)), nameOnHover(svg, target => latest.current.sayName(target))];
		return () => { el.removeEventListener('focusin', focus); off.forEach(f => f()); };
	}, [piece]);

	const slider = (id: string, dial: Dial) => (
		<input key={id} type="range" className="nu-keys" data-dial={id} style={{ right: EDGE, bottom: EDGE }} {...{ min: dial.slider.min, max: dial.slider.max, step: dial.slider.step, value: dial.slider.value }}
			disabled={dial.off} aria-label={dial.name} aria-valuetext={dial.said} onChange={e => dial.slider.set(Number(e.target.value))} />
	);

	return (
		<div ref={root} className="nu-palette nu-corner">
			{slider('speed', speed)}
			{slider('focal', focal)}
			{slider('distance', distance)}
			<svg width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`}>
				<path className="nu-base" />
				<path className="nu-core" />
				{CAMERAS.map((camera, i) => (
					<g key={camera.type} data-place={i} role="button" tabIndex={0} aria-label={t(camera.name)} aria-pressed={camera.type === type}>
						<circle className="nu-reach" r={19} />
						<circle className="nu-disc" r={17} />
						<g transform="translate(-11.5 -11.5) scale(.96)"><Drawing of={camera.line} /></g>
					</g>
				))}
				{stations.map(({ id, line, name, dial }) => (
					<g key={id} data-station={id} data-off={(dial ? dial.off : hand.off) || undefined} {...(dial ? { 'aria-hidden': true } : { role: 'button', tabIndex: 0, 'aria-label': hand.value ? hand.said : name, 'aria-pressed': hand.value !== null })}>
						<circle className="nu-reach" r={16} />
						{dial ? <Level r={12.5} share={dial.share} mark={2.1} /> : <Steps r={11.5} of={hand.steps} on={hand.step} />}
						<g transform="translate(-7.8 -7.8) scale(.65)"><Drawing of={line} /></g>
					</g>
				))}
				<g data-loaded role="button" tabIndex={0} aria-label={t(isPaused ? 'cinema.play' : 'cinema.pause')} data-paused={isPaused || undefined} data-off={speed.off || undefined}>
					<circle className="nu-reach" r={LEVEL + 3} />
					<circle className="nu-disc" r={LENS} />
					<Level r={LEVEL} share={speed.share} mark={3.4} arrows={!isUsed && !speed.off} />
				</g>
			</svg>
			<Viewfinder type={type} speed={state.cinematicSpeed ?? 1} handheld={hand.value} paused={isPaused} dark={dark} />
		</div>
	);
}
