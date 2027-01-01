// The eyedropper has no tool and no button: with Alt, a click takes the ink one points at; with the Pencil or a finger, holding it still
// where a stroke would begin. Outside React and outside the canvas' own handlers: it only watches from the window, and when it is its turn
// it cancels the stroke that had started, as the system itself would, and keeps that contact away from the drawing until it lifts.
import type { Dispatch } from 'react';
import type { Action } from '../../../../types/strataActions';
import type { AppState } from '../../../../types/strataTypes';
import { shouldIgnoreGlobalKey } from '../../../../utils/keyboardShortcuts';
import { hasPenLeft, type PenTouch } from '../../canvas/penStroke';
import { isPalm } from '../press';
import { paperRect, REACH, type Hand } from '../recolor/carry';
import { inkUnder, swatchOf, type Swatch } from './inkUnder';

/** Knobs, to be calibrated on the iPad. */
export const HOLD = {
	ms: 450,
	/** How far (px) it may be from where it landed and still be holding. Once farther, it is a stroke for good. */
	near: { pen: 3, touch: 8 },
	/** And it has to be still, not just near: a stroke that starts very slowly goes on. No more than this (px) in the last ms. Looked at for
	 * long enough: a hand that trembles gets nowhere, a stroke does, and over a shorter time the two measure the same. */
	rest: 1.2, restMs: 300,
	/** With the page busy, the time may be up before the moves that are waiting have been heard, and a stroke looks still. Late by more than
	 *  this (ms), or the first time by more than a frame, it does not decide: it gives them `again` and looks once more. */
	late: 60, frame: 16, again: 50,
	/** With the Pencil seen this lately (ms), a finger takes no colours: it may be the palm. */
	penMs: 300_000,
};

export type Ring = {
	show: (x: number, y: number, by: Hand, now: string) => void;
	move: (x: number, y: number) => void;
	/** null: there, letting go loads nothing. */
	ink: (color: string | null) => void;
	hide: () => void;
};
type Env = { getState: () => AppState; dispatch: Dispatch<Action>; ring: Ring; cursor: string; /** The ink was in neither palette: the one most like it is loaded. */ onClosest: () => void };
type Contact = { id: number; by: Hand; x: number; y: number };

const paper = () => document.querySelector<HTMLCanvasElement>('[data-drawing-canvas]');
/** The tools with a colour. The eraser always lands on ink: stopping to aim would change the colour instead of erasing. */
const hasInk = (tool: AppState['tool']) => tool === 'brush' || tool === 'blob';
const canPick = (s: AppState) => s.mode === 'drawing' && !s.isDrawing && !s.textSession.isActive && !(s.isAnimationMode && s.isAnimationPlaying);

export function watchEyedropper({ getState, dispatch, ring, cursor, onClosest }: Env): () => void {
	let waiting: (Contact & { fromX: number; fromY: number; timer: number; due: number; isAgain: boolean; trail: { t: number; x: number; y: number }[] }) | null = null;
	let picking: (Contact & { ink: string | null; frame: number }) | null = null;
	/** What is down and is not for the drawing, until it lifts. */
	const held = new Map<number, string>();
	/** What the touches say of the Pencil, and the finger that came while it was thought to be here. */
	const penTouch: PenTouch = { isListed: false, waiting: null };
	let turnedAway: PointerEvent | null = null;
	let isArmed = false, penAt = -Infinity, endedAt = -Infinity, isMine = false;

	const inkAt = (x: number, y: number, by: Hand) => {
		const rect = paperRect();
		return rect && document.elementFromPoint(x, y) === paper() ? inkUnder(getState(), rect, x, y, REACH[by]) : null;
	};
	const swatch = (ink: string | null): Swatch | null => (ink ? swatchOf(ink, getState().activePaletteId) : null);
	const load = (ink: string | null) => {
		const to = swatch(ink), s = getState();
		if (!to) return;
		const { paletteId, index } = to;
		if (paletteId !== s.activePaletteId || index !== s.currentColorIndex) dispatch({ type: 'LOAD_COLOR', payload: { paletteId, index } });
		if (!to.isExact) onClosest();
	};

	const forget = () => { if (waiting) clearTimeout(waiting.timer); waiting = null; };
	const look = () => {
		if (!picking) return;
		picking.frame = 0;
		picking.ink = inkAt(picking.x, picking.y, picking.by);
		ring.ink(swatch(picking.ink)?.color ?? null);
	};
	const end = () => {
		if (!picking) return;
		cancelAnimationFrame(picking.frame);
		picking = null;
		endedAt = performance.now();
		ring.hide();
	};

	const rest = () => {
		const w = waiting, canvas = paper();
		if (!w) return;
		const s = getState(), now = performance.now(), was = w.trail.filter(q => q.t <= now - HOLD.restMs).pop();
		const isLate = now - w.due > (w.isAgain ? HOLD.late : HOLD.frame);
		if (isLate || (was && Math.hypot(w.x - was.x, w.y - was.y) > HOLD.rest)) { Object.assign(w, { isAgain: true, due: now + HOLD.again, timer: window.setTimeout(rest, HOLD.again) }); return; }
		forget();
		// On paper, or on the ink that is already in hand, there is nothing to take: whoever stops to think before a stroke keeps it.
		const ink = s.isDrawing && s.mode === 'drawing' ? inkAt(w.x, w.y, w.by) : null, to = swatch(ink);
		if (!canvas || !to || to.color.toLowerCase() === s.palette[s.currentColorIndex].toLowerCase()) return;
		hold({ pointerId: w.id, pointerType: w.by });
		isMine = true;
		canvas.dispatchEvent(new PointerEvent('pointercancel', { pointerId: w.id, pointerType: w.by, bubbles: true }));
		isMine = false;
		// The pieces come back now: this contact is not for them either.
		try { canvas.setPointerCapture(w.id); } catch { /* It has just lifted. */ }
		picking = { id: w.id, by: w.by, x: w.x, y: w.y, ink, frame: 0 };
		ring.show(w.x, w.y, w.by, s.palette[s.currentColorIndex]);
		ring.ink(to.color);
	};

	const keep = (e: Event) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
	// Two fingers are an undo and three a redo (canvas/touchHandlers.ts): not these. On the canvas and only meanwhile: one of these on the
	// window would hold back the scrolling of every panel.
	const hold = (e: { pointerId: number; pointerType: string }) => {
		held.set(e.pointerId, e.pointerType);
		for (const type of ['touchstart', 'touchmove']) paper()?.addEventListener(type, keep, { capture: true, passive: false });
	};
	const letGo = (id?: number) => {
		if (id === undefined) held.clear(); else held.delete(id);
		if (!held.size) for (const type of ['touchstart', 'touchmove']) paper()?.removeEventListener(type, keep, { capture: true });
	};
	const down = (e: PointerEvent) => {
		if (isMine) return;
		const by = e.pointerType as Hand, now = performance.now();
		turnedAway = null;
		if (by === 'pen') { penAt = now; penTouch.isListed = false; }
		// The first one of its kind: whoever was left here lifted without a word.
		if (e.isPrimary) for (const [id, type] of held) if (type === by) { letGo(id); if (picking?.id === id) end(); }
		if (picking) {
			if (picking.by === 'touch' && by === 'pen') { end(); return; }
			hold(e);
			keep(e);
			if (picking.by === 'pen' && by === 'touch') turnedAway = e;
			if (!(picking.by === 'pen' && isPalm(e))) end();
			return;
		}
		if (waiting && !(waiting.by === 'pen' && isPalm(e))) forget();
		if (waiting || e.button > 0 || e.target !== paper()) return;
		const s = getState();
		if (e.altKey && !e.ctrlKey && !e.metaKey && canPick(s)) {
			hold(e);
			keep(e);
			load(inkAt(e.clientX, e.clientY, by));
			return;
		}
		if (by === 'mouse' || !e.isPrimary || e.ctrlKey || e.metaKey || !hasInk(s.tool)) return;
		if (by === 'touch' && (isPalm(e) || now - penAt < HOLD.penMs)) return;
		const at = { x: e.clientX, y: e.clientY };
		waiting = { id: e.pointerId, by, ...at, fromX: at.x, fromY: at.y, trail: [{ t: now, ...at }], due: now + HOLD.ms, isAgain: false, timer: window.setTimeout(rest, HOLD.ms) };
	};
	// Safari does not always say that the Pencil has lifted, and lists in every touch all that is on the screen: if it is not there, what was
	// kept from the drawing because of it is let go, and this touch goes on as if nothing had happened.
	const touched = (e: TouchEvent) => {
		const again = turnedAway;
		turnedAway = null;
		if (!hasPenLeft(penTouch, e.touches) || ![...held.values()].includes('pen')) return;
		end();
		letGo();
		if (!again) return;
		isMine = true;
		paper()?.dispatchEvent(new PointerEvent('pointerdown', again));
		isMine = false;
	};
	const move = (e: PointerEvent) => {
		if (e.pointerType === 'pen') penAt = performance.now();
		if (waiting?.id === e.pointerId) {
			const near = HOLD.near[waiting.by === 'pen' ? 'pen' : 'touch'];
			Object.assign(waiting, { x: e.clientX, y: e.clientY });
			waiting.trail.push({ t: performance.now(), x: e.clientX, y: e.clientY });
			if (Math.hypot(e.clientX - waiting.fromX, e.clientY - waiting.fromY) > near || (waiting.by === 'touch' && isPalm(e))) forget();
			return;
		}
		if (!held.size) { arm(e.altKey && !e.ctrlKey && !e.metaKey && (isArmed || (e.target === paper() && canPick(getState())))); return; }
		if (!held.has(e.pointerId)) return;
		keep(e);
		if (picking?.id !== e.pointerId) return;
		if (picking.by === 'touch' && isPalm(e)) { end(); return; }
		Object.assign(picking, { x: e.clientX, y: e.clientY });
		ring.move(e.clientX, e.clientY);
		picking.frame ||= requestAnimationFrame(look);
	};
	const up = (e: PointerEvent) => {
		if (isMine) return;
		if (waiting?.id === e.pointerId) forget();
		letGo(e.pointerId);
		if (picking?.id !== e.pointerId) return;
		if (picking.frame) { cancelAnimationFrame(picking.frame); look(); }
		const { ink } = picking;
		end();
		if (e.type === 'pointerup') load(ink);
	};
	const arm = (on: boolean) => {
		if (on === isArmed) return;
		isArmed = on;
		const canvas = paper();
		if (canvas) canvas.style.cursor = on ? cursor : '';
	};
	const key = (e: KeyboardEvent) => {
		if (e.type === 'keydown' && e.key === 'Escape' && picking) { keep(e); end(); return; }
		if (e.key !== 'Alt') return;
		const s = getState();
		if (s.mode !== 'drawing' || e.ctrlKey || e.metaKey || shouldIgnoreGlobalKey(e, { textSessionActive: s.textSession.isActive, animationBlocking: false })) { arm(false); return; }
		// On Windows, Alt alone takes the keyboard to the menu of the browser.
		e.preventDefault();
		arm(e.type === 'keydown' && canPick(s));
	};
	const menu = (e: Event) => { if (held.size || performance.now() - endedAt < 400) keep(e); };
	const leave = (e: Event) => { if (e.type === 'blur' && e.target !== window) return; forget(); end(); letGo(); arm(false); };

	const heard: [EventTarget, string, (e: never) => void][] = [
		[window, 'pointerdown', down], [window, 'pointermove', move], [window, 'pointerup', up], [window, 'pointercancel', up], [window, 'touchstart', touched],
		[window, 'keydown', key], [window, 'keyup', key], [window, 'contextmenu', menu], [window, 'blur', leave], [document, 'visibilitychange', leave],
	];
	for (const [on, type, hear] of heard) on.addEventListener(type, hear as (e: Event) => void, true);
	return () => {
		for (const [on, type, hear] of heard) on.removeEventListener(type, hear as (e: Event) => void, true);
		forget(); end(); letGo(); arm(false);
	};
}
