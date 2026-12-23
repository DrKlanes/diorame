import { useEffect, type Dispatch, type MutableRefObject, type RefObject } from 'react';
import type { AppState } from '../types/strataTypes';
import { clampDistance, distanceReach } from '../utils/cinemaLens';
import { isFlatView } from '../utils/flatView';
import type { Action } from '../types/strataActions';
import type { DrawnFrameOptics } from '../components/strata/canvas/renderContext';
import { distanceForScale, takesDistanceGesture, viewDepth, wheelScale } from '../components/strata/canvas/cinemaDistance';

/**
 * Wheel zoom of the main canvas:
 * in DRAW, zoom about the cursor with the world-space pan clamp; in CINEMA orbit, the view zoom
 * offset; in the other CINEMA presets, the camera's distance (canvas/cinemaDistance.ts). A native
 * non-passive listener because React's onWheel is passive and could not preventDefault the page scroll.
 */
export function useCanvasWheelZoom({ canvasRef, state, stateRef, drawnFrameRef, dispatch, MAX_PAN }: {
	canvasRef: RefObject<HTMLCanvasElement>;
	state: Pick<AppState, 'mode' | 'cinematicType' | 'drawingZoom' | 'drawingPan' | 'viewZoomOffset'>;
	stateRef: MutableRefObject<AppState>;
	drawnFrameRef: MutableRefObject<DrawnFrameOptics | null>;
	dispatch: Dispatch<Action>;
	MAX_PAN: number;
}): void {
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		// A trackpad sends its steps faster than this effect is bound again: the distance already asked for counts.
		let askedDistance: number | null = null;

		const onWheel = (e: WheelEvent) => {
			if (takesDistanceGesture(state)) {
				e.preventDefault();
				const offset = askedDistance ?? stateRef.current.viewZoomOffset;
				const next = distanceForScale(offset, viewDepth({ ...stateRef.current, viewZoomOffset: offset }, drawnFrameRef.current), wheelScale(e), stateRef.current.focalLength);
				if (next !== offset) {
					askedDistance = next;
					dispatch({ type: 'SET_VIEW_ZOOM_OFFSET', payload: next });
				}
				return;
			}
			// Support wheel zoom in both Drawing mode and Orbit (Free View) mode
			// The flat view zooms as in DRAW: it falls through to the drawing-mode branch.
			if (state.mode !== 'drawing' && !isFlatView(state) && !(state.mode === 'cinematic' && state.cinematicType === 'orbit')) return;
			e.preventDefault();

			// Handle Orbit (Free View) mode zoom differently
			if (state.mode === 'cinematic' && state.cinematicType === 'orbit') {
				const zoomStep = e.deltaY > 0 ? -100 : 100; // As in DRAW and the presets: up is closer, down is farther
				const { focalLength } = stateRef.current;
				const newOffset = clampDistance(state.viewZoomOffset + zoomStep * distanceReach(focalLength), focalLength);
				dispatch({ type: 'SET_VIEW_ZOOM_OFFSET', payload: newOffset });
				return;
			}

			const rect = canvas.getBoundingClientRect();
			const cx = rect.width / 2;
			const cy = rect.height / 2;

			const screenX = e.clientX - rect.left - cx;
			const screenY = e.clientY - rect.top - cy;

			const currentZoom = state.drawingZoom || 1;
			const currentPan = state.drawingPan || { x: 0, y: 0 };

			const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
			let newZoom = Math.min(Math.max(currentZoom * zoomFactor, 0.5), 3.0); // Allow zoom out to 0.5x

			let newPanX = screenX - ((screenX - currentPan.x) / currentZoom) * newZoom;
			let newPanY = screenY - ((screenY - currentPan.y) / currentZoom) * newZoom;

			// World-space clamp: the view centre stays within ±MAX_PAN world units at any zoom.
			newPanX = Math.max(-MAX_PAN * newZoom, Math.min(MAX_PAN * newZoom, newPanX));
			newPanY = Math.max(-MAX_PAN * newZoom, Math.min(MAX_PAN * newZoom, newPanY));

			dispatch({
				type: 'SET_DRAWING_ZOOM',
				payload: { zoom: newZoom, pan: { x: newPanX, y: newPanY } }
			});
		};

		canvas.addEventListener('wheel', onWheel, { passive: false });
		return () => canvas.removeEventListener('wheel', onWheel);
	// eslint-disable-next-line react-hooks/exhaustive-deps -- the refs and MAX_PAN never change; from `state`, only the fields read here
	}, [state.mode, state.cinematicType, state.drawingZoom, state.drawingPan, state.viewZoomOffset, dispatch]);
}
