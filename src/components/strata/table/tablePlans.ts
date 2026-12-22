// Which layers of a drawing stand on the table, and the piece of the drawing each one is (v3.32.5, out of bakeTable.ts), so
// that the viewer can also ask before offering the table.
import { byZ, stateOf, type DiorProject } from '../canvas/diorRender';
import { getLayerBoundingBox } from '../canvas/transformUtils';
import { layerIndexOf } from '../viewer/layerCanvas';
import type { AppState, Shape } from '../../../types/strataTypes';

/** x, y, w, h: drawing units, y down. */
export type TablePlan = { z: number; x: number; y: number; w: number; h: number };
const PAD = 24;               // drawing units around a layer's box: stroke width and ink texture

/** `quick`: to count them, not to paint them (getLayerBoundingBox). */
export function plansOf(state: AppState, shapesByZ: Map<number, Shape[]>, sortedZs: number[], quick = false): TablePlan[] {
	const clip = state.format?.rect ?? null;   // a Formato frame is the drawing's edge: nothing beyond it stands on the table
	const plans: TablePlan[] = [];
	for (const z of sortedZs) {
		if (state.hiddenLayers.includes(layerIndexOf(z))) continue;
		const bb = getLayerBoundingBox(shapesByZ.get(z) as Shape[], quick);
		if (!bb) continue;
		let x0 = bb.minX - PAD, y0 = bb.minY - PAD, x1 = bb.maxX + PAD, y1 = bb.maxY + PAD;
		if (clip) { x0 = Math.max(x0, clip.x); y0 = Math.max(y0, clip.y); x1 = Math.min(x1, clip.x + clip.w); y1 = Math.min(y1, clip.y + clip.h); }
		if (x1 - x0 >= 1 && y1 - y0 >= 1) plans.push({ z, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
	}
	return plans;
}

const counted = new WeakMap<DiorProject, number>();
/** How many layers would stand. With one there is nothing to spread; with none, nothing to put. */
export function standing(project: DiorProject): number {
	let n = counted.get(project);
	if (n === undefined) {
		try { const state = stateOf(project), shapesByZ = byZ(state.shapes); n = plansOf(state, shapesByZ, [...shapesByZ.keys()], true).length; }
		catch { n = 0; }      // a file that is no drawing: the viewer says so
		counted.set(project, n);
	}
	return n;
}
