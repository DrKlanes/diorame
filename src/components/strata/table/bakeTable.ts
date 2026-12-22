// Every visible layer, painted ONCE by Diorame's renderer (viewer/layerCanvas.ts) on a transparent bitmap of its own: the
// viewer's recipe without lens or screen. The table takes no framing, CINEMA camera or theme from the viewer, and a layer
// fixed in 3D stands in its place like the rest.
import { decodeImages } from '../../../utils/imageAssets';
import { byZ, stateOf, type DiorProject } from '../canvas/diorRender';
import { getLayerBoundingBox } from '../canvas/transformUtils';
import { layerCanvas, layerIndexOf as indexOf } from '../viewer/layerCanvas';
import type { AppState, Shape } from '../../../types/strataTypes';

/** x, y, w, h: the bitmap's place in the drawing (drawing units, y down). index: 0 = the back layer. */
export type TableLayer = { index: number; canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number };
export type TableScene = { layers: TableLayer[]; box: { x: number; y: number; w: number; h: number } };

/** The message of the error a drawing with no visible ink gives. */
export const NOTHING = 'nothing to stand';
const PAD = 24;               // drawing units around a layer's box: stroke width and ink texture
const MAX_SIDE = 2048;        // AR Quick Look's comfortable texture side
const BUDGET = 16_000_000;    // pixels, all layers together

export async function bakeTable(project: DiorProject, isCurrent: () => boolean = () => true, budget = BUDGET): Promise<TableScene> {
	const state: AppState = { ...stateOf(project), isOnionSkinEnabled: false, isAnimationMode: false };
	await decodeImages(state.images);
	const shapesByZ = byZ(state.shapes);
	const sortedZs = [...shapesByZ.keys()].sort((a, b) => b - a);
	const clip = state.format?.rect ?? null;   // a Formato frame is the drawing's edge: nothing beyond it stands on the table

	const plans: { z: number; x: number; y: number; w: number; h: number }[] = [];
	for (const z of sortedZs) {
		if (state.hiddenLayers.includes(indexOf(z))) continue;
		const bb = getLayerBoundingBox(shapesByZ.get(z) as Shape[]);
		if (!bb) continue;
		let x0 = bb.minX - PAD, y0 = bb.minY - PAD, x1 = bb.maxX + PAD, y1 = bb.maxY + PAD;
		if (clip) { x0 = Math.max(x0, clip.x); y0 = Math.max(y0, clip.y); x1 = Math.min(x1, clip.x + clip.w); y1 = Math.min(y1, clip.y + clip.h); }
		if (x1 - x0 >= 1 && y1 - y0 >= 1) plans.push({ z, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
	}
	if (!plans.length) throw new Error(NOTHING);
	// Small layers (a bee, a figure) get more pixels per centimetre than a background: up close they are what one looks at.
	const base = Math.sqrt(budget / plans.reduce((s, p) => s + p.w * p.h, 0));
	const largest = Math.max(...plans.map(p => p.w * p.h));
	const wish = (p: { w: number; h: number }) => Math.min(base * Math.min(3, (largest / (p.w * p.h)) ** 0.25), MAX_SIDE / p.w, MAX_SIDE / p.h);
	const wanted = plans.reduce((s, p) => s + p.w * p.h * wish(p) ** 2, 0);
	const shrink = Math.min(1, Math.sqrt(budget / wanted));

	const layers: TableLayer[] = [];
	for (const p of plans) {
		const ppu = wish(p) * shrink;
		const W = Math.max(1, Math.round(p.w * ppu)), H = Math.max(1, Math.round(p.h * ppu));
		const canvas = layerCanvas({ state, shapesByZ, sortedZs }, p.z, sortedZs.map(indexOf).filter(i => i !== indexOf(p.z)), p, W, H);
		layers.push({ index: indexOf(p.z), canvas, x: p.x, y: p.y, w: p.w, h: p.h });
		await new Promise<void>(r => setTimeout(r, 0));
		if (!isCurrent()) { release(layers); throw new Error('superseded'); }
	}
	trimEmpty(layers);
	if (!layers.length) throw new Error(NOTHING);
	const x0 = Math.min(...layers.map(l => l.x)), y0 = Math.min(...layers.map(l => l.y));
	const box = { x: x0, y: y0, w: Math.max(...layers.map(l => l.x + l.w)) - x0, h: Math.max(...layers.map(l => l.y + l.h)) - y0 };
	return { layers, box };
}

/** Gives the bitmaps back now: Safari counts them against the page until its collector passes. */
export function release(layers: readonly TableLayer[]): void { for (const l of layers) drop(l.canvas); }
export const drop = (c: HTMLCanvasElement): void => { c.width = c.height = 0; };

/** The box of a layer comes from its strokes, erased parts included: cut each bitmap to the ink that is really there, so
 *  the drawing rests on the table and not on an invisible margin. A layer with no ink left is dropped. */
function trimEmpty(layers: TableLayer[]): void {
	for (let i = layers.length - 1; i >= 0; i--) {
		const l = layers[i], W = l.canvas.width, H = l.canvas.height;
		const d = l.canvas.getContext('2d')!.getImageData(0, 0, W, H).data;
		let x0 = W, y0 = H, x1 = -1, y1 = -1;
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 12) {
			if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y;
		}
		if (x1 < 0) { drop(l.canvas); layers.splice(i, 1); continue; }
		x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(W, x1 + 3); y1 = Math.min(H, y1 + 3);
		const c = document.createElement('canvas');
		c.width = x1 - x0; c.height = y1 - y0;
		c.getContext('2d')!.drawImage(l.canvas, -x0, -y0);
		drop(l.canvas); l.canvas = c;
		const ux = l.w / W, uy = l.h / H;
		l.x += x0 * ux; l.y += y0 * uy; l.w = c.width * ux; l.h = c.height * uy;
	}
}
