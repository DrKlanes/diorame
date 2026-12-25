import { effectsFocalLength, fogDepth } from '../../../utils/cinemaLens';
import type { AppState } from '../../../types/strataTypes';
import { applyFog, applyGlow } from './layerEffects';
import { applyDoFBlur } from './dofBlur';
import { processPixelArt } from './PixelArtProcessor';
import { processPixelArtGl } from './pixelArtGl';
import { addDofLayer, type DofPrintFrame } from './dofOverPrint';
import type { PerFrameComputed } from './renderContext';
import type { PixelArtOut } from './wholeCells';

export type ComposeLayerOpts = {
	w: number;
	h: number;
	shapePattern: CanvasPattern | null;
	isPixelArt: boolean;
	fxEnabled: boolean;
	/** The lens for the DoF (utils/cinemaLens.ts, effectsFocalLength) and the depth for the fog (fogDepth). */
	FL: number;
	fogDepth: number;
	layerAvgZ: number;
	fxFocusDist: number;
	isDarkMode: boolean;
	// renderScale (HQ export). 1 = live. Scales px-fixed blur radii (glow base + DoF)
	// so they keep the same relative size at S× resolution. w/h here are physical.
	scale: number;
	palette: string[];
	postProcessing: {
		fog: number;
		pixelArtSize: number;
		pixelArtDepth: number;
		pixelArtDither: number;
		glow: number;
		dof: number;
	};
	postProcessingEnabled: {
		fog: boolean;
		glow: boolean;
		dof: boolean;
	};
	// DoF over Super Riso (dofOverPrint.ts): the layer is composed sharp and its blur goes to the frame's masks.
	dofPrint?: DofPrintFrame | null;
	/** Where the pixel art of the layer goes, if not back over it (wholeCells.ts). */
	pixelOut?: PixelArtOut;
};

/** What composeLayer needs of a layer at `layerAvgZ` in this frame. `isPinned`: it does not move with the camera's distance. */
export const composeOptions = (state: AppState, pfc: PerFrameComputed, scale: number, layerAvgZ: number, isPinned: boolean): ComposeLayerOpts => {
	const { postProcessing: fx, postProcessingEnabled: on } = state;
	return {
		w: pfc.w,
		h: pfc.h,
		scale,
		shapePattern: pfc.shapePattern,
		isPixelArt: pfc.isPixelArt,
		fxEnabled: pfc.fxEnabled,
		FL: effectsFocalLength(pfc.FL, state.cinematicType),
		fogDepth: fogDepth(pfc.FL, state.cinematicType, layerAvgZ, isPinned ? 0 : state.viewZoomOffset),
		layerAvgZ,
		fxFocusDist: pfc.fxFocusDist,
		isDarkMode: state.isDarkMode,
		palette: state.palette,
		postProcessing: { fog: fx.fog, pixelArtSize: fx.pixelArtSize, pixelArtDepth: fx.pixelArtDepth, pixelArtDither: fx.pixelArtDither, glow: fx.glow, dof: fx.dof },
		postProcessingEnabled: { fog: on.fog, glow: on.glow, dof: on.dof },
		dofPrint: pfc.dofPrint,
	};
};

/** The DoF blur of a layer, in device px. `scale` once here, so HQ keeps the same relative blur. */
export const layerDofBlur = (opts: ComposeLayerOpts): number => (opts.fxEnabled && opts.postProcessingEnabled.dof)
	? Math.min((Math.abs(opts.layerAvgZ - opts.fxFocusDist)/1000)*(opts.FL/400)*4, 30*opts.postProcessing.dof) * opts.scale
	: 0;

/**
 * Composes a single layer into the offscreen canvas, applying per-layer
 * effects in the canonical order. Invariants observed exactly:
 *
 *   1. Pattern overlay (source-atop, gate: shapePattern && !isPixelArt)
 *   2. Fog (gate: fxEnabled && postProcessingEnabled.fog)
 *   3. Pixel art composition (gate: isPixelArt)
 *   4. Cálculo de glowInt + dofBlur (always)
 *   5. Glow (gate: fxEnabled && postProcessingEnabled.glow && glowInt > 0.01)
 *   6. DoF blur (always; no-op if dofBlur === 0)
 *
 * dofBlur formula is byte-perfect copy of the inline original:
 *   Math.min((Math.abs(layerAvgZ - fxFocusDist)/1000)*(FL/400)*4, 30*dof)
 * Reordering any factor produces visually-incorrect blur on multi-layer
 * scenes; the order MUST be preserved.
 *
 * Caller responsibility: prepare pixelCanvas via ensureCanvas BEFORE
 * invocation (already sized to ceil(w/pSize) × ceil(h/pSize) when
 * isPixelArt). This keeps the module pure of React refs and closure
 * helpers — the contract is "caller orquesta, módulos puros".
 *
 * @param layerCtx     Context of the per-layer offscreen helper canvas
 * @param offCtx       Context of the main offscreen output canvas
 * @param helperCanvas The helper canvas (read by applyGlow/applyDoFBlur)
 * @param pixelCanvas  Pre-sized pixel art canvas, or null if !isPixelArt
 * @param opts         All other render state needed for compositing
 */
export const composeLayer = (
	layerCtx: CanvasRenderingContext2D,
	offCtx: CanvasRenderingContext2D,
	helperCanvas: HTMLCanvasElement,
	pixelCanvas: HTMLCanvasElement | null,
	opts: ComposeLayerOpts,
): void => {
	composeLayerStart(layerCtx, opts);

	// Composition to Offscreen
	// Apply Pixel Art per-layer to support smooth DoF on top
	if (opts.isPixelArt && pixelCanvas) {
		const depth = opts.postProcessing.pixelArtDepth ?? 4, dither = opts.postProcessing.pixelArtDither ?? 0;
		// On the GPU when it can (pixelArtGl.ts, default everywhere); otherwise the canvas path.
		if (!processPixelArtGl(layerCtx, opts.w, opts.h, pixelCanvas.width, pixelCanvas.height, depth, dither, opts.pixelOut)) {
			processPixelArt(layerCtx, opts.w, opts.h, pixelCanvas, depth, dither, opts.palette, opts.pixelOut);
		}
	}

	composeLayerEnd(offCtx, helperCanvas, opts);
};

// The two halves of composeLayer around the pixel art, for a frame that reads all its layers' pixel art at once
// (pixelArtBatch.ts): steps 1–2 when the layer is drawn, steps 4–6 once its pixel art is back.
export const composeLayerStart = (layerCtx: CanvasRenderingContext2D, opts: ComposeLayerOpts): void => {
	if (opts.shapePattern && !opts.isPixelArt) {
		layerCtx.globalCompositeOperation = 'source-atop';
		layerCtx.fillStyle = opts.shapePattern;
		layerCtx.fillRect(0, 0, opts.w, opts.h);
		layerCtx.globalCompositeOperation = 'source-over';
	}

	if (opts.fxEnabled && opts.postProcessingEnabled.fog) {
		applyFog(layerCtx, opts.w, opts.h, opts.postProcessing.fog, opts.isDarkMode, opts.fogDepth);
	}
};

export const composeLayerEnd = (offCtx: CanvasRenderingContext2D, helperCanvas: HTMLCanvasElement, opts: ComposeLayerOpts): void => {
	const glowInt = opts.postProcessing.glow;
	// This single scaled value feeds BOTH applyGlow (added to its radius) and
	// applyDoFBlur, so the DoF blur is scaled exactly once, never twice. scale=1 → identical.
	const layerBlur = layerDofBlur(opts);
	if (opts.dofPrint) addDofLayer(opts.dofPrint, helperCanvas, layerBlur);
	const dofBlur = opts.dofPrint ? 0 : layerBlur;

	if (opts.fxEnabled && opts.postProcessingEnabled.glow && glowInt > 0.01) {
		applyGlow(offCtx, helperCanvas, glowInt, dofBlur, opts.isDarkMode, opts.scale);
	}

	applyDoFBlur(offCtx, helperCanvas, dofBlur);
};
