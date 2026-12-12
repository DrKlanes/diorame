// PSD as layers (v3.30.9): each visible top-level layer or group of the PSD becomes one picture, in register with the
// others (same document, same scale). Runs in workers/psdRead.worker.ts (on the main thread only if the worker cannot
// start). ag-psd reads the structure first and decodes one layer's pixels at a time (its README, «Use in production»):
// every size is checked before decoding, so a hostile or huge file is refused instead of exhausting memory.
// Kept: hidden layers, opacity × fill, pixel masks, clipping masks, and inside a group the blend modes Canvas 2D has.
// Lost: layer styles (effects), adjustment layers, vector masks, smart filters; text and smart objects come as pixels.
import { initializeCanvas, readPsd, getLayerImageData, getLayerMaskImageData, type BlendMode, type Layer, type PixelData } from 'ag-psd';
import { IMAGE_MAX_SIDE } from '../constants/imageImport';
import { MAX_LAYERS } from '../constants/layers';

/** A part's box is in the scaled document's pixels (long side ≤ IMAGE_MAX_SIDE). */
export type PsdPart = { name: string; png: Blob; x: number; y: number; w: number; h: number };
export type PsdLost = { effects: boolean; adjustments: boolean; blend: boolean };
export type PsdOutcome =
	| { kind: 'ok'; width: number; height: number; parts: PsdPart[]; lost: PsdLost }
	| { kind: 'tooMany'; count: number }
	/** `count`: its top-level layers, when the structure could be read (so the warning can also say «more than 10»). */
	| { kind: 'tooBig'; count?: number }
	| { kind: 'empty' }
	| { kind: 'read' };

/** Largest bitmap decoded at once (pixels): 64 MP = 256 MB at 8 bits. */
const MAX_BITMAP = 64e6;
const MAX_SIDE = 30000;

const BLEND: Partial<Record<BlendMode, GlobalCompositeOperation>> = {
	'pass through': 'source-over', normal: 'source-over', multiply: 'multiply', screen: 'screen', overlay: 'overlay',
	darken: 'darken', lighten: 'lighten', 'color dodge': 'color-dodge', 'color burn': 'color-burn', 'hard light': 'hard-light',
	'soft light': 'soft-light', difference: 'difference', exclusion: 'exclusion', hue: 'hue', saturation: 'saturation',
	color: 'color', luminosity: 'luminosity', 'linear dodge': 'lighter',
};

class TooBig extends Error {}

type Ctx = { scale: number; w: number; h: number; lost: PsdLost };
type Canvas = OffscreenCanvas;
type C2D = OffscreenCanvasRenderingContext2D;

const canvasOf = (w: number, h: number): [Canvas, C2D] => {
	const c = new OffscreenCanvas(Math.max(1, w), Math.max(1, h));
	return [c, c.getContext('2d') as C2D];
};

const area = (l: { left?: number; top?: number; right?: number; bottom?: number }) =>
	Math.max(0, (l.right ?? 0) - (l.left ?? 0)) * Math.max(0, (l.bottom ?? 0) - (l.top ?? 0));

/** 16- and 32-bit documents come as wider arrays: down to 8 bits (32-bit is linear light: back to sRGB-ish gamma). */
function to8(px: PixelData): Uint8ClampedArray {
	const d = px.data;
	if (d instanceof Uint8ClampedArray) return d;
	if (d instanceof Uint8Array) return new Uint8ClampedArray(d.buffer, d.byteOffset, d.length);
	const out = new Uint8ClampedArray(d.length);
	if (d instanceof Uint16Array) { for (let i = 0; i < d.length; i++) out[i] = d[i] >> 8; return out; }
	for (let i = 0; i < d.length; i++) out[i] = (i & 3) === 3 ? d[i] * 255 : Math.pow(Math.max(0, d[i]), 1 / 2.2) * 255;
	return out;
}

const isGroup = (l: Layer) => Array.isArray(l.children);
const hasEffects = (l: Layer) => !!l.effects && !l.effects.disabled && Object.entries(l.effects).some(([k, v]) => k !== 'disabled' && k !== 'scale' && v != null);

/** A pixel layer on a document-size canvas, its pixel mask applied; its own opacity and blend are the caller's. */
function pixelLayer(layer: Layer, ctx: Ctx): Canvas | null {
	if (layer.adjustment) { ctx.lost.adjustments = true; return null; }
	if (hasEffects(layer)) ctx.lost.effects = true;
	if (layer.vectorMask) ctx.lost.effects = true;
	const w = (layer.right ?? 0) - (layer.left ?? 0), h = (layer.bottom ?? 0) - (layer.top ?? 0);
	if (w <= 0 || h <= 0) return null;
	if (w * h > MAX_BITMAP) throw new TooBig();
	const px = getLayerImageData(layer);
	if (!px) return null;
	const data = to8(px);
	const mask = layer.mask;
	if (mask && !mask.disabled && area(mask) > 0) {
		if (area(mask) > MAX_BITMAP) throw new TooBig();
		const mp = getLayerMaskImageData(layer);
		const md = mp ? to8(mp) : null;
		const ml = mask.left ?? 0, mt = mask.top ?? 0, mw = (mask.right ?? 0) - ml, mh = (mask.bottom ?? 0) - mt;
		const outside = mask.defaultColor ?? 0;
		const lx = layer.left ?? 0, ly = layer.top ?? 0;
		for (let y = 0; y < h; y++) {
			const my = ly + y - mt;
			for (let x = 0; x < w; x++) {
				const mx = lx + x - ml;
				const v = md && mx >= 0 && my >= 0 && mx < mw && my < mh ? md[(my * mw + mx) * 4] : outside;
				const i = (y * w + x) * 4 + 3;
				data[i] = data[i] * v / 255;
			}
		}
	}
	const [src, sctx] = canvasOf(w, h);
	sctx.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
	const [out, octx] = canvasOf(ctx.w, ctx.h);
	octx.imageSmoothingQuality = 'high';
	octx.drawImage(src, (layer.left ?? 0) * ctx.scale, (layer.top ?? 0) * ctx.scale, w * ctx.scale, h * ctx.scale);
	return out;
}

const nodeCanvas = (layer: Layer, ctx: Ctx): Canvas | null => (isGroup(layer) ? listCanvas(layer.children!, ctx) : pixelLayer(layer, ctx));

function drawWith(target: C2D, src: Canvas, layer: Layer, ctx: Ctx) {
	const mode = BLEND[layer.blendMode ?? 'normal'];
	if (!mode) ctx.lost.blend = true;
	target.globalAlpha = (layer.opacity ?? 1) * (isGroup(layer) ? 1 : layer.fillOpacity ?? 1);
	target.globalCompositeOperation = mode ?? 'source-over';
	target.drawImage(src, 0, 0);
	target.globalAlpha = 1;
	target.globalCompositeOperation = 'source-over';
}

/** A base layer and the clipped layers above it: the clipped ones only where the base has pixels. */
function clusterCanvas(base: Layer, clipped: Layer[], ctx: Ctx): Canvas | null {
	const b = nodeCanvas(base, ctx);
	if (!b || !clipped.length) return b;
	const [out, octx] = canvasOf(ctx.w, ctx.h);
	octx.drawImage(b, 0, 0);
	for (const c of clipped) {
		const cc = nodeCanvas(c, ctx);
		if (!cc) continue;
		const cctx = cc.getContext('2d') as C2D;
		cctx.globalCompositeOperation = 'destination-in';
		cctx.drawImage(b, 0, 0);
		drawWith(octx, cc, c, ctx);
	}
	return out;
}

/** Visible layers of one list grouped as [base, clipped above it] (bottom first, as ag-psd lists them). */
function clusters(list: Layer[]): [Layer, Layer[]][] {
	const out: [Layer, Layer[]][] = [];
	for (let i = 0; i < list.length;) {
		const base = list[i++];
		const clipped: Layer[] = [];
		while (i < list.length && list[i].clipping) { if (!list[i].hidden) clipped.push(list[i]); i++; }
		if (!base.hidden) out.push([base, clipped]);
	}
	return out;
}

function listCanvas(list: Layer[], ctx: Ctx): Canvas | null {
	let out: [Canvas, C2D] | null = null;
	for (const [base, clipped] of clusters(list)) {
		const c = clusterCanvas(base, clipped, ctx);
		if (!c) continue;
		out ??= canvasOf(ctx.w, ctx.h);
		drawWith(out[1], c, base, ctx);
	}
	return out?.[0] ?? null;
}

/** The canvas trimmed to its pixels with alpha, or null when nothing shows. */
function trimmed(c: Canvas): { canvas: Canvas; x: number; y: number } | null {
	const { width: w, height: h } = c;
	const d = (c.getContext('2d') as C2D).getImageData(0, 0, w, h).data;
	let x0 = w, y0 = h, x1 = -1, y1 = -1;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
		if (d[(y * w + x) * 4 + 3] === 0) continue;
		if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
	}
	if (x1 < 0) return null;
	const [out, octx] = canvasOf(x1 - x0 + 1, y1 - y0 + 1);
	octx.drawImage(c, -x0, -y0);
	return { canvas: out, x: x0, y: y0 };
}

/**
 * `structureOnly`: a file over the import limit is still read without its pixels, only to count its layers: the
 * warning says it is too big AND, if so, that it has more than 10 (Moisés, 12 dic 2026).
 */
export async function composePsd(buffer: ArrayBuffer, structureOnly = false): Promise<PsdOutcome> {
	// In a worker there is no document: ag-psd makes its bitmaps on OffscreenCanvas.
	initializeCanvas((w, h) => new OffscreenCanvas(w, h) as unknown as HTMLCanvasElement);
	let psd;
	try {
		psd = readPsd(buffer, { useRawData: true, skipLayerImageData: structureOnly, skipCompositeImageData: true, skipThumbnail: true, skipLinkedFilesData: true, useImageData: true });
	} catch { return { kind: 'read' }; }
	const top = clusters(psd.children ?? []);
	const count = top.length;
	if (structureOnly || psd.width > MAX_SIDE || psd.height > MAX_SIDE) return { kind: 'tooBig', count };
	if (count > MAX_LAYERS) return { kind: 'tooMany', count };
	const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(psd.width, psd.height));
	const ctx: Ctx = { scale, w: Math.round(psd.width * scale), h: Math.round(psd.height * scale), lost: { effects: false, adjustments: false, blend: false } };
	const parts: PsdPart[] = [];
	try {
		for (const [base, clipped] of top) {
			const c = clusterCanvas(base, clipped, ctx);
			if (!c) continue;
			// The part keeps its own opacity (a 50 % layer comes in at 50 %); its blend mode does not cross into Diorame.
			const [flat, fctx] = canvasOf(ctx.w, ctx.h);
			fctx.globalAlpha = (base.opacity ?? 1) * (isGroup(base) ? 1 : base.fillOpacity ?? 1);
			fctx.drawImage(c, 0, 0);
			// Multiply is how Diorame lays its layers on the paper already (light mode); any other mode is lost here.
			if (!['source-over', 'multiply'].includes(BLEND[base.blendMode ?? 'normal'] ?? '')) ctx.lost.blend = true;
			const t = trimmed(flat);
			if (!t) continue;
			const png = await t.canvas.convertToBlob({ type: 'image/png' });
			parts.push({ name: base.name || '', png, x: t.x, y: t.y, w: t.canvas.width, h: t.canvas.height });
		}
	} catch (e) {
		return e instanceof TooBig ? { kind: 'tooBig', count } : { kind: 'read' };
	}
	if (!parts.length) return { kind: 'empty' };
	return { kind: 'ok', width: ctx.w, height: ctx.h, parts, lost: ctx.lost };
}
