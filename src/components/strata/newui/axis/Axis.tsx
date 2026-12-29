// The handles of the axis of the symmetry: one at rest, at its end, and when it is pressed the ones that move it and turn it, and
// «Al centro». The line itself is the canvas's (canvas/drawSymmetryAxis.ts); the one here is laid over it while it is being placed.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from '../../../../i18n';
import { CENTRED_AXIS } from '../../../../utils/symmetryAxis';
import { useStrata, useStrataLive } from '../../StrataContext';
import { Icon, type GlyphName } from '../glyphs';
import { listen, type Control, type Drag } from '../press';
import { hideTip, nameOnHover, tipAbove, tipBeside } from '../tip';
import { besideAt, gripAt, handlesAt, moveTo, roomOf, turnTo, type Spot, type View } from './place';

/** What the right edge takes: the strip of layers, or the frames of the animation. */
const SIDE = { layers: 146, frames: 312 };
/** A finger wider than this is a palm, and what it had moved goes back. */
const FINGERTIP = 60;
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const DEGREE = Math.PI / 180;

export function Axis() {
	const { state } = useStrata();
	return state.isSymmetryEnabled && !state.textSession.isActive ? <Handles /> : null;
}

function Handles() {
	const { state, dispatch } = useStrataLive();
	const { t } = useTranslation();
	const root = useRef<HTMLDivElement>(null), centreRef = useRef<HTMLButtonElement>(null);
	const [isOpen, setOpen] = useState(false), [pivot, setPivot] = useState<Spot | null>(null), [held, setHeld] = useState<'' | 'free' | 'caught'>('');
	const [frame, setFrame] = useState({ x: 0, y: 0, w: 0, h: 0, top: 60 }), [label, setLabel] = useState({ w: 90, h: 34 });
	const { symmetryAxis: axis, drawingZoom, drawingPan, viewportSize, isDrawing, isAnimationMode } = state;

	useLayoutEffect(() => {
		const paper = document.querySelector('[data-drawing-canvas]')?.getBoundingClientRect(), layers = document.querySelector('.nu-layers')?.getBoundingClientRect();
		if (paper) setFrame({ x: paper.left, y: paper.top, w: paper.width, h: paper.height, top: layers?.top ?? 60 });
	}, [viewportSize, isAnimationMode]);
	useLayoutEffect(() => { const b = centreRef.current; if (b) setLabel({ w: b.offsetWidth, h: b.offsetHeight }); }, [isOpen, t]);

	const zoom = drawingZoom || 1, view: View = { x: frame.x + frame.w / 2 + drawingPan.x, y: frame.y + frame.h / 2 + drawingPan.y, zoom };
	const room = roomOf(window.innerWidth, window.innerHeight, frame.top, isAnimationMode ? SIDE.frames : SIDE.layers);
	const grip = gripAt(view, axis, room), { middle, turns, inner } = handlesAt(view, axis, room, pivot), beside = besideAt(middle, axis.angle, room, label.w, label.h);

	const close = () => { setOpen(false); setPivot(null); setHeld(''); };
	useEffect(() => { if (isDrawing) close(); }, [isDrawing]);
	useEffect(() => {
		if (!isOpen) return;
		hideTip();
		// It only hears: a stroke that starts here is not made to wait (layers/useLayerTab.ts).
		const press = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) window.setTimeout(close, 0); };
		const key = (e: globalThis.KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			e.stopPropagation();
			if (root.current?.contains(document.activeElement)) root.current!.querySelector<HTMLElement>('[data-axis=grip]')!.focus();
			close();
		};
		window.addEventListener('pointerdown', press, { capture: true, passive: true });
		window.addEventListener('keydown', key, { capture: true });
		return () => { window.removeEventListener('pointerdown', press, { capture: true }); window.removeEventListener('keydown', key, { capture: true }); };
	}, [isOpen]);

	const put = ({ axis, pivot, caught }: ReturnType<typeof moveTo>, isHeld = true) => {
		dispatch({ type: 'SET_SYMMETRY_AXIS', payload: axis });
		setPivot(pivot);
		setHeld(isHeld ? caught ? 'caught' : 'free' : '');
	};
	/** `to`: what the hand has moved since it became a drag, and where it is. */
	const dragOf = (to: (dx: number, dy: number, at: Spot, from: Spot) => ReturnType<typeof moveTo>): Drag => {
		let from: Spot | null = null;
		return {
			begin: () => setHeld('free'),
			move: (_dx, _dy, x, y) => { from ??= { x, y }; put(to(x - from.x, y - from.y, { x, y }, from)); },
			end: () => setHeld(''),
			cancel: () => { dispatch({ type: 'SET_SYMMETRY_AXIS', payload: axis }); setPivot(pivot); setHeld(''); },
			widest: FINGERTIP,
		};
	};
	const around = (p: Spot) => Math.atan2(p.y - middle.y, p.x - middle.x);
	const find = (target: Element): Control | null => {
		switch (target.closest<HTMLElement>('[data-axis]')?.dataset.axis) {
			case 'grip': return { tap: () => { if (isOpen) close(); else setOpen(true); } };
			case 'move': return { drag: dragOf((dx, dy) => moveTo(view, axis.angle, { x: middle.x + dx, y: middle.y + dy }, inner)) };
			case 'turn': return { drag: dragOf((_dx, _dy, at, from) => turnTo(view, axis.angle + around(at) - around(from), middle)) };
			case 'centre': return { tap: () => { dispatch({ type: 'SET_SYMMETRY_AXIS', payload: CENTRED_AXIS }); setPivot(null); } };
		}
		return null;
	};
	const latest = useRef(find);
	latest.current = find;
	useEffect(() => {
		const el = root.current!, off = [listen(el, target => latest.current(target)), nameOnHover(el, target => {
			const button = target.closest('[data-axis]:not([data-axis=centre])');
			if (!button || button.matches('[aria-expanded=true]')) return;
			const box = button.getBoundingClientRect(), tip = { text: button.getAttribute('aria-label')! };
			if (button.matches('[data-axis=grip]') && box.top < innerHeight / 2) tipBeside('below', box, tip); else tipAbove(box, tip, 0);
		})];
		return () => off.forEach(stop => stop());
	}, []);

	/** With the keyboard, a step at a time and without catching on anything: ten times as far with Shift. */
	const step = (e: KeyboardEvent, isTurn: boolean) => {
		const [x, y] = KEYS[e.key] ?? [];
		if (x === undefined || y === undefined) return;
		e.preventDefault();
		e.stopPropagation();
		const by = e.shiftKey ? 10 : 1, { angle, offset } = axis, move = (x * Math.cos(angle) + y * Math.sin(angle)) * by / zoom;
		if (!isTurn) { dispatch({ type: 'SET_SYMMETRY_AXIS', payload: { angle, offset: offset + move } }); setPivot(null); return; }
		const degrees = Math.round(angle / DEGREE) + (x + y) * by;
		put(turnTo(view, degrees * DEGREE, middle, false), false);
	};

	const at = ({ x, y }: Spot, turned = 0) => ({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${turned ? ` rotate(${turned.toFixed(4)}rad)` : ''}` });
	const button = (id: string, icon: GlyphName, name: string, p: Spot, turned: number, onKeyDown?: (e: KeyboardEvent) => void, key = id) => (
		<button key={key} type="button" data-axis={id} aria-label={name} aria-expanded={id === 'grip' ? isOpen : undefined} style={at(p, turned)} onKeyDown={onKeyDown}>
			<i /><Icon name={icon} size={id === 'grip' ? 16 : 22} />
		</button>
	);
	const far = window.innerWidth + window.innerHeight, sx = -Math.sin(axis.angle) * far, sy = Math.cos(axis.angle) * far, on = isOpen && { x: view.x + axis.offset * zoom * Math.cos(axis.angle), y: view.y + axis.offset * zoom * Math.sin(axis.angle) };
	return (
		<div ref={root} className="nu-axis" data-held={held || undefined}>
			{on && <svg aria-hidden="true"><line x1={on.x - sx} y1={on.y - sy} x2={on.x + sx} y2={on.y + sy} /></svg>}
			{button('grip', 'symmetry', t('bottombar.draw.axis.grip'), grip, 0)}
			{isOpen && turns.map((p, i) => button('turn', 'turn', t('bottombar.draw.axis.turn'), p, axis.angle + i * Math.PI, e => step(e, true), `turn${i}`))}
			{isOpen && button('move', 'slide', t('bottombar.draw.axis.move'), middle, axis.angle, e => step(e, false))}
			{isOpen && <button ref={centreRef} type="button" className="nu-word" data-axis="centre" disabled={!axis.angle && !axis.offset} style={at({ x: beside.x - label.w / 2, y: beside.y - label.h / 2 })}>{t('bottombar.draw.axis.centre')}</button>}
		</div>
	);
}
