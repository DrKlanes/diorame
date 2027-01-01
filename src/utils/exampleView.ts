// How the example scene is opened in the new interface: whole, whatever the screen. At its own size an iPad cut the witch at the edge.
import type { Action } from '../types/strataActions';
import { MAX_DRAW_ZOOM, MIN_DRAW_ZOOM } from './formatFrame';

/** What has to be seen, around its centre, and where its ground ends below it (world px). */
const SIDE = 1640, GROUND = 830;

export function exampleView(width: number, height: number): { zoom: number; pan: { x: number; y: number } } {
	const zoom = Math.min(MAX_DRAW_ZOOM, Math.max(MIN_DRAW_ZOOM, Math.min(width, height) / SIDE));
	// On a tall screen, what is left over is sky, and not bare paper under the ground.
	return { zoom, pan: { x: 0, y: Math.max(0, height / 2 - GROUND * zoom) } };
}

/** In the same go as its LOAD_PROJECT: the view that any drawing opens with would come after. */
export function showExampleWhole(dispatch: (action: Action) => void): void {
	dispatch({ type: 'COMPLETE_FIT_TO_VIEW' });
	dispatch({ type: 'SET_DRAWING_ZOOM', payload: exampleView(window.innerWidth, window.innerHeight) });
}
