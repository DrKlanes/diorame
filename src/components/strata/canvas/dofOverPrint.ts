import { applyDoFBlur } from './postProcessing';

// DoF over Super Riso (docs/dof-over-super-riso-proposal.md option A, Moisés's GO). Behind ?dofprint=1 in v3.29.11; the
// default with Super Riso since v3.29.13 (approved by Moisés on PC). ?dofprint=0 brings back the old order (DoF under
// the print) to compare them.
//
// The per-layer DoF blurs each layer before Super Riso prints the frame, and the print flattens the blur. Here, with
// Super Riso on, the layers are composed SHARP and each one adds its silhouette to the mask of its blur level (three
// levels of the per-layer radius, painter's order, so every pixel belongs to the layer that is seen there). After
// the print, every level blurs the printed frame and lays it back through its softened mask: the sheet is
// photographed out of focus, paper and toner included. Without Super Riso (or with ?dofprint=0) nothing here runs.

const ENABLED = !(typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('dofprint') === '0');
export const dofOverPrintEnabled = (): boolean => ENABLED;

const LEVELS = 3;
const MASK_DIV = 2;   // masks at half resolution: they are softened anyway

type Pool = { w: number; h: number; masks: HTMLCanvasElement[]; soft: HTMLCanvasElement; blur: HTMLCanvasElement };
const pools: Pool[] = [];   // live and export sizes interleave: keep the last two

function canvas(w: number, h: number): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = w; c.height = h;
	return c;
}

function poolFor(w: number, h: number): Pool {
	let p = pools.find(q => q.w === w && q.h === h);
	if (p) return p;
	const mw = Math.max(1, Math.ceil(w / MASK_DIV)), mh = Math.max(1, Math.ceil(h / MASK_DIV));
	p = { w, h, masks: Array.from({ length: LEVELS }, () => canvas(mw, mh)), soft: canvas(mw, mh), blur: canvas(w, h) };
	pools.unshift(p);
	if (pools.length > 2) pools.pop();
	return p;
}

export type DofPrintFrame = { pool: Pool; rmax: number; used: boolean[] };

/** Starts a frame: clears the masks. `rmax` is the DoF's cap in device px (30 · dof · S). */
export function beginDofOverPrint(w: number, h: number, rmax: number): DofPrintFrame {
	const pool = poolFor(Math.floor(w), Math.floor(h));
	for (const m of pool.masks) m.getContext('2d')!.clearRect(0, 0, m.width, m.height);
	return { pool, rmax, used: new Array(LEVELS).fill(false) };
}

/** 0 = sharp, 1..LEVELS = the nearest blur level of radius `r`. */
const levelOf = (f: DofPrintFrame, r: number): number => (r < 0.5 || f.rmax <= 0 ? 0 : Math.max(0, Math.min(LEVELS, Math.round(r / f.rmax * LEVELS))));

/** A layer composed sharp: it hides what is behind it in every mask and adds itself to its level's. */
export function addDofLayer(f: DofPrintFrame, layer: HTMLCanvasElement, r: number): void {
	const lv = levelOf(f, r);
	f.pool.masks.forEach((m, i) => {
		if (!f.used[i] && i !== lv - 1) return;
		const ctx = m.getContext('2d')!;
		ctx.globalCompositeOperation = i === lv - 1 ? 'source-over' : 'destination-out';
		ctx.drawImage(layer, 0, 0, m.width, m.height);
		ctx.globalCompositeOperation = 'source-over';
		if (i === lv - 1) f.used[i] = true;
	});
}

/** After the print: each used level blurs the frame and lays it back through its softened mask. */
export function applyDofOverPrint(offCtx: CanvasRenderingContext2D, offCanvas: HTMLCanvasElement, f: DofPrintFrame): void {
	const { blur, soft, masks } = f.pool;
	const bctx = blur.getContext('2d')!, sctx = soft.getContext('2d')!;
	offCtx.save();
	offCtx.setTransform(1, 0, 0, 1, 0, 0);
	offCtx.globalAlpha = 1;
	offCtx.globalCompositeOperation = 'source-over';
	masks.forEach((m, i) => {
		if (!f.used[i]) return;
		const r = f.rmax * (i + 1) / LEVELS;
		bctx.clearRect(0, 0, blur.width, blur.height);
		applyDoFBlur(bctx, offCanvas, r);
		sctx.clearRect(0, 0, soft.width, soft.height);
		applyDoFBlur(sctx, m, r / (2 * MASK_DIV));
		bctx.globalCompositeOperation = 'destination-in';
		bctx.drawImage(soft, 0, 0, blur.width, blur.height);
		bctx.globalCompositeOperation = 'source-over';
		offCtx.drawImage(blur, 0, 0);
	});
	offCtx.restore();
}
