// Which layers of a drawing can walk on the table («Tinta viva», tableInk.ts), and how each one is parted in what stays still
// and the ink in front of it. No canvas here: the viewer asks before it offers the switch.
import { byZ, stateOf, type DiorProject } from '../canvas/diorRender';
import { inkBaseOf, type InkBase } from '../canvas/livingInk';
import { inkAmount } from '../canvas/livingInkFrame';
import { layerIndexOf } from '../../../utils/layerDepth';
import type { AppState, Shape } from '../../../types/strataTypes';
import { INK_POSES, inkPose, inkReach, type LivingInk } from './tableInk';
import { plansOf, scalesOf, type TablePlan } from './tablePlans';

/** The pictures of a layer whose ink walks (inkSheets.ts): the outline of each pose and, last, of what stays still, three to a picture. */
export const channelOf = (pose: number) => ({ pack: Math.floor(pose / 3), channel: pose % 3 });
export const PACKS = channelOf(INK_POSES).pack + 1;

/** A layer that can be parted. `front`: what goes on the ink's sheet, the strokes that walk (`bases`) and what does not but has
 *  the same colour. `under`: the only colour of the rest, or null. `cost`: how many times the pictures of a still layer it takes. */
export type InkSplit = { bases: Map<Shape, InkBase>; front: Set<Shape>; still: Shape[]; tint: string; under: string | null; cost: number };

export const isPaint = (s: Shape) => !s.isEraser;
/** The colour of all of them, or null. */
function oneColour(shapes: Shape[]): string | null {
	const all = new Set(shapes.filter(isPaint).map(s => s.color.toLowerCase())), [first] = all;
	return all.size === 1 && /^#[0-9a-f]{6}$/.test(first) ? first : null;
}

/** The colour of the ink that walks in a layer. null: none does, or the layer cannot be parted and stays still. Ink of several
 *  colours, or with a gradient, would need a picture of its colour for each pose: with one for all, strokes that cross are seen
 *  bitten (Moisés: they stay still, 26 Dec 2026). What is painted «dentro» over the ink takes its shape from it, and an
 *  imported picture cannot be painted as an outline. */
function tintOf(state: AppState, shapes: readonly Shape[], layerIndex: number): string | null {
	if (state.layerRenderModes?.[layerIndex] === 'grad' && !fades(state, layerIndex)) return null;
	// The axis of a stroke takes long to work out: only of those that decide.
	const walks = (s: Shape) => inkBaseOf(s) !== null, first = shapes.findIndex(walks);
	if (first < 0 || shapes.some((s, i) => s.type === 'image' || (i > first && s.isDrawInside && !walks(s)))) return null;
	const tint = shapes[first].color.toLowerCase();
	return /^#[0-9a-f]{6}$/.test(tint) && !shapes.some(s => s.color.toLowerCase() !== tint && walks(s)) ? tint : null;
}

/** null: the layer stays still (tintOf). */
export function splitOf(state: AppState, shapes: readonly Shape[], layerIndex: number): InkSplit | null {
	const tint = tintOf(state, shapes, layerIndex);
	if (!tint) return null;
	const bases = new Map<Shape, InkBase>(), rest: Shape[] = [];
	for (const s of shapes) { const base = inkBaseOf(s); if (base) bases.set(s, base); else rest.push(s); }
	// What is painted «dentro» needs, on its own sheet, what it is painted in.
	const joins = rest.some(s => s.isDrawInside) ? [] : rest.filter(s => isPaint(s) && s.color.toLowerCase() === tint);
	const front = new Set([...bases.keys(), ...joins]), still = rest.filter(s => !front.has(s));
	const under = oneColour(still);
	return { bases, front, still, tint, under, cost: under || !still.some(isPaint) ? PACKS / 2 : (PACKS + 1) / 2 };
}
/** A gradient that fades keeps one colour: it is part of the outline. */
const fades = (state: AppState, layerIndex: number) => state.layerGradParams?.[layerIndex]?.gradType === 'fade';

/** The piece of a layer with room for its ink at its widest; still no further than Formato's frame. */
export function roomFor(p: TablePlan, split: InkSplit, living: LivingInk, clip: { x: number; y: number; w: number; h: number } | null): TablePlan {
	let x0 = p.x, y0 = p.y, x1 = p.x + p.w, y1 = p.y + p.h;
	const index = layerIndexOf(p.z), within = (x: number, y: number, r: number) => x - r >= x0 && x + r <= x1 && y - r >= y0 && y + r <= y1;
	for (const b of split.bases.values()) {
		const r = inkReach(b, living.force);
		if (within(b.minX, b.minY, r) && within(b.maxX, b.maxY, r)) continue;
		// It could go over: how far it does. Room it never uses would be taken from the drawing's sharpness.
		for (let pose = 0; pose < INK_POSES; pose++) for (const q of inkPose(b, index, pose, living)) {
			x0 = Math.min(x0, q.x - 2); y0 = Math.min(y0, q.y - 2); x1 = Math.max(x1, q.x + 2); y1 = Math.max(y1, q.y + 2);
		}
	}
	if (clip) { x0 = Math.max(x0, clip.x); y0 = Math.max(y0, clip.y); x1 = Math.min(x1, clip.x + clip.w); y1 = Math.min(y1, clip.y + clip.h); }
	return { z: p.z, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const known = new WeakMap<DiorProject, boolean>();
/** Whether «Tinta viva» would move anything on the table, on or off in the drawing: without a layer that can walk there is no switch. */
export function canWalk(project: DiorProject): boolean {
	let can = known.get(project);
	if (can === undefined) {
		try {
			const state = stateOf(project), shapesByZ = byZ(state.shapes), plans = plansOf(state, shapesByZ, [...shapesByZ.keys()], true), scales = scalesOf(plans, plans.map(() => 1));
			can = plans.some((p, i) => {
				const shapes = shapesByZ.get(p.z)!;
				return shapes.some(s => inkAmount((s.brushThickness || 20) * scales[i]) > 0 && inkBaseOf(s)) && tintOf(state, shapes, layerIndexOf(p.z)) !== null;
			});
		} catch { can = false; }      // a file that is no drawing: the viewer says so
		known.set(project, can);
	}
	return can;
}
