// Every visible layer, painted ONCE by Diorame's renderer (viewer/layerCanvas.ts) on a transparent bitmap of its own: the
// viewer's recipe without lens or screen. The table takes no framing, CINEMA camera or theme from the viewer, and a layer
// fixed in 3D stands in its place like the rest.
import { decodeImages } from '../../../utils/imageAssets';
import { byZ, stateOf, type DiorProject } from '../canvas/diorRender';
import { layerCanvas } from '../viewer/layerCanvas';
import type { AppState, Shape } from '../../../types/strataTypes';
import { plansOf, scalesOf } from './tablePlans';
import { layerIndexOf as indexOf, positionOf } from '../../../utils/layerDepth';
import { bakeInk, dropSheets, type InkSheets } from './inkSheets';
import { roomFor, splitOf } from './inkSplit';
import type { LivingInk } from './tableInk';
import { drop } from './tablePixels';

export { drop };

/** x, y, w, h: the bitmap's place in the drawing (drawing units, y down). index: 0 = the back layer.
 *  position: where it stands in depth («Espacio», utils/layerDepth.ts), only while some layer is moved; absent = its index.
 *  sheets: its ink walks (tableInk.ts) and these are its pictures; `canvas` is then only its outline, small. */
export type TableLayer = { index: number; canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number; position?: number; sheets?: InkSheets };
export type TableScene = { layers: TableLayer[]; box: { x: number; y: number; w: number; h: number } };

/** The message of the error a drawing with no visible ink gives. */
export const NOTHING = 'nothing to stand';

export async function bakeTable(project: DiorProject, isCurrent: () => boolean = () => true, budget?: number, living: LivingInk | null = null): Promise<TableScene> {
	const state: AppState = { ...stateOf(project), isOnionSkinEnabled: false, isAnimationMode: false };
	await decodeImages(state.images);
	const shapesByZ = byZ(state.shapes);
	const sortedZs = [...shapesByZ.keys()].sort((a, b) => b - a);
	const standing = plansOf(state, shapesByZ, sortedZs);
	if (!standing.length) throw new Error(NOTHING);
	const splits = standing.map(p => (living ? splitOf(state, shapesByZ.get(p.z) as Shape[], indexOf(p.z)) : null));
	const plans = standing.map((p, i) => { const split = splits[i]; return living && split ? roomFor(p, split, living, state.format?.rect ?? null) : p; });
	// Walking ink over several colours takes a picture more than a still layer: it counts against the same budget.
	const scales = scalesOf(plans, splits.map(s => s?.cost ?? 1), budget);

	const layers: TableLayer[] = [];
	for (const [i, p] of plans.entries()) {
		const ppu = scales[i];
		const W = Math.max(1, Math.round(p.w * ppu)), H = Math.max(1, Math.round(p.h * ppu));
		const from = { state, shapesByZ, sortedZs }, others = sortedZs.map(indexOf).filter(i => i !== indexOf(p.z)), split = splits[i];
		const ink = living && split ? bakeInk(from, p, others, split, living, W, H) : null;
		const index = indexOf(p.z), at = ink ? { index, canvas: ink.outline, sheets: ink.sheets, x: ink.x, y: ink.y, w: ink.w, h: ink.h }
			: { index, canvas: layerCanvas(from, p.z, others, p, W, H), x: p.x, y: p.y, w: p.w, h: p.h };
		layers.push(state.layerPositions ? { ...at, position: positionOf(state.layerPositions, index) } : at);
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
export function release(layers: readonly TableLayer[]): void { for (const l of layers) { drop(l.canvas); if (l.sheets) dropSheets(l.sheets); } }

/** The box of a layer comes from its strokes, erased parts included: cut each bitmap to the ink that is really there, so
 *  the drawing rests on the table and not on an invisible margin. A layer with no ink left is dropped. */
function trimEmpty(layers: TableLayer[]): void {
	for (let i = layers.length - 1; i >= 0; i--) {
		const l = layers[i], W = l.canvas.width, H = l.canvas.height;
		if (l.sheets) continue;      // cut already, all its poses alike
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
