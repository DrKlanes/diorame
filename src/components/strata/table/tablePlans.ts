// Which layers of a drawing stand on the table, and the piece of the drawing each one is, so
// that the viewer can also ask before offering the table.
import { byZ, stateOf, type DiorProject } from '../canvas/diorRender';
import { getLayerBoundingBox } from '../canvas/transformUtils';
import { layerIndexOf } from '../../../utils/layerDepth';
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

const MAX_SIDE = 2048;        // AR Quick Look's comfortable texture side
const BUDGET = 16_000_000;    // pixels, all layers together
/** The pixels per drawing unit of each layer. `costs`: how many times the pictures of a still layer each one takes. */
export function scalesOf(plans: readonly TablePlan[], costs: readonly number[], budget = BUDGET): number[] {
	// Small layers (a bee, a figure) get more pixels per centimetre than a background: up close they are what one looks at.
	const base = Math.sqrt(budget / plans.reduce((s, p) => s + p.w * p.h, 0));
	const largest = Math.max(...plans.map(p => p.w * p.h));
	const wish = (p: TablePlan) => Math.min(base * Math.min(3, (largest / (p.w * p.h)) ** 0.25), MAX_SIDE / p.w, MAX_SIDE / p.h);
	const wanted = plans.reduce((s, p, i) => s + p.w * p.h * wish(p) ** 2 * costs[i], 0);
	const shrink = Math.min(1, Math.sqrt(budget / wanted));
	return plans.map(p => wish(p) * shrink);
}

/** The least of its sharpness, on the side, that a drawing keeps to let its ink walk. */
const SHARP = 0.65;
/** The same costs, but for the layers that would leave the whole drawing too soft: the ones that take the most stay still (1). */
export function keepSharp(plans: readonly TablePlan[], costs: readonly number[], budget = BUDGET): number[] {
	const out = [...costs];
	if (!plans.length) return out;
	const usual = scalesOf(plans, plans.map(() => 1), budget), extra = (i: number) => plans[i].w * plans[i].h * usual[i] ** 2 * (out[i] - 1);
	while (scalesOf(plans, out, budget)[0] < usual[0] * SHARP) out[out.reduce((most, _, i) => (extra(i) > extra(most) ? i : most), 0)] = 1;
	return out;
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
