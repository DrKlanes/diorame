// A layer whose ink walks («Tinta viva» on the table, tableInk.ts), as two sheets one on the other: what stays still, and the
// ink in front of it. Only the ink's outline changes from pose to pose, so only outlines are kept, three to a picture (red,
// green and blue): the poses and what stays still fit in two, as many as the colour and the transparency of a still layer.
import { inkAmount } from '../canvas/livingInkFrame';
import { inkBaseOf, type InkBase } from '../canvas/livingInk';
import { layerSession, type LayerSource } from '../viewer/layerCanvas';
import { layerIndexOf } from '../../../utils/layerDepth';
import type { AppState, Shape } from '../../../types/strataTypes';
import { INK_POSES, inkPose, inkReach, type LivingInk } from './tableInk';
import { canvasOf, drop, spreadOf } from './tablePixels';
import type { TablePlan } from './tablePlans';

/** One colour, 0–255. */
export type Tint = readonly [number, number, number];
/** `packs`: the outlines, each in a channel (channelOf). `still`: the colour of what does not move, or a picture of it when it
 *  has several, its ink spread beyond its edge; null, nothing. */
export type InkSheets = { packs: HTMLCanvasElement[]; still: Tint | HTMLCanvasElement | null; ink: Tint };
/** Where the outline of a pose is; number INK_POSES is what stays still. */
export const channelOf = (pose: number) => ({ pack: Math.floor(pose / 3), channel: pose % 3 });
const STILL = channelOf(INK_POSES), PACKS = STILL.pack + 1;

/** A layer that can be parted. `front`: what goes on the ink's sheet, the strokes that walk (`bases`) and what does not but has
 *  the same colour. `under`: the only colour of the rest, or null. `cost`: how many times the pictures of a still layer it takes. */
export type InkSplit = { bases: Map<Shape, InkBase>; front: Set<Shape>; still: Shape[]; tint: string; under: string | null; cost: number };

/** What the ink texture darkens a colour, on average (canvasUtils.ts, INK_MAX_ALPHA). */
const GRAIN = 4.5 / 255;
const tintOf = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) * (1 - GRAIN)) as unknown as Tint;
const isPaint = (s: Shape) => !s.isEraser;
/** The colour of all of them, or null. */
function oneColour(shapes: Shape[]): string | null {
	const all = new Set(shapes.filter(isPaint).map(s => s.color.toLowerCase())), [first] = all;
	return all.size === 1 && /^#[0-9a-f]{6}$/.test(first) ? first : null;
}

/** null: nothing walks in this layer, or it cannot be parted and stays still. Ink of several colours, or with a gradient, would
 *  need a picture of its colour for each pose: with one for all, strokes that cross are seen bitten. What is painted «dentro»
 *  over the ink takes its shape from it, and an imported picture cannot be painted as an outline. */
export function splitOf(state: AppState, shapes: readonly Shape[], layerIndex: number): InkSplit | null {
	const bases = new Map<Shape, InkBase>(), rest: Shape[] = [];
	for (const s of shapes) {
		const base = inkBaseOf(s);
		if (base) { bases.set(s, base); continue; }
		if (s.type === 'image' || (s.isDrawInside && bases.size)) return null;
		rest.push(s);
	}
	const flat = state.layerRenderModes?.[layerIndex] !== 'grad' || fades(state, layerIndex), tint = flat && oneColour([...bases.keys()]);
	if (!tint) return null;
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

/** The sheets of a layer painted at W × H, cut to their ink; `outline`: the whole layer, small, for its shadow. null: at this
 *  size no stroke is thick enough to be seen walking, or there is no ink left. */
export function bakeInk(from: LayerSource, plan: TablePlan, others: readonly number[], split: InkSplit, living: LivingInk, W: number, H: number) {
	const index = layerIndexOf(plan.z), px = W / plan.w;
	const strength = new Map([...split.bases].map(([s, b]) => [s, living.force * inkAmount(b.th * px)]));
	if (![...strength.values()].some(f => f > 0)) return null;
	const walking = (s: Shape, pose: number, color: string): Shape => {
		const base = split.bases.get(s);
		return base ? { ...s, color, points: inkPose(base, index, pose, { ...living, force: strength.get(s)! }) } : { ...s, color };
	};
	const read = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, W, H).data;
	const packs = Array.from({ length: PACKS }, () => new ImageData(W, H));
	for (const p of packs) new Uint32Array(p.data.buffer).fill(0xff000000);

	// White ink among black shapes: the white that is left is the ink that is seen, whatever was painted over it, under it or
	// erased.
	const shapes = from.shapesByZ.get(plan.z)!, session = layerSession(from, plan.z, others, plan, W, H);
	for (let pose = 0; pose < INK_POSES; pose++) {
		const d = read(session.paint(shapes.map(s => (split.front.has(s) ? walking(s, pose, '#ffffff') : s.isEraser ? s : { ...s, color: '#000000' }))));
		const { pack, channel } = channelOf(pose), out = packs[pack].data;
		for (let i = 0; i < d.length; i += 4) if (d[i]) out[i + channel] = d[i] * d[i + 3] / 246;   // 246: white under the darkest of the ink texture
	}
	let still: InkSheets['still'] = null;
	if (split.still.some(isPaint)) {
		const c = session.paint(split.still), d = read(c), out = packs[STILL.pack].data;
		for (let i = 0; i < d.length; i += 4) out[i + STILL.channel] = d[i + 3];
		still = split.under ? tintOf(split.under) : copyOf(c, 0, 0, W, H);
	}
	session.release();

	// One box for every pose, as wide as the widest: they take turns on the same sheet.
	let x0 = W, y0 = H, x1 = -1, y1 = -1;
	for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) if (packs.some(({ data: d }) => d[i] > 12 || d[i + 1] > 12 || d[i + 2] > 12)) {
		if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
	}
	if (x1 < 0) { if (still instanceof HTMLCanvasElement) drop(still); return null; }
	x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2);
	const w = Math.min(W, x1 + 3) - x0, h = Math.min(H, y1 + 3) - y0, ux = plan.w / W, uy = plan.h / H;
	if (still instanceof HTMLCanvasElement) { const c = copyOf(still, x0, y0, w, h); drop(still); still = spreadOf(c); drop(c); }
	const sheets: InkSheets = { packs: packs.map(p => { const c = canvasOf(w, h); c.getContext('2d')!.putImageData(p, -x0, -y0); return c; }), still, ink: tintOf(split.tint) };
	return { sheets, outline: outlineOf(sheets), x: plan.x + x0 * ux, y: plan.y + y0 * uy, w: w * ux, h: h * uy };
}

function copyOf(src: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement {
	const c = canvasOf(w, h); c.getContext('2d')!.drawImage(src, -x, -y); return c;
}
/** The first pose over what stays still, black with its transparency. */
function outlineOf({ packs, still }: InkSheets): HTMLCanvasElement {
	const { width: W, height: H } = packs[0], k = Math.min(1, 384 / Math.max(W, H)), c = canvasOf(Math.round(W * k), Math.round(H * k)), x = c.getContext('2d')!;
	x.imageSmoothingQuality = 'high';
	const [a, b] = [packs[0], packs[STILL.pack]].map(p => { x.drawImage(p, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height).data; });
	const img = x.createImageData(c.width, c.height);
	for (let i = 0; i < a.length; i += 4) img.data[i + 3] = still ? 255 - (255 - a[i]) * (255 - b[i + STILL.channel]) / 255 : a[i];
	x.putImageData(img, 0, 0);
	return c;
}
/** Gives its bitmaps back. */
export function dropSheets({ packs, still }: InkSheets): void { for (const c of [...packs, still]) if (c instanceof HTMLCanvasElement) drop(c); }
