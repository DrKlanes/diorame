import { useEffect, type Dispatch, type MutableRefObject, type RefObject } from 'react';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';
import type { DrawnFrameOptics } from '../components/strata/canvas/renderContext';
import { createDistancePinch, takesDistanceGesture } from '../components/strata/canvas/cinemaDistance';

/**
 * Two fingers on the canvas in a CINEMA preset: the pinch moves the camera's distance (canvas/cinemaDistance.ts).
 *
 * Listeners of its own, beside the canvas's touch handlers (canvas/touchHandlers.ts), which keep ignoring a touch in
 * the presets: DRAW's gestures, Órbita's and the flat view's are not read, wrapped or delayed by this. Only while a
 * preset is on screen. The state is read when the pinch starts, through `stateRef`, so the listeners are not bound
 * again on every step of it.
 */
export function useCinemaPinch({ canvasRef, state, stateRef, dispatch, drawnFrameRef, lastClickTimeRef }: {
	canvasRef: RefObject<HTMLCanvasElement>;
	state: Pick<AppState, 'mode' | 'cinematicType'>;
	stateRef: MutableRefObject<AppState>;
	dispatch: Dispatch<Action>;
	drawnFrameRef: MutableRefObject<DrawnFrameOptics | null>;
	lastClickTimeRef: MutableRefObject<number>;
}): void {
	const active = takesDistanceGesture(state);
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || !active) return;

		const pinch = createDistancePinch({
			getState: () => stateRef.current,
			getOptics: () => drawnFrameRef.current,
			setDistance: offset => dispatch({ type: 'SET_VIEW_ZOOM_OFFSET', payload: offset }),
			disarmDoubleTap: () => { lastClickTimeRef.current = 0; },
		});
		const onStart = (e: TouchEvent) => pinch.start(e.touches);
		const onMove = (e: TouchEvent) => pinch.move(e.touches);
		const onEnd = (e: TouchEvent) => pinch.end(e.touches);

		canvas.addEventListener('touchstart', onStart, { passive: true });
		canvas.addEventListener('touchmove', onMove, { passive: true });
		canvas.addEventListener('touchend', onEnd, { passive: true });
		canvas.addEventListener('touchcancel', onEnd, { passive: true });
		return () => {
			canvas.removeEventListener('touchstart', onStart);
			canvas.removeEventListener('touchmove', onMove);
			canvas.removeEventListener('touchend', onEnd);
			canvas.removeEventListener('touchcancel', onEnd);
		};
	// eslint-disable-next-line react-hooks/exhaustive-deps -- the refs never change
	}, [active, dispatch]);
}
