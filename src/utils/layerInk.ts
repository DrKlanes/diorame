// «The layer has visible ink» (v3.27.9): what Draw Inside and Draw Behind need to paint on. Not «has shapes»: a layer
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

export function layerHasInk(state: Pick<AppState, 'shapes'>, layerIndex: number, scan: Scan = layerHasVisibleInk): boolean {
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

/** For tests: the cache outlives a reducer state. */
export const clearLayerInkCache = (): void => cache.clear();
