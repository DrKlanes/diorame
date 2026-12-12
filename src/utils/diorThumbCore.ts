import { dataUrlToBlob } from './dataUrl';

// Gallery (v3.27.0): what a .dior's card needs, read from the file without touching the app. Runs in the gallery worker
// (workers/diorThumb.worker.ts); the same function runs on the main thread only if the worker cannot start.
// The thumbnail is the one the save embeds (meta.thumbnail, canvas/projectThumbnail.ts: 256 px long side), so it is
// never upscaled: only a larger one is brought down to THUMB_MAX.

export const THUMB_MAX = 400;
// Largest .dior the app opens (and the gallery reads): 50 MB until v3.30.8, 150 MB since, as ten imported pictures can
// pass 50 MB on their own (a photo is ~5 MB as base64 PNG). The file is read and parsed off the main thread.
export const GALLERY_MAX_BYTES = 150 * 1024 * 1024;

export type ThumbOutcome =
	| { kind: 'thumb'; thumb: Blob; shapes: number; projectId: string | null }
	| { kind: 'noThumb'; shapes: number; projectId: string | null }
	| { kind: 'big' }
	| { kind: 'read' };

async function encode(canvas: OffscreenCanvas): Promise<Blob> {
	try {
		const webp = await canvas.convertToBlob({ type: 'image/webp', quality: 0.85 });
		if (webp.type === 'image/webp') return webp;
	} catch { /* falls to JPEG */ }
	return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
}

async function fit(blob: Blob): Promise<Blob> {
	if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function') return blob;
	const bmp = await createImageBitmap(blob);
	const long = Math.max(bmp.width, bmp.height);
	if (long <= THUMB_MAX) { bmp.close(); return blob; }
	const k = THUMB_MAX / long;
	const canvas = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
	const ctx = canvas.getContext('2d');
	if (!ctx) { bmp.close(); return blob; }
	ctx.imageSmoothingQuality = 'high';
	ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
	bmp.close();
	return encode(canvas);
}

export async function readDiorThumb(file: File): Promise<ThumbOutcome> {
	if (file.size > GALLERY_MAX_BYTES) return { kind: 'big' };
	let json: { shapes?: unknown; meta?: { thumbnail?: unknown; projectId?: unknown } };
	try {
		json = JSON.parse(await file.text());
	} catch {
		return { kind: 'read' };
	}
	if (!json || typeof json !== 'object' || !Array.isArray(json.shapes)) return { kind: 'read' };
	const shapes = json.shapes.length;
	const projectId = typeof json.meta?.projectId === 'string' ? json.meta.projectId : null;
	const embedded = dataUrlToBlob(json.meta?.thumbnail);
	if (!embedded) return { kind: 'noThumb', shapes, projectId };
	try {
		return { kind: 'thumb', thumb: await fit(embedded), shapes, projectId };
	} catch {
		return { kind: 'thumb', thumb: embedded, shapes, projectId };
	}
}
