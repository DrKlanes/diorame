import { BAYER_MATRIX_4X4, PALETTE_CGA, PALETTE_RGB8, PALETTE_RETRO, PALETTE_HANDHELD, PALETTE_STYLIZED } from '../pixelArtPalettes';

// Bayer cell (y % 4) * 4 + (x % 4), flat.
const BAYER_FLAT: readonly number[] = BAYER_MATRIX_4X4.flat();

// Fixed-palette fast path (v3.31.0): the answer for a colour under one Bayer cell never changes while depth and dither
// stay, so it is remembered in a direct-mapped table (key: cell << 24 | r << 16 | g << 8 | b, value: palette index).
// A miss runs the very same search as before; the table only skips repeating it.
const MEMO_BITS = 18;
const memoKeys = new Int32Array(1 << MEMO_BITS).fill(-1);
const memoVals = new Uint8Array(1 << MEMO_BITS);
let memoFor = '';

/**
 * Quantises the art pixels in place (RGBA, straight alpha, `sw` × `sh`): ordered dither, palette / levels by depth, and
 * the alpha made binary by the same Bayer matrix. Pure: no canvas. v3.31.0: one pass instead of two, pixels that end
 * transparent are not mapped (their colour never reaches the canvas, which stores premultiplied alpha) and the
 * fixed-palette search is remembered per colour; every opaque pixel gets the bytes it got before
 * (tests/pixelArtQuantize.test.ts keeps the old loop as the reference).
 */
export function quantizePixelArt(d: Uint8ClampedArray, sw: number, sh: number, pixelArtDepth: number, pixelArtDither: number, palette: string[]): void {
	const bayerMatrix4x4 = BAYER_MATRIX_4X4;

	// Palette Selection based on Depth (palettes imported from pixelArtPalettes.ts)
	const depthVal = pixelArtDepth || 4;
	let mode = 'quantize';
	let activePalette: readonly number[][] | null = null;
	let quantLevels = 4;

	if (depthVal <= 2) {
		mode = '1bit';
	} else if (depthVal <= 4) {
		mode = 'palette';
		activePalette = PALETTE_CGA;
	} else if (depthVal <= 6) {
		mode = 'palette';
		activePalette = PALETTE_RGB8;
	} else if (depthVal <= 8) {
		mode = 'palette';
		activePalette = PALETTE_RETRO;
	} else if (depthVal === 10) {
		// Standard Hi-Color (Quantize 5 levels)
		mode = 'quantize';
		quantLevels = 5;
	} else if (depthVal === 12) {
		// Classic Handheld (Depth 12)
		mode = 'palette';
		activePalette = PALETTE_HANDHELD;
	} else if (depthVal === 14) {
		// Stylized Limited (Depth 14)
		mode = 'palette';
		activePalette = PALETTE_STYLIZED;
	} else if (depthVal >= 16) {
		mode = 'original';
	}

	// Helper: Find closest palette color
	const getClosest = (r: number, g: number, b: number, pal: readonly number[][]) => {
		let minD = Infinity, best = pal[0];
		for (let i = 0; i < pal.length; i++) {
			const c = pal[i];
			const dist = (r - c[0]) * (r - c[0]) + (g - c[1]) * (g - c[1]) + (b - c[2]) * (b - c[2]);
			if (dist < minD) { minD = dist; best = c; }
		}
		return best;
	};

	const qStep = 255 / (quantLevels - 1);
	const ditherAmount = pixelArtDither ?? 0;

	// Pre-calculate user palette for Original mode dithering
	const userPaletteRGB = (mode === 'original' && ditherAmount > 0 && palette)
		? palette.map((hex: string) => {
			const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
			return result ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)] : [0, 0, 0];
		})
		: null;

	// Fixed palette: the table is good for this palette and this dither only.
	const fast = mode === 'palette' && activePalette ? activePalette : null;
	if (fast) {
		const key = `${depthVal}|${ditherAmount}`;
		if (key !== memoFor) { memoKeys.fill(-1); memoFor = key; }
	}

	for (let y = 0; y < sh; y++) {
		const row = ditherAmount > 0 ? bayerMatrix4x4[y % 4] : null;
		const alphaRow = bayerMatrix4x4[y % 4];
		const cellRow = (y % 4) * 4;
		for (let x = 0; x < sw; x++) {
			const i = (y * sw + x) * 4;

			// 0. Alpha for fade gradient compatibility: smooth alpha becomes ordered-dithered binary alpha. A pixel that
			// ends transparent needs no colour.
			const a = d[i + 3];
			if (a === 0) continue;
			if (a < 255) {
				const bayerVal = alphaRow[x % 4] / 64;
				if ((a / 255) > bayerVal) d[i + 3] = 255;
				else { d[i + 3] = 0; continue; }
			}

			// 1. Get Original Color
			let r = d[i], g = d[i + 1], b = d[i + 2];

			if (fast) {
				const key = ((row ? cellRow + (x % 4) : 0) << 24) | (r << 16) | (g << 8) | b;
				const slot = Math.imul(key, 0x9E3779B1) >>> (32 - MEMO_BITS);
				let c: number[];
				if (memoKeys[slot] === key) c = fast[memoVals[slot]];
				else {
					if (row) {
						const dScale = (32 * 0.4) * ditherAmount;
						const noise = (row[x % 4] - 31.5) / 32 * dScale;
						r = Math.max(0, Math.min(255, r + noise));
						g = Math.max(0, Math.min(255, g + noise));
						b = Math.max(0, Math.min(255, b + noise));
					}
					c = getClosest(r, g, b, fast);
					memoKeys[slot] = key;
					memoVals[slot] = fast.indexOf(c);
				}
				d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
				continue;
			}

			// 2. Apply Dithering (Noise before mapping)
			if (row) {
				const baseScale = mode === '1bit' ? 64 : ((mode === 'palette' || mode === 'original') ? 32 : qStep);
				const dScale = (baseScale * 0.4) * ditherAmount;

				const noise = (row[x % 4] - 31.5) / 32 * dScale;
				r = Math.max(0, Math.min(255, r + noise));
				g = Math.max(0, Math.min(255, g + noise));
				b = Math.max(0, Math.min(255, b + noise));
			}

			// 3. Map Color
			if (mode === 'original') {
				if (ditherAmount > 0 && userPaletteRGB && userPaletteRGB.length > 0) {
					const r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];

					const best = getClosest(r0, g0, b0, userPaletteRGB);
					const distSq = (r0 - best[0]) * (r0 - best[0]) + (g0 - best[1]) * (g0 - best[1]) + (b0 - best[2]) * (b0 - best[2]);

					const t = Math.max(0, Math.min(1, (distSq - 20) / 780));
					let factor = t * t * (3 - 2 * t);
					factor = Math.pow(factor, 0.65);

					if (factor > 0.01 && row) {
						const baseScale = 32;
						const dScale = (baseScale * 0.4) * ditherAmount * factor;
						const noise = (row[x % 4] - 31.5) / 32 * dScale;

						const rN = Math.max(0, Math.min(255, r0 + noise));
						const gN = Math.max(0, Math.min(255, g0 + noise));
						const bN = Math.max(0, Math.min(255, b0 + noise));

						const bestN = getClosest(rN, gN, bN, userPaletteRGB);
						d[i] = bestN[0]; d[i + 1] = bestN[1]; d[i + 2] = bestN[2];
					} else {
						d[i] = best[0]; d[i + 1] = best[1]; d[i + 2] = best[2];
					}
				} else if (ditherAmount > 0) {
					d[i] = r; d[i + 1] = g; d[i + 2] = b;
				}
			} else if (mode === '1bit') {
				const lum = 0.299 * r + 0.587 * g + 0.114 * b;
				const val = lum > 128 ? 255 : 0;
				d[i] = val; d[i + 1] = val; d[i + 2] = val;
			} else if (mode === 'quantize') {
				d[i] = Math.floor(r / qStep + 0.5) * qStep;
				d[i + 1] = Math.floor(g / qStep + 0.5) * qStep;
				d[i + 2] = Math.floor(b / qStep + 0.5) * qStep;
			}
		}
	}
}

/**
 * Applies pixel art quantization and dithering to a canvas layer.
 * @param targetCtx  The layer canvas context to read from and write back to.
 * @param w          Full canvas width in CSS pixels.
 * @param h          Full canvas height in CSS pixels.
 * @param pixelCanvas Buffer canvas pre-sized to (ceil(w/pSize) × ceil(h/pSize)) by the caller.
 * @param pixelArtDepth  Depth setting (controls palette selection).
 * @param pixelArtDither Dither intensity (0 = none).
 * @param palette    Current user palette (hex strings) used for 'original' mode dithering.
 */
export const processPixelArt = (
	targetCtx: CanvasRenderingContext2D,
	w: number,
	h: number,
	pixelCanvas: HTMLCanvasElement,
	pixelArtDepth: number,
	pixelArtDither: number,
	palette: string[]
): void => {
	downscaleForPixelArt(targetCtx.canvas, w, h, pixelCanvas);
	finishPixelArt(targetCtx, w, h, pixelCanvas, pixelArtDepth, pixelArtDither, palette);
};

// The three steps of processPixelArt, apart: a frame with several layers queues every reduction first and reads them
// all afterwards, so it waits for the GPU once and not once per layer (pixelArtBatch.ts).

// willReadFrequently, and it must stay the FIRST context this canvas is asked for: the buffer is read every layer of
// every frame. Read through a GPU context instead (v3.30.11 did, in the video), Chrome ends up creating every later
// 2D canvas of the page on the CPU until reload — the second video export took 4× the first — and the bytes read are
// not the live view's (docs/ux-debt.md, «Velocidad del vídeo de CINE»).
const bufferCtx = (pixelCanvas: HTMLCanvasElement) => pixelCanvas.getContext('2d', { willReadFrequently: true })!;

/** The layer, reduced to its art pixels (nearest) in the buffer. */
export const downscaleForPixelArt = (source: HTMLCanvasElement, w: number, h: number, pixelCanvas: HTMLCanvasElement): void => {
	const pCtx = bufferCtx(pixelCanvas);
	pCtx.imageSmoothingEnabled = false;
	pCtx.clearRect(0, 0, pixelCanvas.width, pixelCanvas.height);
	pCtx.drawImage(source, 0, 0, w, h, 0, 0, pixelCanvas.width, pixelCanvas.height);
};

/** The buffer, enlarged back over the whole layer. */
export const upscalePixelArt = (targetCtx: CanvasRenderingContext2D, w: number, h: number, pixelCanvas: HTMLCanvasElement): void => {
	targetCtx.save();
	targetCtx.globalCompositeOperation = 'copy';
	targetCtx.imageSmoothingEnabled = false;
	targetCtx.drawImage(pixelCanvas, 0, 0, pixelCanvas.width, pixelCanvas.height, 0, 0, w, h);
	targetCtx.restore();
};

/** Reads the buffer, gives it its colours and draws it back over the layer. */
export const finishPixelArt = (
	targetCtx: CanvasRenderingContext2D,
	w: number,
	h: number,
	pixelCanvas: HTMLCanvasElement,
	pixelArtDepth: number,
	pixelArtDither: number,
	palette: string[]
): void => {
	const pCtx = bufferCtx(pixelCanvas);
	const iData = pCtx.getImageData(0, 0, pixelCanvas.width, pixelCanvas.height);
	quantizePixelArt(iData.data, pixelCanvas.width, pixelCanvas.height, pixelArtDepth, pixelArtDither, palette);
	pCtx.putImageData(iData, 0, 0);
	upscalePixelArt(targetCtx, w, h, pixelCanvas);
};
