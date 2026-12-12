// Reading a picture file into an image shape's parts (v3.30.0): pixels down to IMAGE_MAX_SIDE on the long side, stored as
// PNG (keeps the alpha, lossless), and its colours. Loaded on demand by hooks/useImageImport.ts (it carries the pixel work).
import { cropCorners, cutBackground, findBackground, isOpaque, measureInks, visibleBox, type Background, type Rect } from './imagePixels';
import { IMAGE_MAX_SIDE } from '../constants/imageImport';
import type { ImageAsset, Point } from '../types/strataTypes';

export type ImportedPicture = { asset: ImageAsset; inks: [string, number][]; opaque: boolean };

const newImageId = () => 'img-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 0x7fffffff).toString(36);

function decodeFile(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
	if (typeof createImageBitmap === 'function') return createImageBitmap(file);
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(file);
		const img = new Image();
		img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
		img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
		img.src = url;
	});
}

function pictureOf(canvas: HTMLCanvasElement, data: Uint8ClampedArray): ImportedPicture {
	return {
		asset: { src: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height },
		inks: measureInks(data),
		opaque: isOpaque(data),
	};
}

/** The file as a picture ready for ADD_IMAGE, or null if the browser cannot decode it. */
export async function readPictureFile(file: File): Promise<(ImportedPicture & { id: string }) | null> {
	let src: CanvasImageSource & { width: number; height: number };
	try { src = await decodeFile(file); } catch { return null; }
	const k = Math.min(1, IMAGE_MAX_SIDE / Math.max(src.width, src.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(src.width * k));
	canvas.height = Math.max(1, Math.round(src.height * k));
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
	if ('close' in src && typeof src.close === 'function') src.close();
	const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
	return { id: newImageId(), ...pictureOf(canvas, data) };
}

// Each cut picture remembers the picture it was cut from and which part of it it shows, for this session (the source
// stays in AppState.images until a new or loaded drawing), so a second pass starts again from the original pixels.
const cutFrom = new Map<string, { id: string; rect: Rect; settings: CutSettings }>();

/** What the background panel works on: the original pixels of a picture, full size and a small copy for the preview. */
export type CutSource = {
	id: string; w: number; h: number; data: Uint8ClampedArray;
	/** the part of the source the shape shows now */
	rect: Rect;
	bg: Background | null;
	/** the settings of the cut the shape shows, to start the panel from */
	settings: CutSettings | null;
	small: { data: Uint8ClampedArray; w: number; h: number; bg: Background | null };
};

/** Long side of the preview's working copy (px): a cut of it runs between slider moves. */
const PREVIEW_SIDE = 420;

async function pixelsOf(asset: ImageAsset, side: number): Promise<{ data: Uint8ClampedArray; w: number; h: number }> {
	const img = new Image();
	img.src = asset.src;
	await img.decode();
	const k = Math.min(1, side / Math.max(asset.w, asset.h));
	const w = Math.max(1, Math.round(asset.w * k)), h = Math.max(1, Math.round(asset.h * k));
	const canvas = document.createElement('canvas');
	canvas.width = w; canvas.height = h;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(img, 0, 0, w, h);
	return { data: ctx.getImageData(0, 0, w, h).data, w, h };
}

/** The source of the shape's picture: its original if it was cut in this session, else the picture itself. */
export async function cutSourceOf(imageId: string, images: Readonly<Record<string, ImageAsset>>): Promise<CutSource | null> {
	const from = cutFrom.get(imageId);
	const id = from && images[from.id] ? from.id : imageId;
	const asset = images[id];
	if (!asset) return null;
	const full = await pixelsOf(asset, Infinity);
	const small = await pixelsOf(asset, PREVIEW_SIDE);
	return {
		id, w: full.w, h: full.h, data: full.data,
		rect: id === imageId ? { x: 0, y: 0, w: full.w, h: full.h } : from!.rect,
		bg: findBackground(full.data, full.w, full.h),
		settings: id === imageId ? null : from!.settings,
		small: { ...small, bg: findBackground(small.data, small.w, small.h) },
	};
}

/** Crumb size of the panel's slider (0–1) in pixels of a picture w × h: up to 0.2 % of it, finer at the low end. */
export const crumbPixels = (amount: number, w: number, h: number) => Math.round(amount * amount * .002 * w * h);

export type CutSettings = { tolerance: number | null; holes: boolean; crumbs: number; trim: boolean; edges: readonly boolean[] };

/** The panel's preview: the small copy cut with these settings (and trimmed), as ImageData. */
export function previewCut(src: CutSource, s: CutSettings): ImageData {
	const { data, w, h, bg } = src.small;
	// The small copy's own background colour, at the full picture's tolerance.
	const out = cutBackground(data, w, h, bg, { tolerance: bg ? s.tolerance : null, holes: s.holes, crumbs: crumbPixels(s.crumbs, w, h), edges: s.edges });
	const box = s.trim ? visibleBox(out, w, h) : null;
	if (!box) return new ImageData(out, w, h);
	const cut = new Uint8ClampedArray(box.w * box.h * 4);
	for (let y = 0; y < box.h; y++) cut.set(out.subarray(((box.y + y) * w + box.x) * 4, ((box.y + y) * w + box.x + box.w) * 4), y * box.w * 4);
	return new ImageData(cut, box.w, box.h);
}

/**
 * The panel's settled preview: the full picture cut (what «Apply» gives: at the small copy's size a thin outline can
 * close a gap the full picture leaves open), trimmed, drawn down to the preview's size.
 */
export function previewCutFull(src: CutSource, s: CutSettings): HTMLCanvasElement {
	const out = cutBackground(src.data, src.w, src.h, src.bg, { tolerance: src.bg ? s.tolerance : null, holes: s.holes, crumbs: crumbPixels(s.crumbs, src.w, src.h), edges: s.edges });
	const box = (s.trim ? visibleBox(out, src.w, src.h) : null) ?? { x: 0, y: 0, w: src.w, h: src.h };
	const full = document.createElement('canvas');
	full.width = src.w; full.height = src.h;
	full.getContext('2d')!.putImageData(new ImageData(out, src.w, src.h), 0, 0);
	const k = Math.min(1, PREVIEW_SIDE / Math.max(box.w, box.h));
	const c = document.createElement('canvas');
	c.width = Math.max(1, Math.round(box.w * k)); c.height = Math.max(1, Math.round(box.h * k));
	const ctx = c.getContext('2d')!;
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(full, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height);
	return c;
}

/**
 * The full-size cut, ready for REPLACE_IMAGE: a new picture (the source stays, so undo brings it back), its colours and,
 * when trimmed or when the shape showed another part of the source, the shape's new corners.
 */
export function finishCut(src: CutSource, s: CutSettings, corners: readonly Point[]): (ImportedPicture & { id: string; points: Point[] }) | null {
	const out = cutBackground(src.data, src.w, src.h, src.bg, { tolerance: src.bg ? s.tolerance : null, holes: s.holes, crumbs: crumbPixels(s.crumbs, src.w, src.h), edges: s.edges });
	const full = { x: 0, y: 0, w: src.w, h: src.h };
	const box = (s.trim ? visibleBox(out, src.w, src.h) : null) ?? full;
	const canvas = document.createElement('canvas');
	canvas.width = box.w; canvas.height = box.h;
	const ctx = canvas.getContext('2d')!;
	ctx.putImageData(new ImageData(out, src.w, src.h), -box.x, -box.y);
	const data = box === full ? out : ctx.getImageData(0, 0, box.w, box.h).data;
	const id = newImageId();
	cutFrom.set(id, { id: src.id, rect: box, settings: s });
	return { id, ...pictureOf(canvas, data), points: cropCorners(corners, src.rect, box) };
}
