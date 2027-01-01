// The palette in the corner: the twenty-four colours always in sight and in their place, the loaded one in the core, as it will paint, and
// around it, once open, the finish, «all the layers» and the other palette. The finish is chosen with its signs and with nothing else;
// those of a gradient and the loaded colour bring out the dial with the rest of it. It uses the actions of today's palette
// (colorpalette/): finish, angle and intensity belong to the layer.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { COLOR_NAME_KEYS } from '../../../constants/palette';
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';
import { basePath, BOX, corePath, corner, FOLDED, isOver, loadedTransform, makeFan, OPEN, PLACES, stationAngle, stationTransform } from './fan';
import { Dial } from './Dial';
import { Glyph } from './glyphs';
import { FinishSign } from './finishSign';
import { FINISHES, InkPaint, type Finish, type Ink } from './ink';
import { dialBox, isByDial, isDialOut, showDial, useDialOut } from './hand';
import { FINGERTIP, listen, type Control } from './press';
import { Carried } from './recolor/Carried';
import { makeCarry } from './recolor/carry';
import { EveryLayer } from './recolor/EveryLayer';
import { layersWith, type Offer } from './recolor/offer';
import { clamp, mix, place, pull, spring } from './springs';
import { Swatches } from './Swatches';
import { hideTip, nameOnHover, tipAbove, tipAround } from './tip';
import { GradientKeys, useGradientPull } from './GradientPull';
import { addZone, closeZone, onAway, openZone, removeZone, type Zone } from './zones';

const FINISH_KEYS: Record<Finish, string> = { flat: 'palette.segment.flat', gradient: 'palette.segment.gradient', fade: 'palette.segment.fade' };

/** The palette's own life outside React: its springs and what they paint. Its dial is part of it while it is out, and goes with it. */
function makePalette(svg: () => SVGSVGElement | null, onZone: () => void) {
	const paint = () => {
		const root = svg();
		if (!root) return;
		fan.layOut();
		const e = open.x, shown = clamp((e - .4) / .45, 0, 1).toFixed(3);
		root.querySelector('.nu-base')!.setAttribute('d', basePath(mix(FOLDED, OPEN, e)));
		root.querySelector('.nu-core')!.setAttribute('d', corePath(e));
		const swatches = root.querySelector('.nu-swatches')!.children;
		for (const d of fan.dots) {
			const [reach, ring, dot] = swatches[d.place].children as unknown as SVGElement[], near = d.near.x * (1 - d.chosen.x) * e;
			const cut = (r: number) => `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)}) scale(${r.toFixed(3)})`;
			reach.setAttribute('cx', d.x.toFixed(2));
			reach.setAttribute('cy', d.y.toFixed(2));
			reach.setAttribute('r', (d.half + .5).toFixed(2));
			// The light ones have an edge, half of it outside: it is not to make them larger.
			dot.setAttribute('transform', cut(d.r - (dot.classList.contains('nu-faint') ? .5 : 0)));
			ring.setAttribute('transform', cut(d.r + mix(2.3, 3.2, e) * d.chosen.x + 2 * near));
			ring.setAttribute('stroke-width', (mix(1.4, 1.9, e) * d.chosen.x + 1.3 * near).toFixed(2));
			ring.style.opacity = d.chosen.x > .01 ? '1' : near > .01 ? '.7' : '0';
		}
		root.querySelectorAll<SVGGElement>('[data-station]').forEach((g, i) => { g.setAttribute('transform', stationTransform(i, e)); g.style.opacity = shown; });
		root.querySelector('[data-loaded]')!.setAttribute('transform', loadedTransform(e));
	};
	const open = spring(0, 300, paint), fan = makeFan(paint);
	const zone: Zone = addZone(
		'.nu-palette, .nu-dial, .nu-every',
		(x, y, isOpen) => isOver(x, y, isOpen) || (isOpen && isDialOut() && isByDial(x, y)),
		(isOpen, x, y) => {
			svg()?.classList.toggle('nu-open', isOpen);
			if (!isOpen) { point(-1); showDial(false); }
			pull(open, isOpen ? 1 : 0, isOpen ? 330 : 190);
			const { x: cx, y: cy } = corner(), px = x === undefined ? BOX : x - cx + BOX, py = y === undefined ? 0 : y - cy + BOX;
			// The dots nearest to the pointer go first.
			for (const d of fan.dots) pull(d.open, isOpen ? 1 : 0, isOpen ? mix(330, 150, clamp(Math.hypot(d.x - px, d.y - py) / 230, 0, 1)) : 260);
			onZone();
		},
		'palette',
	);
	/** Marks the colour under the pointer, and no other. */
	const point = (at: number) => { for (const d of fan.dots) { const to = d.place === at ? 1 : 0; if (d.near.to !== to) pull(d.near, to); } };
	const choose = (at: number, first: boolean) => { for (const d of fan.dots) { const to = d.place === at ? 1 : 0; if (first) place(d.chosen, to); else if (d.chosen.to !== to) pull(d.chosen, to); } if (first) paint(); };
	return { fan, open, zone, point, choose };
}

type Props = { ink: Ink; dark: boolean; locked: boolean; onZone: () => void; paletteZone: { current: Zone | null } };

export function Palette({ ink, dark, locked, onZone, paletteZone }: Props) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const svgRef = useRef<SVGSVGElement>(null);
	const [palette] = useState(() => makePalette(() => svgRef.current, onZone));
	const isPlain = ink.finish === 'flat', isOut = useDialOut() && !isPlain && !locked;
	const carriedRef = useRef<HTMLDivElement>(null);
	const [carry] = useState(() => makeCarry(() => { const root = carriedRef.current; return root && { root, light: root.querySelector('canvas')!, drop: root.querySelector('svg')! }; }));
	const [pulling, setPulling] = useState(false), [offer, setOffer] = useState<Offer | null>(null);
	const endOffer = useCallback(() => setOffer(null), []);
	const gradientPull = useGradientPull(ink, setPulling);
	const { activePaletteId, currentColorIndex } = state;
	const places = PLACES[activePaletteId];

	useEffect(() => {
		paletteZone.current = palette.zone;
		// Open when a stroke starts, it goes back into its corner without being drawn again.
		const off = onAway(away => { if (away) svgRef.current?.parentElement?.style.setProperty('--nu-shrink', (FOLDED / mix(FOLDED, OPEN, palette.open.x)).toFixed(3)); });
		return () => { off(); paletteZone.current = null; removeZone(palette.zone); };
	}, [palette, paletteZone]);

	// The same colour of the other palette is the one with the same index, and it goes to its own place there.
	const painted = useRef(false);
	useLayoutEffect(() => { palette.choose(places.indexOf(currentColorIndex), !painted.current); painted.current = true; }, [palette, places, currentColorIndex]);

	// Another layer, or an undo, may have none: then it does not come back by itself with the next gradient.
	useEffect(() => { if (isPlain || locked) showDial(false); }, [isPlain, locked]);
	useEffect(() => () => showDial(false), []);

	const setFinish = (finish: Finish) => {
		if (finish !== 'flat') openZone(palette.zone);
		showDial(finish !== 'flat');
		if (ink.finish === finish) return;
		if (finish === 'flat') { dispatch({ type: 'SET_PALETTE_MODE', payload: 'flat' }); return; }
		dispatch({ type: 'SET_PALETTE_MODE', payload: 'grad' });
		dispatch({ type: 'SET_PALETTE_GRADIENT_TYPE', payload: finish === 'gradient' ? 'solid' : 'fade' });
	};
	const other = activePaletteId === 'primary' ? 'alternative' : 'primary';
	const stations = [
		{ id: 'all', name: t('palette.applyToAll.label'), tip: t('palette.applyToAll.tooltip'), on: state.paletteApplyToAllActive, act: () => dispatch({ type: 'TOGGLE_PALETTE_APPLY_TO_ALL' }) },
		...FINISHES.map(finish => ({ id: finish, name: t(FINISH_KEYS[finish]), tip: t(FINISH_KEYS[finish]), on: ink.finish === finish, act: () => setFinish(finish) })),
		{ id: 'other', name: t(other === 'primary' ? 'palette.segment.primary' : 'palette.segment.alt'), tip: t('palette.other'), on: undefined, act: () => dispatch({ type: 'SET_ACTIVE_PALETTE', payload: other }) },
	];

	/** Around the fan; with the dial there, over it. */
	const sayAround = (angle: number, text: string, ms?: number, color?: string) => {
		const c = corner();
		if (isDialOut()) tipAbove(dialBox(), { text, color }, ms); else tipAround(c.x, c.y, OPEN, angle, { text, color }, ms);
	};
	const chooseAt = (at: number) => {
		const s = getState(), index = PLACES[s.activePaletteId][at], color = s.palette[index], key = COLOR_NAME_KEYS.get(color);
		if (index !== s.currentColorIndex) dispatch({ type: 'SET_COLOR_INDEX', payload: index });
		sayAround(palette.fan.rest[at].angle, key ? t(key) : color, 900, color);
	};

	const find = (target: Element, x: number, y: number): Control | null => {
		const { fan, zone } = palette, wasOpen = zone.open, c = corner();
		const open = () => openZone(zone, x || undefined, y || undefined);
		const station = target.closest('[data-station]');
		if (station) { const s = stations.find(q => q.id === station.getAttribute('data-station'))!; return { open, tap: s.act }; }
		if (target.closest('[data-loaded]')) {
			// Folded, a touch only opens: and a finger cannot pull what it could not see.
			if (isPlain) return { open };
			return { open, tap: wasOpen || !x ? () => { openZone(zone); showDial(!isDialOut()); } : undefined, drag: { ...gradientPull, noFinger: !wasOpen } };
		}
		const swatch = target.closest('[data-place]');
		const at = swatch ? Number(swatch.getAttribute('data-place')) : fan.nearest(x - c.x + BOX, y - c.y + BOX);
		if (at < 0) return { open };
		// The colour that was touched is the one chosen, though the fan opens under the hand. Sliding on, the rest follow from it.
		const from = fan.rest[at];
		let ox = 0, oy = 0, last = at, hand: 'mouse' | 'pen' | 'touch' = 'mouse', before = -1;
		// Out of the palette, it is the colour that was pressed that goes: the one to paint with stays as it was.
		const takeOut = (nx: number, ny: number) => {
			const s = getState();
			if (s.isDrawing || s.textSession.isActive || isOver(nx, ny, zone.open)) return;
			if (before >= 0 && before !== s.currentColorIndex) dispatch({ type: 'SET_COLOR_INDEX', payload: before });
			hideTip();
			closeZone(zone);
			carry.start(s.palette[PLACES[s.activePaletteId][at]], hand);
		};
		const isOnPaper = (nx: number, ny: number) => !!document.elementsFromPoint(nx, ny).find(el => !carriedRef.current!.contains(el))?.matches('[data-drawing-canvas]');
		return {
			open,
			tap: () => chooseAt(at),
			drag: {
				widest: FINGERTIP,
				begin: by => { hand = by; before = getState().currentColorIndex; if (!(wasOpen && palette.open.x > .95)) { ox = from.x - (x - c.x + BOX); oy = from.y - (y - c.y + BOX); } },
				move: (_dx, _dy, nx, ny) => {
					if (!carry.isOn()) takeOut(nx, ny);
					if (carry.isOn()) { carry.move(nx, ny, isOnPaper(nx, ny), getState()); return; }
					// A finger does not choose by sliding: it cannot see what it covers.
					if (hand === 'touch') return;
					const next = fan.placeAt(c.x - nx - ox, c.y - ny - oy); if (next !== last) { last = next; chooseAt(next); }
				},
				end: () => {
					if (carry.isOn()) {
						const s = getState(), { from, isElsewhere, x: px, y: py } = carry.drop(s), to = s.palette[PLACES[s.activePaletteId][at]];
						if (isElsewhere) toast(t('toast.ink.elsewhere'), { id: 'ink-elsewhere', duration: 2500 });
						if (!from) return;
						dispatch({ type: 'CHANGE_INK', payload: { from, to } });
						if (from !== to.toLowerCase() && layersWith(s, from).length) setOffer({ from, to, x: px, y: py, at: performance.now() });
					} else if (last === at && hand !== 'touch') chooseAt(at);
				},
				cancel: () => carry.leave(),
			},
		};
	};
	const lightName = t(ink.radial ? 'palette.light' : 'palette.direction');
	const say = (target: Element) => {
		const id = target.closest('[data-station]')?.getAttribute('data-station');
		if (id) { const i = stations.findIndex(s => s.id === id); sayAround(stationAngle(i), stations[i].tip, 0); return; }
		if (!isPlain && target.closest('[data-loaded]')) sayAround(Math.PI / 4, lightName, 0);
	};
	const latest = useRef({ find, say });
	latest.current = { find, say };
	useEffect(() => {
		const svg = svgRef.current!, { fan, point } = palette;
		const hover = (e: PointerEvent) => { if (e.pointerType === 'touch') return; const c = corner(); point(fan.nearest(e.clientX - c.x + BOX, e.clientY - c.y + BOX)); };
		const leave = () => point(-1), focus = (e: FocusEvent) => { if ((e.target as Element).matches(':focus-visible')) openZone(palette.zone); };
		svg.addEventListener('pointermove', hover);
		svg.addEventListener('pointerleave', leave);
		svg.addEventListener('focusin', focus);
		const off = [listen(svg, (...args) => latest.current.find(...args)), nameOnHover(svg, target => latest.current.say(target))];
		return () => { svg.removeEventListener('pointermove', hover); svg.removeEventListener('pointerleave', leave); svg.removeEventListener('focusin', focus); off.forEach(f => f()); };
	}, [palette]);

	const a = ink.angle * Math.PI / 180, l = mix(5, 15, ink.intensity), loadedDot = ink.radial ? { cx: ink.lightX * 18, cy: ink.lightY * 18 } : { cx: Math.cos(a) * l, cy: Math.sin(a) * l };

	return (
		<>
			<div className="nu-palette" data-palette={activePaletteId} data-color-palette data-locked={locked || undefined}>
				<svg ref={svgRef} width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`}>
					<path className="nu-base" />
					<path className="nu-core" />
					<Swatches palette={state.palette} paletteId={activePaletteId} current={currentColorIndex} dark={dark} />
					{stations.map(s => (
						<g key={s.id} data-station={s.id} role="button" tabIndex={0} aria-label={s.name} aria-pressed={s.on}>
							<circle className="nu-reach" r={13.5} />
							{s.id === 'all' || s.id === 'other' ? (
								<>
									<circle className="nu-back" r={11.5} />
									<g className="nu-sign" transform="translate(-10 -10) scale(.83)"><Glyph name={s.id === 'all' ? 'allLayers' : 'otherPalette'} /></g>
								</>
							) : (
								<><circle className="nu-frame" r={11.5} /><FinishSign finish={s.id as Finish} /></>
							)}
						</g>
					))}
					<defs><InkPaint id="nu-ink" ink={ink} /></defs>
					<g data-loaded {...(isPlain ? {} : { role: 'button', tabIndex: 0, 'aria-label': lightName, 'aria-expanded': isOut })}>
						<circle className="nu-reach" r={27} />
						<circle r={23} fill="url(#nu-chequer)" />
						<circle className="nu-edge" r={23} fill={isPlain ? ink.color : 'url(#nu-ink)'} />
						{/* Not while it is being pulled: it is under the hand, and the dial shows it. */}
						{!isPlain && !pulling && <circle {...loadedDot} r={3.2} fill="#fff" stroke="#1b1b1a" strokeOpacity={.6} />}
					</g>
				</svg>
				{isOut && <GradientKeys ink={ink} />}
			</div>
			<Dial ink={ink} isOut={isOut} open={() => openZone(palette.zone)} />
			<Carried ref={carriedRef} />
			{offer && <EveryLayer key={offer.at} offer={offer} onEnd={endOffer} />}
		</>
	);
}
