// A layer as TWO pictures: the colour, opaque, its ink spread beyond its edge, and the transparency apart. In one transparent
// PNG the empty pixels are black and filtering lets that into the edge (a dark halo), and Apple's viewer premultiplies or
// not depending on the version. Apart, there is nothing to interpret.
import { drop, type TableLayer, type TableScene } from './bakeTable';
import { grungePlace } from './tableFx';

/** alpha null: the layer covers its whole rectangle. dirt: the grunge's poses, each one the opacity of a coat of black. */
export type LayerFiles = { color: Blob; alpha: Blob | null; dirt: Blob[] };
export type Weather = { picture: HTMLCanvasElement; level: number } | null;
export const POSES = 3;   // different grunges a file carries; the page itself makes a new one each time

const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
export const blobOf = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no memory for a texture'))), type, q));
/** The opacity of a picture as a grey one. */
export function greyOf(src: HTMLCanvasElement): HTMLCanvasElement {
	const c = canvasOf(src.width, src.height), img = src.getContext('2d')!.getImageData(0, 0, c.width, c.height), d = img.data;
	for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = d[i + 3]; d[i + 3] = 255; }
	c.getContext('2d')!.putImageData(img, 0, 0);
	return c;
}

export async function filesOf(layer: TableLayer, box: TableScene['box'], grunge: Weather): Promise<LayerFiles> {
	const src = layer.canvas, W = src.width, H = src.height;
	// The ink spread outwards: under the drawing go smaller and smaller copies of itself, each made nearly solid.
	const color = canvasOf(W, H), c = color.getContext('2d')!;
	c.drawImage(src, 0, 0);
	c.globalCompositeOperation = 'destination-over';
	for (let i = 0; i < 5; i++) c.drawImage(i ? color : src, 0, 0);   // a fade keeps its own ink, only solid
	let prev = src;
	for (let f = 2; f <= 256 && Math.min(W, H) / f >= 1; f *= 2) {
		const small = canvasOf(Math.round(W / f), Math.round(H / f)), x = small.getContext('2d')!;
		x.imageSmoothingQuality = 'high';
		x.drawImage(prev, 0, 0, small.width, small.height);
		for (let i = 0; i < 3; i++) { const twin = canvasOf(small.width, small.height); twin.getContext('2d')!.drawImage(small, 0, 0); x.drawImage(twin, 0, 0); drop(twin); }
		c.drawImage(small, 0, 0, W, H);
		if (prev !== src) drop(prev);
		prev = small;
	}
	if (prev !== src) drop(prev);
	c.fillStyle = '#404040';
	c.fillRect(0, 0, W, H);

	const mask = greyOf(src), d = mask.getContext('2d')!.getImageData(0, 0, W, H).data;
	let solid = true;
	for (let i = 0; solid && i < d.length; i += 4) solid = d[i] >= 250;
	const out = { color: await blobOf(color, 'image/jpeg', 0.93), alpha: solid ? null : await blobOf(mask, 'image/png'), dirt: grunge ? await dirtOf(layer, box, color, mask, grunge) : [] };
	drop(color); drop(mask);
	return out;
}

/** Any small picture with transparency as the same pair of files. */
export async function pairOf(img: HTMLImageElement): Promise<{ color: Blob; alpha: Blob }> {
	const src = canvasOf(img.naturalWidth, img.naturalHeight); src.getContext('2d')!.drawImage(img, 0, 0);
	const f = await filesOf({ index: 0, canvas: src, x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }, null);
	drop(src); return { color: f.color, alpha: f.alpha! };
}

/** The grunge apart from the ink, so an iPad can change it: how much black each point needs to end up where the canvas's
 *  «overlay» takes it. Its few light specks are left out (nine tenths of the picture darken). Half the size is plenty. */
async function dirtOf(layer: TableLayer, box: TableScene['box'], color: HTMLCanvasElement, mask: HTMLCanvasElement, g: NonNullable<Weather>): Promise<Blob[]> {
	const W = Math.max(1, color.width >> 1), H = Math.max(1, color.height >> 1), read = (paint: (x: CanvasRenderingContext2D) => void) => {
		const x = canvasOf(W, H).getContext('2d', { willReadFrequently: true })!; paint(x); const { data } = x.getImageData(0, 0, W, H); drop(x.canvas); return data;
	};
	const ink = read(x => x.drawImage(color, 0, 0, W, H)), a = read(x => x.drawImage(mask, 0, 0, W, H)), room = new Float32Array(W * H);
	for (let i = 0; i < room.length; i++) {
		const b = (ink[i * 4] + ink[i * 4 + 1] + ink[i * 4 + 2]) / 765;
		room[i] = a[i * 4] * g.level * (b < 0.5 ? 1 : (1 - b) / b);
	}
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
