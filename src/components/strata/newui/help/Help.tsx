// The help, inside the app: a round of its zones with the pieces alive, first DRAW and then CINEMA, and the map of all of them, where nothing answers. Both with the same card,
// that goes from one place to another tied to a dot; and from the map, into each panel (inside.ts), where it goes to a ring. Doing what a step says is as good as «Siguiente».
import './help.css';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { AppState } from '../../../../types/strataTypes';
import { useCameraPaused } from '../../../../utils/cameraPause';
import { useStrata, useStrataCamera } from '../../StrataContext';
import { Icon } from '../glyphs';
import { Framed } from '../home/Framed';
import { InkDefs, useInk } from '../ink';
import { LogoOwl } from '../LogoOwl';
import { isPressing } from '../press';
import { clamp, place as putAt, pull, spring } from '../springs';
import { Scene, type SceneId } from './demos';
import { loadEffects } from './demosEffects';
import { isLetterTime, letterSeen, showInk } from './door';
import { CINEMA, IN_DRAW, leaveHelp, openMap, openTour, readLetter, setHelp, STEPS, useHelp, ZONES, type Help as Now, type StepId } from './helpStore';
import type { InnerId, PlaceId } from './ids';
import { BARE, boxIn, cardIn, inkFor, roomOf, ROOMS } from './inside';
import { isUnderAWindow, watchKeyPresses } from './keys';
import { Letter } from './Letter';
import { CARD, EDGE, cardAt, placeOf, stepOf, type Box, type Spot } from './places';
import { H, W } from './stage';
import { STEP, type Apart } from './steps';
import { useHelpWords } from './useHelpWords';

export { bringLetter, offer, openMap } from './helpStore';

const PLACES: Record<AppState['mode'], PlaceId[]> = {
	drawing: ['file', 'modes', 'hide', 'export', 'depth', 'layers', 'ink', 'finish', 'view', 'blob', 'brush', 'eraser', 'move', 'text'],
	cinematic: ['file', 'modes', 'hide', 'take', 'depth', 'layers', 'cameras', 'lens', 'riso', 'effects', 'look'],
};
/** How much paper there is over the drawing in each step: where it is needed, little. */
const VEIL: Record<StepId, number> = { blob: .42, mirror: .3, ink: .2, shine: .15, layers: .62, space: .5, modes: .5, cameras: .12, pace: 0, effects: 0, more: 0, depth: 0, still: 0 };
/** What was done is seen before going on (ms); and CINEMA, a while longer before the end. */
const SEEN_MS = 1300, CINEMA_MS = 3600;
const DOT = 5.5, REACH = 26;
/** The ring stands this far from what it goes around. */
const AIR = 3;
const has = (b: Box, x: number, y: number, by: number) => x > b.left - by && x < b.right + by && y > b.top - by && y < b.bottom + by;
const area = (b: Box) => (b.right - b.left) * (b.bottom - b.top);

/** Where one is in the round: a dot for each zone, and the one it is in, in two. */
function Way({ step, says }: { step: number; says: string }) {
	const { zone } = STEPS[step], part = STEPS.slice(0, step).filter(s => s.zone === zone).length;
	return (
		<span className="nu-help-way" role="img" aria-label={says}>
			{Array.from({ length: ZONES }, (_, i) => i === zone ? <i key={i} data-now><b data-on={part >= 0 || undefined} /><b data-on={part > 0 || undefined} /></i> : <i key={i} data-door={i === IN_DRAW || undefined} data-on={i < zone! || undefined} />)}
		</span>
	);
}

const dismiss = (help: Now) => { if (help.is === 'letter') letterSeen(); leaveHelp(); };

export function Help({ dark }: { dark: boolean }) {
	const help = useHelp();
	return help.is === 'off' ? null : <Shown help={help} dark={dark} />;
}

function Shown({ help, dark }: { help: Exclude<Now, { is: 'off' }>; dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const { state: camera } = useStrataCamera();
	const t = useHelpWords(), ink = useInk();
	const card = useRef<HTMLDivElement>(null), marks = useRef<SVGSVGElement>(null);
	const inCinema = state.mode === 'cinematic', step = help.is === 'tour' ? STEPS[help.step].id : null, piece = help.is === 'tour' ? STEPS[help.step].piece : null, at = help.is === 'map' ? help.at : null, id = step ?? at;
	const inside = help.is === 'map' ? help.inside : undefined, door = at && roomOf(at, inCinema), items = door ? ROOMS[door.id].items : [], isIn = inside !== undefined && !!door;
	// `room`, `item`: the panel and the thing of it the ring goes around, in the map and in the second step of a zone. Only the map opens it here: a step has its own way (steps.ts).
	const room = isIn ? door.id : step ? STEP[step].room ?? null : null, item: InnerId | null = isIn ? items[inside!] : step ? STEP[step].item?.(state) ?? null : null;
	const isPaused = useCameraPaused(), places = PLACES[state.mode];
	const [did, setDid] = useState(false), [seen, setSeen] = useState<ReadonlySet<PlaceId>>(() => new Set());

	/** The scene the round is done on is on its way (helpStore.ts). */
	const [isComing, setComing] = useState(false);
	const begin = () => { setComing(true); void openTour({ dispatch, getState }).finally(() => setComing(false)); };
	/** A press outside, for what is open to be put away; and its end, or the autosave would take it for a gesture that goes on. */
	const go = (to: number) => { for (const kind of ['pointerdown', 'pointerup']) document.body.dispatchEvent(new PointerEvent(kind, { bubbles: true })); setHelp(to >= STEPS.length ? { is: 'end' } : { is: 'tour', step: Math.max(0, to) }); };

	// Each step: with its tool in the hand, and looking for its gesture.
	const was = useRef(getState()), [tabOpen, setTabOpen] = useState(false);
	useEffect(() => {
		setDid(false);
		if (!step) return;
		const mode = STEPS.findIndex(s => s.id === step) < CINEMA ? 'drawing' : 'cinematic';
		if (getState().mode !== mode) dispatch({ type: 'SET_MODE', payload: mode });
		was.current = getState();
		// The pieces of the other mode take a moment to be there.
		const timer = window.setTimeout(() => { STEP[step].enter?.(dispatch, getState()); was.current = getState(); }, 60);
		return () => { clearTimeout(timer); STEP[step].leave?.(dispatch, getState()); };
	}, [step, dispatch, getState]);
	useEffect(() => {
		const tab = document.querySelector('.nu-tab'), hear = () => setTabOpen(!!tab?.hasAttribute('data-open'));
		hear();
		if (!tab) return;
		const watch = new MutationObserver(hear);
		watch.observe(tab, { attributes: true, attributeFilter: ['data-open'] });
		return () => { watch.disconnect(); setTabOpen(false); };
	}, [step, dispatch, getState]);
	useEffect(() => {
		// The example scene came in late: it is not something that was done.
		if (was.current.projectMeta.projectId !== getState().projectMeta.projectId) was.current = getState();
		const apart: Apart = { tab: tabOpen, paused: isPaused };
		if (step && !did && STEP[step].done(was.current, getState(), apart)) setDid(true);
	}, [step, did, state, camera, tabOpen, isPaused, getState]);
	const isDrawing = state.isDrawing;
	useEffect(() => {
		if (!did || !step || isDrawing) return;
		// Never under a hand that is still at it.
		const next = () => { if (isPressing()) { timer = window.setTimeout(next, SEEN_MS); return; } go(STEPS.findIndex(s => s.id === step) + 1); };
		let timer = window.setTimeout(next, step === 'modes' ? CINEMA_MS : SEEN_MS);
		return () => clearTimeout(timer);
	}, [did, step, isDrawing]);
	/** In CINEMA, first the drawing on its own. */
	const isWatching = step === 'modes' && did;

	// With the first stroke the offer has been answered. Before it is seen again, now that the hand is off (and not at once: React is still at it).
	// The scene that the round brings to an empty sheet is not a stroke.
	const [blank] = useState(state.shapes);
	const isLetter = help.is === 'letter', isAnswered = (help.is === 'offer' || isLetter) && !isComing && state.shapes !== blank;
	useLayoutEffect(() => { if (isAnswered) queueMicrotask(() => leaveHelp()); }, [isAnswered]);
	// Seen: there for a while, with somebody in front of it. A button, the cross and Escape say it at once (`dismiss`).
	useEffect(() => {
		if (!isLetter) return;
		const timer = window.setTimeout(() => { if (document.visibilityState === 'visible') letterSeen(); }, SEEN_MS);
		return () => clearTimeout(timer);
	}, [isLetter]);

	const panel = isIn ? room : null;
	// A panel is open while the card is in it, and is left as it was found.
	useEffect(() => {
		if (!panel) return;
		const is = getState(), { open, shut, borrows } = ROOMS[panel];
		open(dispatch, is);
		return () => { shut(); if (borrows) dispatch({ type: 'HELP_RESTORE', payload: { before: is } }); };
	}, [panel, dispatch, getState]);

	useEffect(() => { if (panel && item) ROOMS[panel].needs?.(item, dispatch); }, [panel, item, dispatch]);

	useLayoutEffect(() => {
		if (panel !== 'ink' || !item) return;
		showInk(is => inkFor(item, is));
		return () => showInk(null);
	}, [panel, item]);

	useEffect(() => { if (inCinema) loadEffects(); }, [inCinema]);
	// What of the interface is there meanwhile (help.css).
	useLayoutEffect(() => {
		const root = document.documentElement;
		if (isWatching) return;
		root.dataset.help = help.is;
		if (id) root.dataset.helpAt = id; else delete root.dataset.helpAt;
		if (piece) root.dataset.helpPiece = piece; else delete root.dataset.helpPiece;
		if (panel) root.dataset.helpIn = panel; else delete root.dataset.helpIn;
		return () => { delete root.dataset.help; delete root.dataset.helpAt; delete root.dataset.helpIn; delete root.dataset.helpPiece; };
	}, [help.is, id, piece, panel, isWatching]);

	// The card and its thread, by hand: they go together, and the dot follows its piece if it opens.
	const [move] = useState(() => {
		const s = { x: spring(0, 130, () => paint()), y: spring(0, 130, () => paint()), dx: spring(0, 190, () => paint()), dy: spring(0, 190, () => paint()),
			// The ring: its centre and its size.
			rx: spring(0, 190, () => paint()), ry: spring(0, 190, () => paint()), rw: spring(0, 190, () => paint()), rh: spring(0, 190, () => paint()) };
		const paint = () => {
			const el = card.current;
			if (!el) return;
			el.style.transform = `translate(${s.x.x.toFixed(1)}px,${s.y.x.toFixed(1)}px)`;
			// To the nearest point of the card, off its corners.
			const h = el.offsetHeight, x = s.dx.x, y = s.dy.x, ex = clamp(x, s.x.x + 26, s.x.x + CARD - 26), ey = clamp(y, s.y.x + 26, s.y.x + h - 26);
			const side = x < s.x.x || x > s.x.x + CARD, X = side ? clamp(x, s.x.x, s.x.x + CARD) : ex, Y = side ? ey : clamp(y, s.y.x, s.y.x + h);
			marks.current?.querySelectorAll('.nu-help-thread line').forEach(l => { l.setAttribute('x1', x.toFixed(1)); l.setAttribute('y1', y.toFixed(1)); l.setAttribute('x2', X.toFixed(1)); l.setAttribute('y2', Y.toFixed(1)); });
			const w = Math.max(0, s.rw.x), t = Math.max(0, s.rh.x);
			marks.current?.querySelectorAll('.nu-help-ring rect').forEach(el => { const put = { x: s.rx.x - w / 2, y: s.ry.x - t / 2, width: w, height: t, rx: Math.abs(w - t) < 6 ? w / 2 : Math.min(20, w / 2, t / 2) }; for (const [name, v] of Object.entries(put)) el.setAttribute(name, v.toFixed(1)); });
			marks.current?.querySelector('.nu-help-dot')?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
		};
		return { s, paint, isPlaced: false, hasRing: false };
	});
	useLayoutEffect(() => {
		const el = card.current;
		if (!el) return;
		const { s, paint } = move;
		/** Where everything goes, as things are now. */
		const targets = () => {
			const h = el.offsetHeight, middle = { x: Math.round((innerWidth - el.offsetWidth) / 2), y: Math.round(help.is === 'end' && getState().mode === 'cinematic' ? 84 : Math.max(EDGE, (innerHeight - h) / 2 - 20)) };
			const to = (room && item && cardIn(room, item, h)) ?? (id ? cardAt(step ? 'tour' : 'map', id, h) : middle), ring = room && item && boxIn(room, item);
			let dot: Spot = (step ? stepOf(step) : at ? placeOf(at) : null)?.dot ?? { x: to.x + CARD / 2, y: to.y + h / 2 };
			// In a panel, on the edge of the ring, on the side of the card.
			if (ring) {
				const cx = clamp((ring.left + ring.right) / 2, to.x, to.x + CARD), cy = clamp((ring.top + ring.bottom) / 2, to.y, to.y + h);
				const air = area(ring) ? AIR : 0, x = clamp(cx, ring.left - air, ring.right + air), y = clamp(cy, ring.top - air, ring.bottom + air), w = ring.right - ring.left, mx = (ring.left + ring.right) / 2, my = (ring.top + ring.bottom) / 2, far = Math.hypot(x - mx, y - my);
				// A round one is met on its edge, and not at the corner of its box.
				const k = air && Math.abs(w - (ring.bottom - ring.top)) < 6 && far ? (w / 2 + air) / far : 1;
				dot = { x: mx + (x - mx) * k, y: my + (y - my) * k };
			}
			return { to, dot, ring };
		};
		const put = (jump: boolean) => {
			const { to, dot, ring } = targets(), go = jump ? (q: typeof s.x, v: number) => putAt(q, v) : (q: typeof s.x, v: number) => { if (Math.abs(q.to - v) > .5) pull(q, v); };
			// It is born from the dot.
			if (ring && !move.hasRing) { putAt(s.rx, s.dx.x); putAt(s.ry, s.dy.x); putAt(s.rw, 0); putAt(s.rh, 0); }
			move.hasRing = !!ring;
			marks.current?.querySelector('.nu-help-ring')?.toggleAttribute('data-on', !!ring && area(ring) > 0);
			go(s.x, to.x); go(s.y, to.y); go(s.dx, dot.x); go(s.dy, dot.y);
			if (ring) { go(s.rx, (ring.left + ring.right) / 2); go(s.ry, (ring.top + ring.bottom) / 2); go(s.rw, ring.right - ring.left + AIR * 2); go(s.rh, ring.bottom - ring.top + AIR * 2); }
			if (jump) paint();
		};
		put(!move.isPlaced);
		move.isPlaced = true;
		// The piece of a step moves under the hand, and a panel takes a moment to open: they are followed.
		const follow = window.setInterval(() => { if (step || room) put(false); }, 60);
		const resize = () => put(true);
		window.addEventListener('resize', resize);
		return () => { clearInterval(follow); window.removeEventListener('resize', resize); };
	}, [move, help.is, step, at, id, room, item, isWatching, getState]);
	useLayoutEffect(() => { if (at) setSeen(all => new Set(all).add(at)); }, [at]);

	/** In a panel, by so many; before the first one, out of it, and after the last one too. */
	const walk = (by: number) => { if (help.is !== 'map' || inside === undefined) return; const to = inside + by; setHelp({ is: 'map', at: help.at, inside: to < 0 || to >= items.length ? undefined : to }); };
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			if (isUnderAWindow(card.current)) return;
			const inTour = help.is === 'tour', isOnCard = !!card.current?.contains(e.target as Node);
			if (e.key === 'Escape') {
				// The stroke and the text that are being made have it first.
				if (help.is !== 'map' && (getState().isDrawing || getState().textSession.isActive)) return;
				e.stopImmediatePropagation();
				if (help.is === 'map' && help.inside !== undefined) setHelp({ is: 'map', at: help.at }); else dismiss(help);
				return;
			}
			// A dial or a field in the hand of the keyboard keeps its arrows.
			if (inTour && (e.target as Element).closest?.('input, textarea, [role=slider]')) return;
			const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
			if (by && inTour) { e.preventDefault(); e.stopPropagation(); if (by > 0 || help.step !== CINEMA) latest.current.go(help.step + by); }
			if (by && help.is === 'map' && help.inside !== undefined) { e.preventDefault(); e.stopImmediatePropagation(); latest.current.walk(by); }
			else if (by && help.is === 'map') { e.preventDefault(); e.stopImmediatePropagation(); const all = PLACES[getState().mode].filter(place => placeOf(place)), i = help.at ? all.indexOf(help.at) : by > 0 ? -1 : 0; setHelp({ is: 'map', at: all[(i + by + all.length) % all.length] }); }
			else if (help.is === 'map' && !(isOnCard && ['Tab', 'Enter', ' '].includes(e.key))) {
				// Nothing is turned on in the map, by keyboard either; nor does the browser offer to save or open its own.
				if ((e.ctrlKey || e.metaKey) && /^[soe]$/i.test(e.key)) e.preventDefault();
				e.stopImmediatePropagation();
			}
		};
		window.addEventListener('keydown', key, { capture: true });
		return () => window.removeEventListener('keydown', key, { capture: true });
	}, [help, getState]);
	useEffect(() => { card.current?.focus({ preventScroll: true }); }, [help.is]);

	/** In the map: the piece under the press, or the dot nearest to it. Anywhere else, back to drawing. */
	const press = (e: PointerEvent) => {
		const x = e.clientX, y = e.clientY;
		if (panel) {
			// In a panel: another of its things, or out of it.
			const hit = items.flatMap((it, i) => { const b = boxIn(panel, it); return b && has(b, x, y, 4) ? [{ i, size: area(b) }] : []; }).sort((a, b) => a.size - b.size)[0], paper = document.querySelector(ROOMS[panel].panel)?.getBoundingClientRect();
			if (hit) setHelp({ is: 'map', at, inside: hit.i }); else if (!paper || !has(paper, x, y, 12)) setHelp({ is: 'map', at });
			return;
		}
		const spots = places.flatMap(place => { const p = placeOf(place); return p ? [{ place, ...p }] : []; });
		const near = spots.map(p => ({ place: p.place, d: Math.hypot(p.dot.x - x, p.dot.y - y) })).sort((a, b) => a.d - b.d)[0];
		// The smallest box first: the core is inside the palette, and the larger view, on the strip.
		const over = spots.filter(p => has(p.box, x, y, 4)).sort((a, b) => area(a.box) - area(b.box))[0];
		const to = near && near.d < REACH ? near.place : over?.place;
		if (to) setHelp({ is: 'map', at: to }); else leaveHelp();
	};

	const latest = useRef({ go, walk, press });
	latest.current = { go, walk, press };
	// Heard before anybody else: a press on the help is not one outside the panel that is open, which would close it.
	const inMap = help.is === 'map';
	useEffect(() => {
		if (!inMap) return;
		const hear = (e: PointerEvent) => {
			const isShield = (e.target as Element).matches?.('.nu-help-shield');
			if (!isShield && !card.current?.contains(e.target as Node)) return;
			e.stopImmediatePropagation();
			if (isShield) { e.preventDefault(); latest.current.press(e); }
		};
		window.addEventListener('pointerdown', hear, { capture: true });
		return () => window.removeEventListener('pointerdown', hear, { capture: true });
	}, [inMap]);

	useEffect(() => watchKeyPresses(card, inMap), [inMap]);

	const act = (name: string, does: () => void, first?: boolean) => <button type="button" className={first ? 'nu-act nu-first' : 'nu-act'} disabled={isComing} aria-busy={isComing || undefined} onClick={does}>{name}</button>;
	const said = (of: 'name' | 'says') => step ? t(`help.step.${step}.${of}`) : item ? t(`help.inner.${item}.${of}`) : at ? t(`help.place.${at}.${of}`) : help.is === 'offer' ? t(`help.offer.${of}`) : isLetter ? t('help.letter.name') : help.is === 'end' ? t(`help.end.${of}`) : t(`help.map.${of}`);
	let foot: ReactNode = null;
	// The door to CINEMA is only crossed one way: DRAWING again is its own button.
	const back = help.is === 'tour' && help.step > 0 && help.step !== CINEMA && <button type="button" className="nu-key" aria-label={t('help.back')} onClick={() => go(help.step - 1)}><Icon name="back" size={18} /></button>;
	// The door: it can be left here, with a round already whole.
	if (step === 'modes') foot = <>{back}<span />{act(t('help.door.stop'), () => setHelp({ is: 'end' }))}{act(t('help.door.go'), () => dispatch({ type: 'SET_MODE', payload: 'cinematic' }), true)}</>;
	else if (help.is === 'tour') foot = (
		<>
			{did ? <span aria-live="polite" className="nu-help-did"><Icon name="done" />{t('help.done')}</span> : <Way step={help.step} says={t('help.of', { n: help.step + 1, all: STEPS.length })} />}
			{back}
			{act(help.step + 1 < STEPS.length ? t('help.next') : t('help.last'), () => go(help.step + 1), true)}
		</>
	);
	else if (help.is === 'offer') foot = <>{act(t('help.offer.map'), () => void openMap({ dispatch, getState }))}{act(t('help.offer.yes'), begin, true)}</>;
	else if (isLetter) foot = <>{act(t('help.letter.draw'), () => dismiss(help))}{act(t('help.letter.show'), () => { letterSeen(); begin(); }, true)}</>;
	else if (help.is === 'end') foot = inCinema ? <>{act(t('help.end.stay'), () => leaveHelp())}{act(t('help.end.draw'), () => leaveHelp('drawing'), true)}</> : act(t('help.end.ok'), () => leaveHelp(), true);
	else if (panel) foot = (
		<>
			<span aria-live="polite">{t('help.of', { n: inside! + 1, all: items.length })}</span>
			<button type="button" className="nu-key" aria-label={inside ? t('help.back') : t('help.out')} onClick={() => walk(-1)}><Icon name="back" size={18} /></button>
			{act(inside! + 1 < items.length ? t('help.next') : t('help.done'), () => walk(1), true)}
		</>
	);
	else if (door) foot = act(`${t('help.enter')} (${items.length})`, () => setHelp({ is: 'map', at, inside: door.from }), true);
	// With Animation on, only the map: the round is told in layers with depth.
	else if (!at && !state.isAnimationMode) foot = <>{isLetterTime() && <button type="button" className="nu-help-letter" disabled={isComing} onClick={readLetter}>{t('help.letter.again')}</button>}{act(inCinema ? t('help.map.cinema') : t('help.map.tour'), begin)}</>;

	const tie: React.CSSProperties = { animation: 'none', transition: 'opacity .2s', opacity: item && BARE.includes(item) ? 0 : 1 };
	const scene: SceneId | null = step === 'mirror' ? 'options' : item ?? (id as PlaceId | null), tool = at && ['blob', 'brush', 'eraser', 'move', 'text'].includes(at) ? at : state.tool;
	const spots = help.is === 'map' && !panel ? places.flatMap(place => { const p = placeOf(place); return p ? [{ place, ...p.dot }] : []; }) : [];
	return (
		<>
			{inCinema && <InkDefs />}
			<div className="nu-help-veil" data-on={!isWatching && help.is !== 'end' || undefined} style={{ '--veil': step ? VEIL[step] : help.is === 'offer' || isLetter ? .4 : undefined } as React.CSSProperties} />
			{help.is === 'map' && <div className="nu-help-shield" />}
			{!isWatching && (
				<svg ref={marks} className="nu-help-marks" aria-hidden="true">
					{spots.filter(p => p.place !== at).map((p, i) => <g key={p.place} style={{ animationDelay: `${i * 22}ms` }}><circle className="nu-knob" cx={p.x} cy={p.y} r={seen.has(p.place) ? 3.5 : DOT} /></g>)}
					{id && <g className="nu-help-ring" style={{ animation: 'none' }}><rect /><rect /></g>}
					{id && <g className="nu-help-thread" style={tie}><line /><line /></g>}
					{id && <g className="nu-help-dot" style={tie}>{step && !did && <circle className="nu-help-call" r={19} />}<circle className="nu-knob" r={DOT + 1} /></g>}
				</svg>
			)}
			{!isWatching && (
				<div ref={card} className="nu-help-card" data-greets={help.is === 'offer' || help.is === 'end' || undefined} data-letter={isLetter || undefined} data-box role="dialog" aria-labelledby="nu-help-name" aria-describedby="nu-help-says" tabIndex={-1}>
					{scene && <Framed w={W} h={H} radius={10} line><div key={scene} className="nu-help-in"><Scene of={scene} dark={dark} palette={state.palette} paletteId={state.activePaletteId} color={ink.color} tool={tool} inCinema={inCinema} words={{ draw: t('topbar.mode.draw'), cinema: t('topbar.mode.view'), text: t('help.scene.text'), take: t('topbar.export.takeTo'), free: t('viewport.format.free') }} /></div></Framed>}
					{(help.is === 'end' || help.is === 'offer') && <div className="nu-help-end"><LogoOwl tall={114} /></div>}
					<div key={item ?? id ?? help.is} className="nu-help-in">
						<header><h2 id="nu-help-name">{said('name')}</h2>{help.is !== 'end' && <button type="button" className="nu-key" aria-label={help.is === 'offer' ? t('help.offer.no') : isLetter ? t('common.close') : t('help.close')} onClick={() => dismiss(help)}><Icon name="close" size={18} /></button>}</header>
						{isLetter ? <Letter t={t} /> : <p id="nu-help-says">{said('says')}</p>}
					</div>
					{foot && <footer>{foot}</footer>}
				</div>
			)}
		</>
	);
}
