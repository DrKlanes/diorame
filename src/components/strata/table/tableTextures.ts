// A layer as TWO pictures: the colour, opaque, its ink spread beyond its edge, and the transparency apart. In one transparent
// PNG the empty pixels are black and filtering lets that into the edge (a dark halo), and Apple's viewer premultiplies or
// not depending on the version. Apart, there is nothing to interpret.
import type { TableLayer, TableScene } from './bakeTable';
import type { InkSheets, Tint } from './inkSheets';
import { channelOf } from './inkSplit';
import { grungePlace } from './tableFx';
import { INK_POSES } from './tableInk';
import { canvasOf, drop, spreadOf } from './tablePixels';

/** alpha null: the layer covers its whole rectangle. dirt: the grunge's poses, each one the opacity of a coat of black.
 *  ink: the layer's ink walks (inkSheets.ts) and its outlines are in `packs`; `color` is then that of what stays still, a picture or a tint; null, nothing does. */
export type LayerFiles = { color: Blob | Tint | null; alpha: Blob | null; dirt: Blob[]; ink?: { packs: Blob[]; tint: Tint } };
export type Weather = { picture: HTMLCanvasElement; level: number } | null;
export const POSES = 3;   // different grunges a file carries; the page itself makes a new one each time

export const blobOf = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no memory for a texture'))), type, q));
/** The opacity of a picture as a grey one. */
export function greyOf(src: HTMLCanvasElement): HTMLCanvasElement {
	const c = canvasOf(src.width, src.height), img = src.getContext('2d')!.getImageData(0, 0, c.width, c.height), d = img.data;
	for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = d[i + 3]; d[i + 3] = 255; }
	c.getContext('2d')!.putImageData(img, 0, 0);
	return c;
}

export async function filesOf(layer: TableLayer, box: TableScene['box'], grunge: Weather): Promise<LayerFiles> {
	if (layer.sheets) return inkFilesOf(layer, layer.sheets, box, grunge);
	const src = layer.canvas, W = src.width, H = src.height, color = spreadOf(src);
	const mask = greyOf(src), d = mask.getContext('2d')!.getImageData(0, 0, W, H).data;
	let solid = true;
	for (let i = 0; solid && i < d.length; i += 4) solid = d[i] >= 250;
	const out = { color: await blobOf(color, 'image/jpeg', 0.93), alpha: solid ? null : await blobOf(mask, 'image/png'), dirt: grunge ? await dirtOf(layer, box, W, H, read => stillRoom(read, color, mask, grunge.level), grunge) : [] };
	drop(color); drop(mask);
	return out;
}

/** Any small picture with transparency as the same pair of files. */
export async function pairOf(img: HTMLImageElement): Promise<{ color: Blob; alpha: Blob }> {
	const src = canvasOf(img.naturalWidth, img.naturalHeight); src.getContext('2d')!.drawImage(img, 0, 0);
	const f = await filesOf({ index: 0, canvas: src, x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }, null);
	drop(src); return { color: f.color as Blob, alpha: f.alpha! };
}

/** The grunge apart from the ink, so an iPad can change it: how much black each point needs to end up where the canvas's
 *  «overlay» takes it. Its few light specks are left out (nine tenths of the picture darken). Half the size is plenty. */
async function dirtOf(layer: TableLayer, box: TableScene['box'], w: number, h: number, roomOf: (read: (c: HTMLCanvasElement) => Uint8ClampedArray) => Float32Array, g: NonNullable<Weather>): Promise<Blob[]> {
	const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), read = (paint: (x: CanvasRenderingContext2D) => void) => {
		const x = canvasOf(W, H).getContext('2d', { willReadFrequently: true })!; paint(x); const { data } = x.getImageData(0, 0, W, H); drop(x.canvas); return data;
	};
	const room = roomOf(c => read(x => x.drawImage(c, 0, 0, W, H)));
	const u = W / layer.w, v = H / layer.h, out: Blob[] = [];
	for (let pose = 0; pose < POSES; pose++) {
		const s = read(x => { x.setTransform(u, 0, 0, v, -layer.x * u, -layer.y * v); x.transform(...grungePlace(box, g.picture, layer.index, pose)); x.drawImage(g.picture, -g.picture.width / 2, -g.picture.height / 2); });
		const c = canvasOf(W, H), x = c.getContext('2d')!, img = x.createImageData(W, H);
		for (let i = 0; i < room.length; i++) { img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = room[i] * Math.max(0, 1 - s[i * 4] / 127.5); img.data[i * 4 + 3] = 255; }
		x.putImageData(img, 0, 0);
		out.push(await blobOf(c, 'image/jpeg', 0.85)); drop(c);
	}
	return out;
}

/** The most black each point takes: on a light colour the canvas's «overlay» darkens less. */
const takes = (b: number) => (b < 0.5 ? 1 : (1 - b) / b);
function stillRoom(read: (c: HTMLCanvasElement) => Uint8ClampedArray, color: HTMLCanvasElement, mask: HTMLCanvasElement, level: number): Float32Array {
	const ink = read(color), a = read(mask), room = new Float32Array(ink.length / 4);
	for (let i = 0; i < room.length; i++) room[i] = a[i * 4] * level * takes((ink[i * 4] + ink[i * 4 + 1] + ink[i * 4 + 2]) / 765);
	return room;
}
/** Of all the poses, the least: the coat never dirties what the ink leaves bare on its way. */
function inkRoom(read: (c: HTMLCanvasElement) => Uint8ClampedArray, { packs, still, ink }: InkSheets, level: number): Float32Array {
	const outlines = packs.map(read), light = (d: ArrayLike<number>, i = 0) => (d[i] + d[i + 1] + d[i + 2]) / 765, over = light(ink);
	const pixels = still instanceof HTMLCanvasElement ? read(still) : null, flat = still && !pixels ? light(still as Tint) : 0;
	const rest = channelOf(INK_POSES), room = new Float32Array(outlines[0].length / 4).fill(Infinity);
	for (let pose = 0; pose < INK_POSES; pose++) {
		const { pack, channel } = channelOf(pose);
		for (let i = 0, j = 0; i < room.length; i++, j += 4) {
			const m = outlines[pack][j + channel] / 255, s = (1 - m) * outlines[rest.pack][j + rest.channel] / 255, a = m + s;
			room[i] = Math.min(room[i], a ? a * 255 * level * takes((m * over + s * (pixels ? light(pixels, j) : flat)) / a) : 0);
		}
	}
	return room;
}
async function inkFilesOf(layer: TableLayer, sheets: InkSheets, box: TableScene['box'], grunge: Weather): Promise<LayerFiles> {
	const { packs, still, ink } = sheets, { width, height } = packs[0];
	return {
		color: still instanceof HTMLCanvasElement ? await blobOf(still, 'image/jpeg', 0.93) : still, alpha: null,
		dirt: grunge ? await dirtOf(layer, box, width, height, read => inkRoom(read, sheets, grunge.level), grunge) : [],
		ink: { packs: await Promise.all(packs.map(p => blobOf(p, 'image/png'))), tint: ink },
	};
}
