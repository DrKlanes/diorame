// The effects of a layer on its own, called for each one inside the layer loop: fog and glow (its depth of field: dofBlur.ts).
import { FOG_DENSITY_FACTOR } from '../../../constants/renderConstants';
import { applyBlurCompat } from './blurCompat';
import { useNativeBlur } from './postProcessing';

export const fogColor = (isDarkMode: boolean): string => isDarkMode ? '#050505' : '#f8f9fa';

/** How much of a layer the fog covers at this depth; 0 when it is not painted. */
export const fogAt = (fogInt: number, depth: number): number => {
	if (fogInt <= 0.01) return 0;

	// Curve start distance: Low fog = starts far away, High fog = starts closer
	const startDist = 2000 + (1.0 - Math.pow(fogInt, 0.5)) * 4000;
	const density = FOG_DENSITY_FACTOR * fogInt;

	const dist = Math.max(0, depth - startDist);
	const fogFactor = 1.0 - Math.exp(-dist * density);
	return fogFactor > 0.01 ? fogFactor : 0;
};

/**
 * Applies exponential depth fog to a layer canvas.
 * @param depth  How far the layer is (utils/cinemaLens.ts, fogDepth) — pre-calculated by the caller.
 */
export const applyFog = (
	layerCtx: CanvasRenderingContext2D,
	w: number,
	h: number,
	fogInt: number,
	isDarkMode: boolean,
	depth: number
): void => {
	const fogFactor = fogAt(fogInt, depth);
	if (fogFactor > 0) {
		layerCtx.globalCompositeOperation = 'source-atop';
		layerCtx.fillStyle = fogColor(isDarkMode);
		layerCtx.globalAlpha = Math.min(1, fogFactor);
		layerCtx.fillRect(0, 0, w, h);
		layerCtx.globalAlpha = 1.0;
		layerCtx.globalCompositeOperation = 'source-over';
	}
};

/** The glow of a layer: its blur, in device px, and how it is laid under the layer. */
export const glowLook = (glowInt: number, dofBlur: number, isDarkMode: boolean, scale: number): { radius: number; mode: GlobalCompositeOperation; alpha: number } => ({
	// The base radius (35/20) is in device px and does NOT scale with the raster,
	// so multiply it by renderScale to keep the same relative glow in HQ export.
	// dofBlur arrives pre-scaled by the caller. scale=1 → byte-identical to before.
	radius: (isDarkMode ? 35 : 20) * scale * glowInt + dofBlur,
	mode: isDarkMode ? 'lighter' : 'source-over',
	alpha: isDarkMode ? 1.0 : (0.3 + glowInt * 0.4),
});

/**
 * Applies glow bloom to the offscreen canvas using the helper canvas as source.
 * dofBlur is pre-calculated by the caller and added to the glow radius.
 */
export const applyGlow = (
	offCtx: CanvasRenderingContext2D,
	helperCanvas: HTMLCanvasElement,
	glowInt: number,
	dofBlur: number,
	isDarkMode: boolean,
	scale: number = 1
): void => {
	offCtx.save();
	const { radius, mode, alpha } = glowLook(glowInt, dofBlur, isDarkMode, scale);
	offCtx.globalCompositeOperation = mode;
	offCtx.globalAlpha = alpha;
	if (useNativeBlur()) {
		offCtx.filter = `blur(${radius}px)`;
		offCtx.drawImage(helperCanvas, 0, 0);
	} else {
		applyBlurCompat(offCtx, helperCanvas, radius, helperCanvas.width, helperCanvas.height);
	}
	offCtx.restore();
};
