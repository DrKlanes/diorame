// Holding G and pulling sideways over the canvas changes the thickness, with the mouse or the Pencil: as its button does (sizeDrag.ts),
// with the dot where it was pressed. Outside React and outside the canvas' own handlers, as the eyedropper: it watches from the window, and
// keeps that contact away from the drawing until it lifts, whether or not G is still down.
import type { Dispatch } from 'react';
import type { Action } from '../../../types/strataActions';
import type { AppState } from '../../../types/strataTypes';
import { isDrawingHeld } from '../../../utils/heldDrawing';
import { shouldIgnoreGlobalKey } from '../../../utils/keyboardShortcuts';
import { hasSize, sizeDrag, type SizeDrag } from './sizeDrag';

const KEY = 'g';
const paper = () => document.querySelector<HTMLCanvasElement>('[data-drawing-canvas]');
const keep = (e: Event) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
const canPull = (s: AppState) => s.mode === 'drawing' && hasSize(s) && !s.isDrawing && !s.textSession.isActive && !(s.isAnimationMode && s.isAnimationPlaying) && !isDrawingHeld();

export function watchSizeKey(env: { getState: () => AppState; dispatch: Dispatch<Action> }): () => void {
	const { getState } = env;
	let isDown = false, pull: { id: number; x: number; nowX: number; frame: number; drag: SizeDrag } | null = null;
	/** What is down and is not for the drawing, until it lifts. */
	const held = new Set<number>();

	const hold = (id: number) => {
		held.add(id);
		for (const type of ['touchstart', 'touchmove']) paper()?.addEventListener(type, keep, { capture: true, passive: false });
	};
	const letGo = (id?: number) => {
		if (id === undefined) held.clear(); else held.delete(id);
		if (!held.size) for (const type of ['touchstart', 'touchmove']) paper()?.removeEventListener(type, keep, { capture: true });
	};
	const arm = (on: boolean) => {
		if (on === isDown) return;
		isDown = on;
		const canvas = paper();
		if (canvas) canvas.style.cursor = on ? 'ew-resize' : '';
	};
	const slide = () => {
		if (!pull) return;
		pull.frame = 0;
		pull.drag.move(pull.nowX - pull.x);
	};
	const end = (how: 'end' | 'cancel') => {
		if (!pull) return;
		const { frame, drag } = pull;
		if (frame) { cancelAnimationFrame(frame); if (how === 'end') slide(); }
		pull = null;
		drag[how]();
	};

	const down = (e: PointerEvent) => {
		if (pull) {
			// The one there is never said that it had lifted; any other, a palm, is not for the drawing.
			if (e.pointerId === pull.id) end('end'); else { hold(e.pointerId); keep(e); return; }
		}
		if (!isDown || e.button > 0 || !e.isPrimary || e.pointerType === 'touch' || e.ctrlKey || e.metaKey || e.altKey || e.target !== paper() || !canPull(getState())) return;
		hold(e.pointerId);
		keep(e);
		try { paper()!.setPointerCapture(e.pointerId); } catch { /* It has just lifted. */ }
		pull = { id: e.pointerId, x: e.clientX, nowX: e.clientX, frame: 0, drag: sizeDrag(env) };
		pull.drag.begin({ x: e.clientX, y: e.clientY });
	};
	const move = (e: PointerEvent) => {
		if (!held.has(e.pointerId)) return;
		keep(e);
		if (pull?.id !== e.pointerId || e.clientX === pull.nowX) return;
		pull.nowX = e.clientX;
		pull.frame ||= requestAnimationFrame(slide);
	};
	const up = (e: PointerEvent) => {
		if (!held.has(e.pointerId)) return;
		keep(e);
		letGo(e.pointerId);
		if (pull?.id === e.pointerId) end('end');
	};
	const key = (e: KeyboardEvent) => {
		const isKey = e.key.toLowerCase() === KEY;
		// On a Mac, a key let go with Cmd down does not say so.
		if (e.type === 'keyup') { if (isKey || e.key === 'Meta') arm(false); return; }
		// Meanwhile no shortcut acts: another tool, or an undo, in the middle of it.
		if (pull) { if (e.key === 'Escape') end('cancel'); keep(e); return; }
		if (!isKey || e.ctrlKey || e.metaKey || e.altKey || isDown) return;
		const s = getState();
		if (canPull(s) && !shouldIgnoreGlobalKey(e, { textSessionActive: s.textSession.isActive, animationBlocking: false })) arm(true);
	};
	const leave = (e: Event) => { if (e.type === 'blur' && e.target !== window) return; end('end'); letGo(); arm(false); };

	const heard: [EventTarget, string, (e: never) => void][] = [
		[window, 'pointerdown', down], [window, 'pointermove', move], [window, 'pointerup', up], [window, 'pointercancel', up],
		[window, 'keydown', key], [window, 'keyup', key], [window, 'blur', leave], [document, 'visibilitychange', leave],
	];
	for (const [on, type, hear] of heard) on.addEventListener(type, hear as (e: Event) => void, true);
	return () => {
		for (const [on, type, hear] of heard) on.removeEventListener(type, hear as (e: Event) => void, true);
		end('end'); letGo(); arm(false);
	};
}
