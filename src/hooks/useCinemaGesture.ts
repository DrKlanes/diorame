import { useEffect, type Dispatch, type MutableRefObject, type RefObject } from 'react';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';
import type { DrawnFrameOptics } from '../components/strata/canvas/renderContext';
import { takesDistanceGesture } from '../components/strata/canvas/cinemaDistance';
import { createFramingGesture } from '../components/strata/canvas/cinemaGesture';
import type { Framing, ScreenPoint } from '../components/strata/canvas/cinemaPan';

// How far a point travels before it drags: a finger or a pen trembles on a tap, a mouse hardly does.
const TOUCH_SLOP = 10;
const MOUSE_SLOP = 4;

/**
 * The canvas in a CINEMA preset: one finger, the Pencil or the mouse (left or middle button) drag the framing, and
 * two fingers drag it and move the camera's distance at once (canvas/cinemaGesture.ts).
 *
 * Listeners of its own, beside the canvas's pointer and touch handlers, which keep ignoring a drag and a touch in the
 * presets: DRAW's gestures, Órbita's and the flat view's are not read, wrapped or delayed by this. Only while a
 * preset is on screen. The state is read when the gesture starts, through `stateRef`, so the listeners are not bound
 * again on every step of it.
 *
 * Fingers come as touch events, as the rest of the canvas's two-finger gestures do, and an iPad sends the Pencil the
 * same way; the mouse, and a pen that sends no touches, come as pointer events. A pointer never counts while a touch
 * is down, so the Pencil is not taken twice.
 */
export function useCinemaGesture({ canvasRef, state, stateRef, dispatch, drawnFrameRef, lastClickTimeRef, draggedFramingRef, setCursorOverride }: {
	canvasRef: RefObject<HTMLCanvasElement>;
	state: Pick<AppState, 'mode' | 'cinematicType'>;
	stateRef: MutableRefObject<AppState>;
	dispatch: Dispatch<Action>;
	drawnFrameRef: MutableRefObject<DrawnFrameOptics | null>;
	lastClickTimeRef: MutableRefObject<number>;
	/** The point of interest a drag last wrote: StrataCanvas does not flash the framing marker for it. */
	draggedFramingRef: MutableRefObject<Framing | null>;
	setCursorOverride: (cursor: string | null) => void;
}): void {
	const active = takesDistanceGesture(state);
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || !active) return;

		let rect = canvas.getBoundingClientRect();
		const gesture = createFramingGesture({
			getState: () => stateRef.current,
			getOptics: () => drawnFrameRef.current,
			getSize: () => ({ w: rect.width, h: rect.height }),
			setFraming: framing => {
				draggedFramingRef.current = framing;
				dispatch({ type: 'SET_POINT_OF_INTEREST', payload: framing });
			},
			setDistance: offset => dispatch({ type: 'SET_VIEW_ZOOM_OFFSET', payload: offset }),
			disarmDoubleTap: () => { lastClickTimeRef.current = 0; },
		});
		const at = (p: { clientX: number; clientY: number }): ScreenPoint => ({ x: p.clientX - rect.left, y: p.clientY - rect.top });

		let touching = false;
		let pointerId: number | null = null;
		const dropPointer = () => {
			if (pointerId === null) return;
			try { if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId); } catch { /* the pointer is gone */ }
			pointerId = null;
			setCursorOverride(null);
		};

		const onTouches = (e: TouchEvent) => {
			if (!touching) rect = canvas.getBoundingClientRect();
			touching = e.touches.length > 0;
			dropPointer();
			gesture.set(Array.from(e.touches, at), TOUCH_SLOP);
		};
		const onTouchMove = (e: TouchEvent) => gesture.move(Array.from(e.touches, at));

		const onPointerDown = (e: PointerEvent) => {
			if (e.pointerType === 'touch' || touching || pointerId !== null) return;
			if (e.button !== 0 && e.button !== 1) return;
			rect = canvas.getBoundingClientRect();
			pointerId = e.pointerId;
			try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is gone */ }
			if (e.pointerType === 'mouse') setCursorOverride('cursor-grabbing');
			gesture.set([at(e)], e.pointerType === 'mouse' ? MOUSE_SLOP : TOUCH_SLOP);
		};
		const onPointerMove = (e: PointerEvent) => {
			if (e.pointerId === pointerId) gesture.move([at(e)]);
		};
		const onPointerEnd = (e: PointerEvent) => {
			if (e.pointerId !== pointerId) return;
			dropPointer();
			gesture.set([], 0);
		};

		canvas.addEventListener('touchstart', onTouches, { passive: true });
		canvas.addEventListener('touchmove', onTouchMove, { passive: true });
		canvas.addEventListener('touchend', onTouches, { passive: true });
		canvas.addEventListener('touchcancel', onTouches, { passive: true });
		canvas.addEventListener('pointerdown', onPointerDown);
		canvas.addEventListener('pointermove', onPointerMove);
		canvas.addEventListener('pointerup', onPointerEnd);
		canvas.addEventListener('pointercancel', onPointerEnd);
		canvas.addEventListener('lostpointercapture', onPointerEnd);
		return () => {
			canvas.removeEventListener('touchstart', onTouches);
			canvas.removeEventListener('touchmove', onTouchMove);
			canvas.removeEventListener('touchend', onTouches);
			canvas.removeEventListener('touchcancel', onTouches);
			canvas.removeEventListener('pointerdown', onPointerDown);
			canvas.removeEventListener('pointermove', onPointerMove);
			canvas.removeEventListener('pointerup', onPointerEnd);
			canvas.removeEventListener('pointercancel', onPointerEnd);
			canvas.removeEventListener('lostpointercapture', onPointerEnd);
			dropPointer();
		};
	// eslint-disable-next-line react-hooks/exhaustive-deps -- the refs and the cursor setter never change
	}, [active, dispatch]);
}
