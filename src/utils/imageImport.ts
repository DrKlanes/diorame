// Reading a picture file into an image shape's parts (v3.30.0): pixels down to IMAGE_MAX_SIDE on the long side, stored as
// PNG (keeps the alpha, lossless), and its colours. Loaded on demand by hooks/useImageImport.ts (it carries the pixel work).
import { isOpaque, measureInks, removeBackground } from './imagePixels';
import { IMAGE_MAX_SIDE } from '../constants/imageImport';
import type { ImageAsset } from '../types/strataTypes';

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

/** The picture without its background (imagePixels.removeBackground), or null when it has no clear one. */
export async function pictureWithoutBackground(asset: ImageAsset): Promise<(ImportedPicture & { id: string }) | null> {
	const img = new Image();
	img.src = asset.src;
	await img.decode();
	const canvas = document.createElement('canvas');
	canvas.width = asset.w; canvas.height = asset.h;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.drawImage(img, 0, 0);
	const out = removeBackground(ctx.getImageData(0, 0, asset.w, asset.h).data, asset.w, asset.h);
	if (!out) return null;
	ctx.putImageData(new ImageData(out, asset.w, asset.h), 0, 0);
	return { id: newImageId(), ...pictureOf(canvas, out) };
}
