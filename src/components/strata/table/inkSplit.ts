// Which layers of a drawing walk on the table («Tinta viva», tableInk.ts), and how each one is kept: parted in what stays still
// and the ink in front of it, or painted whole for each pose. No canvas here: the viewer asks before it offers the switch.
import { byZ, stateOf, type DiorProject } from '../canvas/diorRender';
import { inkBaseOf, type InkBase } from '../canvas/livingInk';
import { inkAmount } from '../canvas/livingInkFrame';
import { layerIndexOf } from '../../../utils/layerDepth';
import type { AppState, Shape } from '../../../types/strataTypes';
import { INK_POSES, inkPose, inkReach, livingInkOf, type LivingInk } from './tableInk';
import { keepSharp, plansOf, scalesOf, type TablePlan } from './tablePlans';

/** Where an outline goes: three to a picture, one to a colour channel. */
export const channelOf = (slot: number) => ({ pack: Math.floor(slot / 3), channel: slot % 3 });
/** The outlines of a layer whose ink walks (inkSheets.ts), in order: each pose of its ink, what stays still, and each pose of
 *  its second ink, when it has two. */
export const STILL = INK_POSES;
export const slotOf = (ink: number, pose: number) => ink * (INK_POSES + 1) + pose;
/** How many pictures hold the outlines of so many inks. */
export const packsOf = (inks: number) => channelOf(slotOf(Math.max(1, inks) - 1, INK_POSES - 1)).pack + 1;

/** A layer whose ink walks, and how it is kept. `bases`: the strokes that walk.
 *  `tints`: with ink of one colour or two, the layer is parted. What goes on the ink's sheets is `front`, the strokes that walk
 *  and what does not but has a colour of theirs; the rest is `still`, and `under` its only colour, or null.
 *  With no tints, each pose is a picture of the whole layer.
 *  `cost`: how many times the pictures of a still layer it takes. */
export type InkSplit = { bases: Map<Shape, InkBase>; front: Set<Shape>; still: Shape[]; tints: readonly string[]; under: string | null; cost: number };

export const isPaint = (s: Shape) => !s.isEraser;
/** The colour of all of them, or null. */
function oneColour(shapes: Shape[]): string | null {
	const all = new Set(shapes.filter(isPaint).map(s => s.color.toLowerCase())), [first] = all;
	return all.size === 1 && /^#[0-9a-f]{6}$/.test(first) ? first : null;
}

/** The colours a layer can be parted by, or none if it has to be painted whole for each pose: ink of more than two colours or with
 *  a gradient; a picture, which has no outline to paint; something of another colour painted «dentro» over the ink, which takes its
 *  shape from it (`loose`: what is painted «dentro» of a colour that is not the ink's). */
function tintsOf(state: AppState, shapes: readonly Shape[], bases: ReadonlyMap<Shape, InkBase>, layerIndex: number): { tints: string[]; loose: boolean } {
	const whole = { tints: [], loose: false }, tints = [...new Set([...bases.keys()].map(s => s.color.toLowerCase()))];
	if (tints.length > 2 || !tints.every(c => /^#[0-9a-f]{6}$/.test(c)) || (state.layerRenderModes?.[layerIndex] === 'grad' && !fades(state, layerIndex))) return whole;
	const within = (s: Shape) => s.isDrawInside && !bases.has(s), first = shapes.findIndex(s => bases.has(s));
	const loose = shapes.some(s => within(s) && isPaint(s) && !tints.includes(s.color.toLowerCase()));
	return shapes.some(s => s.type === 'image') || (loose && shapes.some((s, i) => i > first && within(s))) ? whole : { tints, loose };
}

/** null: the layer has no ink that can walk. */
export function splitOf(state: AppState, shapes: readonly Shape[], layerIndex: number): InkSplit | null {
	const bases = new Map<Shape, InkBase>(), rest: Shape[] = [];
	for (const s of shapes) { const base = inkBaseOf(s); if (base) bases.set(s, base); else rest.push(s); }
	if (!bases.size) return null;
	const { tints, loose } = tintsOf(state, shapes, bases, layerIndex);
	if (!tints.length) return { bases, front: new Set(), still: [], tints, under: null, cost: (INK_POSES + packsOf(0)) / 2 };
	// What is painted «dentro» needs, on its own sheet, what it is painted in.
	const joins = loose ? [] : rest.filter(s => isPaint(s) && tints.includes(s.color.toLowerCase()));
	const front = new Set([...bases.keys(), ...joins]), still = rest.filter(s => !front.has(s));
	const under = oneColour(still), packs = packsOf(tints.length);
	return { bases, front, still, tints, under, cost: (under || !still.some(isPaint) ? packs : packs + 1) / 2 };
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

/** The layers that stand on the table with «Tinta viva» on: the piece of the drawing each one is, how its ink is parted (null: it
 *  stays still) and how large it is painted. The viewer walks the same ones. */
export type InkPlan = { plans: TablePlan[]; splits: (InkSplit | null)[]; scales: number[] };
const planned = new WeakMap<DiorProject, InkPlan>();
export function inkPlanOf(project: DiorProject): InkPlan {
	let plan = planned.get(project);
	if (!plan) {
		const state = stateOf(project), shapesByZ = byZ(state.shapes), living = livingInkOf(project);
		const splits: (InkSplit | null)[] = [], plans = plansOf(state, shapesByZ, [...shapesByZ.keys()].sort((a, b) => b - a)).map((p, i) => {
			const split = splits[i] = splitOf(state, shapesByZ.get(p.z)!, layerIndexOf(p.z));
			return split ? roomFor(p, split, living, state.format?.rect ?? null) : p;
		});
		const costs = keepSharp(plans, splits.map(s => s?.cost ?? 1));
		plan = { plans, splits: splits.map((s, i) => (s && costs[i] < s.cost ? null : s)), scales: plans.length ? scalesOf(plans, costs) : [] };
		planned.set(project, plan);
	}
	return plan;
}

const known = new WeakMap<DiorProject, boolean>();
/** Whether «Tinta viva» would move anything, in the viewer and on the table, on or off in the drawing: without a layer that can walk there is no switch. */
export function canWalk(project: DiorProject): boolean {
	let can = known.get(project);
	if (can === undefined) {
		try {
			const state = stateOf(project), shapesByZ = byZ(state.shapes), plans = plansOf(state, shapesByZ, [...shapesByZ.keys()], true), scales = scalesOf(plans, plans.map(() => 1));
			can = plans.some((p, i) => shapesByZ.get(p.z)!.some(s => inkAmount((s.brushThickness || 20) * scales[i]) > 0 && inkBaseOf(s)));
		} catch { can = false; }      // a file that is no drawing: the viewer says so
		known.set(project, can);
	}
	return can;
}
