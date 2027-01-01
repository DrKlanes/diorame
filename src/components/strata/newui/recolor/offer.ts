// After a colour has been dropped on an ink that other layers have too: which ones, and where the button that changes them goes.
import { BASE_DEPTH_STEP } from '../../../../constants/layers';
import type { AppState } from '../../../../types/strataTypes';
import { inkOf } from '../../../../utils/sameInk';
import { scenePlaneScale } from '../../../../utils/scenePlane';
import { inkDistance } from '../../canvas/layerInk';
import { pickLayersAtPoint } from '../../canvas/pickLayerAtPoint';
import { clamp } from '../springs';

/** `at`: when, so that each one is another. */
export type Offer = { from: string; to: string; x: number; y: number; at: number };

const shapesOf = (state: AppState, layer: number) => state.shapes.filter(s => s.zIndex === layer * -BASE_DEPTH_STEP);
const isSeen = (state: AppState, layer: number) => !state.hiddenLayers.includes(layer);

/** The other layers one sees that have that ink, back to front. In animation there is one frame on screen: none. */
export function layersWith(state: AppState, ink: string): number[] {
	if (state.isAnimationMode) return [];
	return Array.from({ length: state.totalLayers }, (_, i) => i)
		.filter(i => i !== state.currentLayerIndex && isSeen(state, i) && shapesOf(state, i).some(s => inkOf(s) === ink));
}

/** A point of the screen in the plane of a layer, and how many px one of its units takes. */
export function pointOnLayer(state: AppState, rect: DOMRect, layer: number, x: number, y: number): { at: { x: number; y: number }; k: number } {
	const { drawingZoom, drawingPan: pan } = state, k = drawingZoom * scenePlaneScale(state, layer * -BASE_DEPTH_STEP);
	return { at: { x: (x - rect.left - rect.width / 2 - pan.x) / k, y: (y - rect.top - rect.height / 2 - pan.y) / k }, k };
}

/** Whether what is on top there is ink of another layer. A picture is not: its colours are its own. `reach` in px. */
export function isInkElsewhere(state: AppState, rect: DOMRect, x: number, y: number, reach: number): boolean {
	if (state.isAnimationMode) return false;
	const distanceTo = (layer: number, withPictures: boolean) => {
		const { at, k } = pointOnLayer(state, rect, layer, x, y);
		return inkDistance(shapesOf(state, layer).filter(s => withPictures || s.type !== 'image'), state, at, k, reach);
	};
	const frontToBack = Array.from({ length: state.totalLayers }, (_, i) => state.totalLayers - 1 - i).filter(i => isSeen(state, i));
	const top = pickLayersAtPoint(frontToBack, i => distanceTo(i, true))[0];
	return top !== undefined && top !== state.currentLayerIndex && distanceTo(top, false) !== null;
}

/** From the point to the middle of the button, half of what it takes, and what the pieces have of the window (px). */
const AWAY = 62, HALF = 22, TAKEN = { top: 60, left: 62, right: 108 };

/** Over the point, where no hand is: they all come from below. Without room there, beside it. */
export function besidePoint(x: number, y: number, w: number): { x: number; y: number } {
	const within = (at: number) => clamp(at, TAKEN.left + HALF, w - TAKEN.right - HALF);
	if (y - AWAY - HALF >= TAKEN.top) return { x: within(x), y: y - AWAY };
	const left = x - AWAY;
	return { x: left >= TAKEN.left + HALF ? within(left) : within(x + AWAY), y: Math.max(y, TAKEN.top + HALF) };
}
