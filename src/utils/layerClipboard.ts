import { createStore, del, get, promisifyRequest, set } from 'idb-keyval';
import type { AppState, ImageAsset, Shape } from '../types/strataTypes';
import type { LayerBrush } from './layerBrush';

// The last layer copied in Diorame, whole: other apps get an SVG or a picture of it, which do not carry its strokes. A paste
// is known to be ours by what comes back from the clipboard, the same SVG or the same picture, so nothing is added to what
// the other apps get, and an SVG edited elsewhere comes in edited. Kept in memory and in a store of its own (another tab, a
// reload); neither the drawing nor the autosave know about it.

/** What a picture looks like, coarsely: the clipboard hands it back encoded again, and a pixel or two may differ. */
export type PictureMark = { w: number; h: number; cells: number[] };

export type CopiedLayer = {
	v: 1;
	/** When it was copied (Date.now() ms). */
	at: number;
	/** What was left in the clipboard. */
	as: { svg: string } | { picture: PictureMark };
	shapes: Shape[];
	images: Record<string, ImageAsset>;
	brush?: LayerBrush;
	renderMode: AppState['paletteMode'];
	gradParams: AppState['layerGradParams'][number];
};

const CELLS = 48;
/** Levels (0 to 255) a cell may differ in and still be the same picture. */
const TOLERANCE = 3;

export function markOf(data: Uint8ClampedArray, w: number, h: number): PictureMark {
	const sums = new Float64Array(CELLS * CELLS * 4), counts = new Uint32Array(CELLS * CELLS);
	for (let y = 0, i = 0; y < h; y++) {
		const row = Math.floor(y * CELLS / h) * CELLS;
		for (let x = 0; x < w; x++, i += 4) {
			const cell = row + Math.floor(x * CELLS / w), a = data[i + 3];
			counts[cell]++;
			if (!a) continue;
			// By its opacity: the colour of what is nearly transparent does not survive being encoded again.
			for (let c = 0; c < 3; c++) sums[cell * 4 + c] += data[i + c] * a / 255;
			sums[cell * 4 + 3] += a;
		}
	}
	return { w, h, cells: Array.from(sums, (v, i) => Math.round(v / Math.max(1, counts[i >> 2]))) };
}

export const sameMark = (a: PictureMark, b: PictureMark): boolean =>
	a.w === b.w && a.h === b.h && a.cells.every((v, i) => Math.abs(v - b.cells[i]) <= TOLERANCE);

export function pictureMark(source: CanvasImageSource, w: number, h: number): PictureMark {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	ctx.drawImage(source, 0, 0);
	const mark = markOf(ctx.getImageData(0, 0, w, h).data, w, h);
	canvas.width = canvas.height = 0;
	return mark;
}

/** The pictures some shape of the list shows. */
export const picturesOf = (shapes: readonly Shape[], images: Readonly<Record<string, ImageAsset>>): Record<string, ImageAsset> =>
	Object.fromEntries(shapes.flatMap(s => (s.image && images[s.image.id] ? [[s.image.id, images[s.image.id]]] : [])));

const slot = createStore('diorame-clipboard', 'layer');
const KEY = 'copied';
let here: CopiedLayer | null = null;

/** The copy of a slow layer takes a while to reach the clipboard: what is pasted meanwhile is that layer, not what was there before. */
let underWay: Promise<CopiedLayer | null> | null = null;
export const copyUnderWay = () => underWay;
export function setCopyUnderWay(copy: Promise<CopiedLayer | null>): void {
	underWay = copy;
	void copy.finally(() => { underWay = null; });
}

/** With less than this left on the disk for Diorame, the layer is not stored: that room is the autosave's. */
const ROOM_LEFT = 200 * 1024 * 1024;
let storing: Promise<void> = Promise.resolve();
async function store(copied: CopiedLayer): Promise<void> {
	const { quota, usage } = await navigator.storage?.estimate?.() ?? {};
	if (quota !== undefined && quota - (usage ?? 0) < ROOM_LEFT) await del(KEY, slot);
	else await set(KEY, copied, slot);
}

export function rememberLayer(copied: CopiedLayer): CopiedLayer {
	here = copied;
	storing = store(copied).catch(() => { /* no storage: it is pasted from memory, in this tab */ });
	return copied;
}

/** Gives its room to a drawing that needs it (utils/autosave.ts); false when there was none to give. In this tab the layer
 *  is still pasted, from memory. */
export async function forgetLayer(): Promise<boolean> {
	await storing;
	try {
		if (!await slot('readonly', s => promisifyRequest(s.count(KEY)))) return false;
		await del(KEY, slot);
		return true;
	} catch { return false; }
}

/** The layer whose copy this is, or null when it comes from elsewhere. Windows writes its own line ends into the text. */
export async function copiedLayer(pasted: { svg: string } | { picture: File }): Promise<CopiedLayer | null> {
	const stored = await get<CopiedLayer>(KEY, slot).catch(() => undefined);
	// The last one first, from this tab or another: the SVG does not say everything (the gradient), and two may leave the same.
	const copies = [here, stored].filter(c => c?.v === 1).sort((a, b) => b!.at - a!.at) as CopiedLayer[];
	if ('svg' in pasted) {
		const svg = pasted.svg.replace(/\r/g, '');
		return copies.find(c => 'svg' in c.as && c.as.svg === svg) ?? null;
	}
	const pictures = copies.filter(c => 'picture' in c.as);
	const image = pictures.length ? await createImageBitmap(pasted.picture).catch(() => null) : null;
	if (!image) return null;
	let mark: PictureMark | undefined;
	const own = pictures.find(({ as }) => 'picture' in as && as.picture.w === image.width && as.picture.h === image.height
		&& sameMark(as.picture, mark ??= pictureMark(image, image.width, image.height)));
	image.close();
	return own ?? null;
}
