// Decoded pictures for the imported-image shapes (v3.30.0). The render is synchronous, so a picture is decoded once,
// ahead of time, and painted only once ready: until then its shape paints nothing. Each decode that lands fires
// IMAGE_DECODED_EVENT, which wakes DRAW's idle-skip (canvas/idleGuard.ts) so the picture appears without waiting for input.
import { IMAGE_MAX_SIDE } from '../constants/imageImport';
import type { ImageAsset } from '../types/strataTypes';

export const IMAGE_DECODED_EVENT = 'diorame:image-decoded';

type Entry = { src: string; img: HTMLImageElement; ready: boolean; done: Promise<void> };
const cache = new Map<string, Entry>();

function entryFor(id: string, asset: ImageAsset): Entry {
	const old = cache.get(id);
	if (old && old.src === asset.src) return old;
	const img = new Image();
	const entry: Entry = { src: asset.src, img, ready: false, done: Promise.resolve() };
	entry.done = new Promise<void>(resolve => {
		img.onload = () => {
			// Its real size, known before its pixels are: a file can hold a picture of a few KB that takes gigabytes decoded. The
			// app never writes one past IMAGE_MAX_SIDE; that one is not decoded and its shape paints nothing (v3.31.50).
			if (Math.max(img.naturalWidth, img.naturalHeight) > IMAGE_MAX_SIDE) { resolve(); return; }
			const finish = () => {
				entry.ready = true;
				if (typeof window !== 'undefined') window.dispatchEvent(new Event(IMAGE_DECODED_EVENT));
				resolve();
			};
			img.decode ? img.decode().then(finish, finish) : finish();
		};
		img.onerror = () => resolve();
	});
	img.src = asset.src;
	cache.set(id, entry);
	return entry;
}

/** The decoded picture, or null while it decodes (the call starts the decode). */
export function decodedImage(id: string, asset: ImageAsset | undefined): HTMLImageElement | null {
	if (!asset) return null;
	const e = entryFor(id, asset);
	return e.ready ? e.img : null;
}

/** A picture already decoded, by id alone (painters with no access to the state: the gizmo box, the ink scan). */
export function readyImage(id: string): HTMLImageElement | null {
	const e = cache.get(id);
	return e?.ready ? e.img : null;
}

/** Waits until every picture of the map is decoded (or failed): for renders that cannot wait a frame (dior-render). */
export function decodeImages(images: Readonly<Record<string, ImageAsset>> | undefined): Promise<void> {
	if (!images) return Promise.resolve();
	return Promise.all(Object.entries(images).map(([id, a]) => entryFor(id, a).done)).then(() => undefined);
}

/** Forgets the pictures no map uses any more (a new or loaded project): their decoded pixels are the heavy part. */
export function pruneDecodedImages(keep: Readonly<Record<string, ImageAsset>>): void {
	for (const id of [...cache.keys()]) if (!keep[id]) cache.delete(id);
}
