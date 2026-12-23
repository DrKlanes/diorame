// The canvases of a frame: the target and every offscreen buffer at the size of the render, the grain noise and the ink texture.
import { createInkTexture, createGrainNoise } from '../../../utils/canvasUtils';
import type { RenderContext } from './renderContext';

/** Lazy create + resize. */
const ensureCanvas = (
	ref: { current: HTMLCanvasElement | null },
	w: number,
	h: number,
): HTMLCanvasElement => {
	if (!ref.current) ref.current = document.createElement('canvas');
	// A canvas truncates a fractional size: compare with what it can hold, or a fractional w resets it every frame.
	if (ref.current.width !== Math.floor(w) || ref.current.height !== Math.floor(h)) {
		ref.current.width = w; ref.current.height = h;
	}
	return ref.current;
};

/** `w` × `h`: the raster (logical size × S). `grainUsed`: applyGrain will run this frame, the only reader of the noise. */
export function prepareFrameBuffers(
	ctx: CanvasRenderingContext2D, rc: RenderContext,
	size: { w: number; h: number; logicalW: number; logicalH: number; S: number }, grainUsed: boolean,
): CanvasRenderingContext2D {
	const canvas = ctx.canvas;
	const { w, h, logicalW, logicalH, S } = size;
	// The size a canvas can hold, as in ensureCanvas: with a fractional w·S (renderRectSnapshot's half pixel) `!== w` would
	// re-create the noise and the ink texture on every render.
	if (canvas.width !== Math.floor(w) || canvas.height !== Math.floor(h)) {
		canvas.width = w; canvas.height = h;
		// Re-init noise — only when the grain is drawn (tens of MP in a «Dibujo completo» export).
		// Ink texture and grain have fixed seeds of their own (canvasUtils).
		if (grainUsed) {
			const nc = createGrainNoise(logicalW, logicalH, S);
			if (nc) rc.noiseCanvasRef.current = nc;
		} else {
			rc.noiseCanvasRef.current = null;
		}

		const patC = createInkTexture(S);
		if (patC) rc.shapePatternRef.current = ctx.createPattern(patC, 'repeat');
	}

	ensureCanvas(rc.offscreenCanvasRef, w, h);
	ensureCanvas(rc.helperCanvasRef, w, h);
	ensureCanvas(rc.compositionCanvasRef, w, h);

	ensureCanvas(rc.tempCanvasRef, w, h);
	ensureCanvas(rc.pixelCanvasRef, Math.ceil(w / 4), Math.ceil(h / 4)); // Init small, resize later if needed

	if (grainUsed && !rc.noiseCanvasRef.current) rc.noiseCanvasRef.current = createGrainNoise(logicalW, logicalH, S);
	if (!rc.shapePatternRef.current) {
		const patC = createInkTexture(S);
		if (patC) rc.shapePatternRef.current = ctx.createPattern(patC, 'repeat');
	}

	return rc.offscreenCanvasRef.current!.getContext('2d')!;
}
