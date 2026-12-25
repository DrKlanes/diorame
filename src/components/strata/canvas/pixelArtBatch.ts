import { downscaleForPixelArt, finishPixelArt, quantizePixelArt, upscalePixelArt } from './PixelArtProcessor';
import type { PixelArtOut } from './wholeCells';

// Pixel art of a whole frame without stopping at every layer. Reading a layer back (getImageData) makes the main thread
// wait until the GPU has finished drawing it; done layer by layer, every layer of every frame stops there and the GPU
// never works ahead. Here each layer is only queued for its reduction when it is drawn, and the reads, the colours and
// the per-layer steps that follow (glow, DoF, the blend into the frame) run once all the layers are drawn, in the same
// order as before.
//  · two passes (default): each layer is reduced into its own buffer with the very same draw as before, only read
//    later. Same pixels by construction (tests/pixelArtBatch.test.ts; per-frame hashes: REFERENCE.md, Appendix C).
//  · atlas (?pixelbatch=atlas, off): the layers are reduced by the GPU side by side into one canvas, read with a single
//    getImageData. Faster, but the GPU picks the art pixels then, and it does not always pick the ones the canvas path
//    picks: identical at 3, 4, 5 and 8 px, scattered art pixels of one layer off in 24 of 150 frames at 2 px (measured,
//    RTX 5070 Ti, Chrome 158). Not to be made the default without proving it identical.
// ?pixelbatch=0 turns the batch off (layer by layer).
// Off by default in WebKit (Safari, every iPad / iPhone browser). It keeps one art buffer per visible layer alive
// until the end of the frame, and on Moisés' iPad Pro a CINEMA video through this path came out black (10 picture layers,
// pixel art, ×2) — the canvas-memory exhaustion suspected for the earlier black video (docs/ux-debt.md). There the layer
// by layer path is the fallback when the shader (pixelArtGl.ts) cannot run. ?pixelbatch=1 forces it on.
const MODE = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('pixelbatch') : null;
const isWebKit = () => typeof navigator !== 'undefined' && (/^Apple/.test(navigator.vendor) || /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const ENABLED = MODE === '1' || MODE === 'atlas' || (MODE !== '0' && !isWebKit());

/** `out`: where the art pixels go, if not back over the layer (wholeCells.ts). */
type Settings = { depth: number; dither: number; palette: string[]; out?: PixelArtOut };
type Pending = { ctx: CanvasRenderingContext2D; w: number; h: number; buffer: HTMLCanvasElement | null; alpha: number; s: Settings; then: () => void };
export type PixelArtBatch = {
	add: (layerCtx: CanvasRenderingContext2D, w: number, h: number, first: HTMLCanvasElement, s: Settings, then: () => void) => void;
	flush: () => void;
};

// The other layers' buffers, kept with the frame's own (rc.pixelCanvasRef): same size, same kind of context.
const extras = new WeakMap<HTMLCanvasElement, HTMLCanvasElement[]>();
const bufferFor = (first: HTMLCanvasElement, index: number): HTMLCanvasElement => {
	if (index === 0) return first;
	let list = extras.get(first);
	if (!list) extras.set(first, list = []);
	const c = list[index - 1] ?? (list[index - 1] = document.createElement('canvas'));
	if (c.width !== first.width || c.height !== first.height) { c.width = first.width; c.height = first.height; }
	return c;
};

// The atlas: a GPU canvas with one tile per layer, and the canvas it is read through (reading the GPU one directly,
// frame after frame, makes Chrome move every new canvas of the page to the CPU: PixelArtProcessor.ts).
type Atlas = { gpu: HTMLCanvasElement; cpu: HTMLCanvasElement; cols: number; tiles: number; tile: ImageData | null };
const atlases = new WeakMap<HTMLCanvasElement, Atlas>();
const ATLAS_SIDE = 8192, ATLAS_TILES = 12;
function atlasFor(first: HTMLCanvasElement): Atlas {
	let a = atlases.get(first);
	if (!a) atlases.set(first, a = { gpu: document.createElement('canvas'), cpu: document.createElement('canvas'), cols: 0, tiles: 0, tile: null });
	const sw = first.width, sh = first.height;
	const cols = Math.max(1, Math.min(4, Math.floor(ATLAS_SIDE / sw)));
	const rows = Math.max(1, Math.min(Math.ceil(ATLAS_TILES / cols), Math.floor(ATLAS_SIDE / sh)));
	if (a.gpu.width !== cols * sw || a.gpu.height !== rows * sh) {
		a.gpu.width = a.cpu.width = cols * sw;
		a.gpu.height = a.cpu.height = rows * sh;
		a.tile = null;
	}
	a.cols = cols;
	a.tiles = sw > ATLAS_SIDE || sh > ATLAS_SIDE ? 0 : cols * rows;
	return a;
}
const drawTile = (a: Atlas, i: number, source: HTMLCanvasElement, w: number, h: number, sw: number, sh: number): void => {
	const g = a.gpu.getContext('2d')!;
	g.imageSmoothingEnabled = false;
	if (i === 0) g.clearRect(0, 0, a.gpu.width, a.gpu.height);
	g.drawImage(source, 0, 0, w, h, (i % a.cols) * sw, Math.floor(i / a.cols) * sh, sw, sh);
};
const readAtlas = (a: Atlas, tiles: number, sh: number): Uint8ClampedArray => {
	const c = a.cpu.getContext('2d', { willReadFrequently: true })!;
	c.globalCompositeOperation = 'copy';
	c.imageSmoothingEnabled = false;
	c.drawImage(a.gpu, 0, 0);
	return c.getImageData(0, 0, a.cpu.width, Math.ceil(tiles / a.cols) * sh).data;
};
const copyTile = (a: Atlas, data: Uint8ClampedArray, i: number, out: Uint8ClampedArray, sw: number, sh: number): void => {
	const stride = a.gpu.width * 4, x0 = (i % a.cols) * sw * 4, y0 = Math.floor(i / a.cols) * sh;
	for (let y = 0; y < sh; y++) { const o = (y0 + y) * stride + x0; out.set(data.subarray(o, o + sw * 4), y * sw * 4); }
};

export const pixelArtBatchEnabled = (): boolean => ENABLED;

export function createPixelArtBatch(): PixelArtBatch {
	const pending: Pending[] = [];
	let first: HTMLCanvasElement | null = null;
	let atlas: Atlas | null = null;
	let inAtlas = 0;
	return {
		add(layerCtx, w, h, pixelCanvas, s, then) {
			const i = pending.length;
			if (i === 0) {
				first = pixelCanvas;
				atlas = MODE === 'atlas' ? atlasFor(pixelCanvas) : null;
			}
			let buffer: HTMLCanvasElement | null = null;
			if (atlas && i < atlas.tiles) { drawTile(atlas, i, layerCtx.canvas, w, h, pixelCanvas.width, pixelCanvas.height); inAtlas = i + 1; }
			else downscaleForPixelArt(layerCtx.canvas, w, h, buffer = bufferFor(first!, i));
			pending.push({ ...(s.out ?? { ctx: layerCtx, w, h }), buffer, alpha: layerCtx.globalAlpha, s, then });
		},
		flush() {
			if (!first || pending.length === 0) return;
			const sw = first.width, sh = first.height;
			const data = atlas && inAtlas ? readAtlas(atlas, inAtlas, sh) : null;
			pending.forEach((p, i) => {
				p.ctx.globalAlpha = p.alpha;
				if (p.buffer) finishPixelArt(p.ctx, p.w, p.h, p.buffer, p.s.depth, p.s.dither, p.s.palette);
				else {
					const tile = atlas!.tile ?? (atlas!.tile = new ImageData(sw, sh));
					copyTile(atlas!, data!, i, tile.data, sw, sh);
					quantizePixelArt(tile.data, sw, sh, p.s.depth, p.s.dither, p.s.palette);
					first!.getContext('2d', { willReadFrequently: true })!.putImageData(tile, 0, 0);
					upscalePixelArt(p.ctx, p.w, p.h, first!);
				}
				p.then();
			});
			pending.length = 0;
		},
	};
}
