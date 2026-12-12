// The DoF blur (applyDoFBlur, out of postProcessing.ts in v3.30.4) with the picture's edges extended («clamp to edge»). A canvas blur samples transparent pixels beyond the
// canvas, so every blurred layer faded towards the edges: a lighter band around the picture, as wide as the blur, that
// the multiply onto the paper showed as a pale frame — and the chromatic aberration, which scales two channels up from
// the centre, coloured it (Moisés, v3.30.4: a glowing frame around the Formato gate, in the exports too). The scene goes
// on beyond the frame, so the blur now reads the edge pixels repeated outwards: the source is copied into a canvas with
// a margin of 2σ on each side (what the kernel still reads beyond it is ~2 %, a level or two at the edge), the margin
// filled by stretching the outer row / column / corner pixel, and the blurred result is drawn back at −margin. With the
// native blur only the pixels within ~3σ of an edge change; with the mip chain (blurCompat.ts) the interior moves by
// ≤ 6/255 (resampling), never more.
//
// Cost: one more full-size copy per blurred layer and a blur over a slightly larger area (the blur itself was already a
// full-size pass): bandwidth, on the iPad.

import { BLUR_COMPAT_K, applyBlurCompat } from './blurCompat';
import { useNativeBlur } from './postProcessing';

let pad: HTMLCanvasElement | null = null;

/** `src` (w×h at its origin) in a canvas with a clamped margin `m`, at (m, m). The canvas only grows (resizing clears it). */
function clampedCopy(src: HTMLCanvasElement, w: number, h: number, m: number): HTMLCanvasElement | null {
	if (!pad) pad = document.createElement('canvas');
	const W = w + 2 * m, H = h + 2 * m;
	if (pad.width < W) pad.width = W;
	if (pad.height < H) pad.height = H;
	const ctx = pad.getContext('2d');
	if (!ctx) return null;
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = 'copy';
	ctx.imageSmoothingEnabled = false;
	ctx.drawImage(src, 0, 0, w, h, m, m, w, h);
	ctx.globalCompositeOperation = 'source-over';
	// Edges: the outer row / column stretched over the margin; corners: the corner pixel.
	ctx.drawImage(src, 0, 0, w, 1, m, 0, w, m);
	ctx.drawImage(src, 0, h - 1, w, 1, m, m + h, w, m);
	ctx.drawImage(src, 0, 0, 1, h, 0, m, m, h);
	ctx.drawImage(src, w - 1, 0, 1, h, m + w, m, m, h);
	ctx.drawImage(src, 0, 0, 1, 1, 0, 0, m, m);
	ctx.drawImage(src, w - 1, 0, 1, 1, m + w, 0, m, m);
	ctx.drawImage(src, 0, h - 1, 1, 1, 0, m + h, m, m);
	ctx.drawImage(src, w - 1, h - 1, 1, 1, m + w, m + h, m, m);
	ctx.imageSmoothingEnabled = true;
	return pad;
}

/** The margin for a blur of `radius` px (CSS blur: σ = radius): 2σ. For the mip chain (blurCompat.ts) a multiple of its
 *  coarsest level's cell, so every level samples the picture on the same grid as without the margin. */
export function clampMargin(radius: number, mipChain = false): number {
	const m = Math.ceil(2 * radius);
	if (!mipChain) return m;
	const cell = Math.pow(2, Math.floor(Math.log2(Math.max(1, radius / BLUR_COMPAT_K))) + 2);
	return Math.ceil(m / cell) * cell;
}

/**
 * Composites the helper canvas onto the offscreen canvas with optional DoF blur.
 * Always called — dofBlur=0 means a plain draw with no blur.
 */
export const applyDoFBlur = (
	offCtx: CanvasRenderingContext2D,
	helperCanvas: HTMLCanvasElement,
	dofBlur: number
): void => {
	offCtx.save();
	// Blurred: from a copy with its edges extended, so the picture does not fade at the frame (canvas/dofBlur.ts).
	const native = useNativeBlur();
	const w = helperCanvas.width, h = helperCanvas.height, m = clampMargin(dofBlur, !native);
	const padded = dofBlur > 0.5 ? clampedCopy(helperCanvas, w, h, m) : null;
	if (padded) {
		offCtx.translate(-m, -m);
		if (!native) applyBlurCompat(offCtx, padded, dofBlur, w + 2 * m, h + 2 * m);
		else { offCtx.filter = `blur(${dofBlur}px)`; offCtx.drawImage(padded, 0, 0, w + 2 * m, h + 2 * m, 0, 0, w + 2 * m, h + 2 * m); }
	} else if (dofBlur > 0.5 && !native) {
		applyBlurCompat(offCtx, helperCanvas, dofBlur, w, h);
	} else {
		if (dofBlur > 0.5) offCtx.filter = `blur(${dofBlur}px)`;
		offCtx.drawImage(helperCanvas, 0, 0);
	}
	offCtx.restore();
	offCtx.filter = 'none';
};
