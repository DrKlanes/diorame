// A layer whose ink walks («Tinta viva» on the table, tableInk.ts), as pictures. With ink of one colour or two it is parted in
// sheets, one on the other: what stays still, and each ink in front of it. Only the outline of an ink changes from pose to
// pose, so only outlines are kept, three to a picture (red, green and blue): the poses of one ink and what stays still fit in
// two, as many as the colour and the transparency of a still layer. Any other layer is painted whole, once for each pose.
import type { InkBase } from '../canvas/livingInk';
import { inkAmount } from '../canvas/livingInkFrame';
import { layerSession, type LayerSource } from '../viewer/layerCanvas';
import { layerIndexOf } from '../../../utils/layerDepth';
import type { Shape } from '../../../types/strataTypes';
import { channelOf, isPaint, packsOf, slotOf, STILL, type InkSplit } from './inkSplit';
import { INK_POSES, inkPose, type LivingInk } from './tableInk';
import { canvasOf, drop, spreadOf } from './tablePixels';
import type { TablePlan } from './tablePlans';

/** One colour, 0–255. */
export type Tint = readonly [number, number, number];
/** `packs`: the outlines, each in a channel (slotOf, channelOf). `still`: the colour of what does not move, or a picture of it
 *  when it has several, its ink spread beyond its edge; null, nothing. `quiet` (LivingInk): the outline of each ink as it was
 *  drawn, a byte to a pixel, as big as the packs. */
export type PartedSheets = { packs: HTMLCanvasElement[]; still: Tint | HTMLCanvasElement | null; inks: Tint[]; quiet: Uint8ClampedArray[] };
/** `poses`: the whole layer in each one, with its transparency; `quiet`: as it was drawn. */
export type WholeSheets = { poses: HTMLCanvasElement[]; quiet: HTMLCanvasElement | null };
export type InkSheets = PartedSheets | WholeSheets;

/** What the ink texture darkens a colour, on average (canvasUtils.ts, INK_MAX_ALPHA). */
const GRAIN = 4.5 / 255;
const tintOf = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) * (1 - GRAIN)) as unknown as Tint;
/** The strokes of a layer in a pose, painted at `px` pixels per drawing unit. null: at this size none is thick enough to be seen walking. */
export function posesOf(bases: ReadonlyMap<Shape, InkBase>, layerIndex: number, living: LivingInk, px: number): ((s: Shape, pose: number) => Shape) | null {
	const strength = new Map([...bases].map(([s, b]) => [s, living.force * inkAmount(b.th * px)]));
	if (![...strength.values()].some(f => f > 0)) return null;
	return (s, pose) => { const base = bases.get(s); return base ? { ...s, points: inkPose(base, layerIndex, pose, { ...living, force: strength.get(s)! }) } : s; };
}

/** The sheets of a layer painted at W × H, cut to their ink; `outline`: the whole layer, small, for its shadow. null: it does not
 *  walk at this size (posesOf), or there is no ink left. */
export function bakeInk(from: LayerSource, plan: TablePlan, others: readonly number[], split: InkSplit, living: LivingInk, W: number, H: number) {
	const walking = posesOf(split.bases, layerIndexOf(plan.z), living, W / plan.w);
	if (!walking) return null;
	const session = layerSession(from, plan.z, others, plan, W, H), shapes = from.shapesByZ.get(plan.z)!;
	const made = split.tints.length ? parted(session.paint, shapes, split, walking, living, W, H) : whole(session.paint, shapes, walking, living, W, H);
	session.release();
	if (!made) return null;
	const { sheets, x0, y0, w, h } = made, ux = plan.w / W, uy = plan.h / H;
	return { sheets, outline: outlineOf(sheets), x: plan.x + x0 * ux, y: plan.y + y0 * uy, w: w * ux, h: h * uy };
}
type Paint = (shapes?: Shape[]) => HTMLCanvasElement;
type Walking = (s: Shape, pose: number) => Shape;

function parted(paint: Paint, shapes: Shape[], split: InkSplit, walking: Walking, living: LivingInk, W: number, H: number) {
	const read = (c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, W, H).data;
	const packs = Array.from({ length: packsOf(split.tints.length) }, () => new ImageData(W, H));
	for (const p of packs) new Uint32Array(p.data.buffer).fill(0xff000000);
	const put = (slot: number, plane: Uint8ClampedArray) => { const { pack, channel } = channelOf(slot), out = packs[pack].data; for (let i = 0; i < plane.length; i++) out[i * 4 + channel] = plane[i]; };

	// White ink among black shapes: the white that is left is the ink that is seen, whatever was painted over it, under it or
	// erased.
	const outlines = (at: (s: Shape) => Shape) => {
		const [ink, over] = split.tints.map(tint => {
			const d = read(paint(shapes.map(s => (split.front.has(s) ? { ...at(s), color: s.color.toLowerCase() === tint ? '#ffffff' : '#000000' } : s.isEraser ? s : { ...s, color: '#000000' }))));
			const plane = new Uint8ClampedArray(W * H);
			for (let i = 0; i < d.length; i += 4) if (d[i]) plane[i / 4] = d[i] * d[i + 3] / 246;   // 246: white under the darkest of the ink texture
			return plane;
		});
		if (over) tuck(ink, over, W, H);
		return over ? [ink, over] : [ink];
	};
	for (let pose = 0; pose < INK_POSES; pose++) outlines(s => walking(s, pose)).forEach((plane, ink) => put(slotOf(ink, pose), plane));
	const drawn = living.quiet ? outlines(s => s) : [];
	let still: PartedSheets['still'] = null;
	if (split.still.some(isPaint)) {
		const c = paint(split.still), d = read(c), plane = new Uint8ClampedArray(W * H);
		for (let i = 0; i < plane.length; i++) plane[i] = d[i * 4 + 3];
		put(STILL, plane);
		still = split.under ? tintOf(split.under) : copyOf(c, 0, 0, W, H);
	}

	const box = boxOf(W, H, i => packs.some(({ data: d }) => d[i * 4] > 12 || d[i * 4 + 1] > 12 || d[i * 4 + 2] > 12) || drawn.some(d => d[i] > 12));
	if (!box) { if (still instanceof HTMLCanvasElement) drop(still); return null; }
	const { x0, y0, w, h } = box;
	if (still instanceof HTMLCanvasElement) { const c = copyOf(still, x0, y0, w, h); drop(still); still = spreadOf(c); drop(c); }
	const cut = (d: Uint8ClampedArray) => { const c = new Uint8ClampedArray(w * h); for (let y = 0; y < h; y++) c.set(d.subarray((y + y0) * W + x0, (y + y0) * W + x0 + w), y * w); return c; };
	const sheets: PartedSheets = { packs: packs.map(p => { const c = canvasOf(w, h); c.getContext('2d')!.putImageData(p, -x0, -y0); return c; }), still, inks: split.tints.map(tintOf), quiet: drawn.map(cut) };
	return { sheets, ...box };
}

/** Two inks that touch share the pixels of the edge between them: laid one on the other they would let what lies behind through.
 *  The one below goes on under the one above, by as much as that hides of it. */
function tuck(below: Uint8ClampedArray, above: Uint8ClampedArray, W: number, H: number): void {
	const solid = (i: number) => above[i] >= 250;
	for (let i = 0; i < below.length; i++) if (above[i] && !solid(i)) below[i] = below[i] * 255 / (255 - above[i]);
	for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) if (solid(i)) {
		let most = 0;
		for (const j of [i - W, i - 1, i + 1, i + W]) if (!solid(j) && below[j] > most) most = below[j];
		below[i] = most;
	}
}

function whole(paint: Paint, shapes: Shape[], walking: Walking, living: LivingInk, W: number, H: number) {
	const poses = Array.from({ length: INK_POSES }, (_, pose) => copyOf(paint(shapes.map(s => walking(s, pose))), 0, 0, W, H));
	const quiet = living.quiet ? copyOf(paint(shapes), 0, 0, W, H) : null, all = quiet ? [...poses, quiet] : poses;
	const seen = new Uint8Array(W * H);
	for (const c of all) { const d = c.getContext('2d')!.getImageData(0, 0, W, H).data; for (let i = 0; i < seen.length; i++) if (d[i * 4 + 3] > 12) seen[i] = 1; }
	const box = boxOf(W, H, i => seen[i] > 0);
	const cut = (c: HTMLCanvasElement) => { const made = box && copyOf(c, box.x0, box.y0, box.w, box.h); drop(c); return made; };
	const [last, ...rest] = [quiet && cut(quiet), ...poses.map(cut)];
	return box && { sheets: { poses: rest as HTMLCanvasElement[], quiet: last }, ...box };
}

/** One box for every pose, as wide as the widest: they take turns on the same sheet. */
function boxOf(W: number, H: number, seen: (i: number) => boolean): { x0: number; y0: number; w: number; h: number } | null {
	let x0 = W, y0 = H, x1 = -1, y1 = -1;
	for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (seen(i)) {
		if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
	}
	if (x1 < 0) return null;
	x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2);
	return { x0, y0, w: Math.min(W, x1 + 3) - x0, h: Math.min(H, y1 + 3) - y0 };
}
function copyOf(src: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement {
	const c = canvasOf(w, h); c.getContext('2d')!.drawImage(src, -x, -y); return c;
}
/** The first pose over what stays still, black with its transparency. */
function outlineOf(sheets: InkSheets): HTMLCanvasElement {
	const { width: W, height: H } = 'poses' in sheets ? sheets.poses[0] : sheets.packs[0], k = Math.min(1, 384 / Math.max(W, H));
	const c = canvasOf(Math.round(W * k), Math.round(H * k)), x = c.getContext('2d')!;
	x.imageSmoothingQuality = 'high';
	if ('poses' in sheets) { x.drawImage(sheets.poses[0], 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillRect(0, 0, c.width, c.height); return c; }
	const small = sheets.packs.map(p => { x.drawImage(p, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height).data; });
	const slots = [...sheets.inks.map((_, ink) => slotOf(ink, 0)), ...(sheets.still ? [STILL] : [])].map(channelOf);
	const img = x.createImageData(c.width, c.height);
	for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = 255 - slots.reduce((bare, { pack, channel }) => bare * (255 - small[pack][i + channel]) / 255, 255);
	x.putImageData(img, 0, 0);
	return c;
}
/** Gives its bitmaps back. */
export function dropSheets(sheets: InkSheets): void {
	for (const c of 'poses' in sheets ? [...sheets.poses, sheets.quiet] : [...sheets.packs, sheets.still]) if (c instanceof HTMLCanvasElement) drop(c);
}
