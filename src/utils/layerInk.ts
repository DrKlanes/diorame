// «The layer has visible ink»: what Draw Inside and Draw Behind need to paint on. Not «has shapes»: a layer
// whose every stroke was erased keeps its shapes (the erasers are shapes too) and shows nothing.
// Without erasers the answer is free (its shapes ARE the ink). With them, one reduced paint of the layer decides it,
// and the answer is cached per layer: it is asked only when the layer's shapes change (a stroke, undo / redo, a layer
// change, a project opening), never per frame.
import { BASE_DEPTH_STEP } from '../constants/layers';
import { layerHasVisibleInk } from '../components/strata/canvas/transformUtils';
import type { AppState, Shape } from '../types/strataTypes';

type Scan = (shapes: Shape[]) => boolean;
const cache = new Map<number, { shapes: Shape[]; hasInk: boolean }>();

const sameShapes = (a: Shape[], b: Shape[]): boolean => a.length === b.length && a.every((s, i) => s === b[i]);

/**
 * The scan, with a memory of the last layer that showed ink: only an eraser can take ink away, so a layer that is that one
 * and some more strokes, wherever they go, shows it too, and is not painted again (one stroke after another on a layer that holds an eraser).
 */
export function createInkScan(paint: Scan = layerHasVisibleInk): Scan {
	let inked: Shape[] = [];
	return shapes => {
		let i = 0;
		const isAdded = inked.length > 0 && inked.length < shapes.length && shapes.every(s => (s === inked[i] ? ++i : !s.isEraser)) && i === inked.length;
		if (!isAdded && !paint(shapes)) return false;
		inked = shapes;
		return true;
	};
}
const inkScan = createInkScan();

export function layerHasInk(state: Pick<AppState, 'shapes'>, layerIndex: number, scan: Scan = inkScan): boolean {
	const z = layerIndex * -BASE_DEPTH_STEP;
	const shapes = state.shapes.filter(s => s.zIndex === z);
	if (!shapes.some(s => !s.isEraser)) return false;
	if (!shapes.some(s => s.isEraser)) return true;
	const hit = cache.get(layerIndex);
	if (hit && sameShapes(hit.shapes, shapes)) return hit.hasInk;
	const hasInk = scan(shapes);
	cache.set(layerIndex, { shapes, hasInk });
	return hasInk;
}

/** Whether there is anything to copy: on the active layer or, with «Todas las capas» on, on any that is seen (canvas/copyLayer.ts). */
export function hasInkToCopy(state: Pick<AppState, 'shapes' | 'currentLayerIndex' | 'totalLayers' | 'moveAllLayers' | 'hiddenLayers'>): boolean {
	if (!state.moveAllLayers) return layerHasInk(state, state.currentLayerIndex);
	return Array.from({ length: state.totalLayers }, (_, i) => i).some(i => !state.hiddenLayers.includes(i) && layerHasInk(state, i));
}

/** For tests: the cache outlives a reducer state. */
export const clearLayerInkCache = (): void => cache.clear();
