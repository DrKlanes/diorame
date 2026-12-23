// Phase 3 once the artwork is finished on the offscreen canvas: its transfer to the target and the effects over the whole picture.
import { seededRandom, GRAIN_FRAME_SEED } from '../../../utils/seededRandom';
import { applyChromaticAberration, applyVignette, applyGrain, applyGrunge } from './postProcessing';
import type { RenderContext } from './renderContext';

/** `opaque`: the artwork already carries its paper (Super Riso), so it replaces the background instead of multiplying it. */
export function transferAndFinish(
	ctx: CanvasRenderingContext2D, rc: RenderContext, w: number, h: number, fxEnabled: boolean, opaque: boolean,
): void {
	const state = rc.state;

	const caInt = state.postProcessing.chromaticAberration;
	const useCA = fxEnabled && state.postProcessingEnabled.chromaticAberration && caInt > 0.01;

	ctx.globalCompositeOperation = (opaque || state.isDarkMode) ? 'source-over' : 'multiply';

	if (useCA) {
		applyChromaticAberration(
			ctx, rc.offscreenCanvasRef.current!, rc.helperCanvasRef.current!,
			rc.compositionCanvasRef.current!, w, h, caInt, state.isDarkMode
		);
	} else {
		ctx.drawImage(rc.offscreenCanvasRef.current!, 0, 0);
	}

	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = 'source-over';

	if (fxEnabled && state.postProcessingEnabled.vignette) {
		applyVignette(ctx, w, h, state.postProcessing.vignette);
	}

	const grain = (fxEnabled && state.postProcessingEnabled.grain) ? state.postProcessing.grain : 0;
	if (grain > 0.01 && rc.noiseCanvasRef.current) {
		// Exports: the grain's jitter comes from the frame number; live, from Math.random.
		applyGrain(ctx, rc.noiseCanvasRef.current, w, h, grain, rc.skipCinematicOverlays ? seededRandom(GRAIN_FRAME_SEED + (rc.exportFrame?.index ?? 0)) : Math.random);
	}

	if (fxEnabled && state.postProcessingEnabled.grunge && rc.grungeImg) {
		// Exports: the grunge step (~3 fps) comes from the frame number; live, from the clock.
		const grungeStep = rc.skipCinematicOverlays
			? (rc.exportFrame ? Math.floor(rc.exportFrame.index * 1000 / (rc.exportFrame.fps * 350)) : 0)
			: Math.floor(Date.now() / 350);
		applyGrunge(ctx, rc.grungeImg, w, h, state.postProcessing.grungeIntensity ?? 0.5, grungeStep);
	}
}
