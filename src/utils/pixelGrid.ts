import { maxExportArea } from './formatExport';
import type { AppState } from '../types/strataTypes';

// Pixel art of the Formato frame in «Plana», outside the screen. A cell is measured in screen pixels, so the frame has as
// many as fit in its canvas at the zoom of that moment. A file that drew the frame again at another zoom would have
// another number of them, coarser or finer than what was seen: the files start from this grid instead, and only choose
// how many whole pixels each cell takes.

/** `size`: the side of a cell on screen, in logical px. */
export type PixelGrid = { cols: number; rows: number; size: number };

/** The cells of the live canvas (`view`: the frame, in Plana with Formato), or null with the pixel art off. */
export function pixelGridOf(state: Pick<AppState, 'fxMasterEnabled' | 'postProcessing' | 'postProcessingEnabled'>, view: { w: number; h: number }): PixelGrid | null {
	if (!state.fxMasterEnabled || !state.postProcessingEnabled.pixelArt || !(view.w > 0 && view.h > 0)) return null;
	const size = Math.max(2, state.postProcessing.pixelArtSize || 4);
	return { cols: Math.ceil(view.w / size), rows: Math.ceil(view.h / size), size };
}

/**
 * Whole pixels a cell takes in the render behind a width × height file. If that is not the size asked for, the render is
 * larger and is brought down to it smoothly: every cell equally wide, with at most one blended pixel at each edge (made
 * larger it could blend two). Only where the larger one would be over what this device may draw, the smaller one.
 */
export function cellFor({ cols, rows }: PixelGrid, width: number, height: number): number {
	const up = Math.max(1, Math.ceil(Math.min(width / cols, height / rows)));
	return up > 1 && cols * up * rows * up > maxExportArea() ? up - 1 : up;
}

/**
 * renderScale of a `view` canvas on which every cell can take `cell` px. A quarter of a pixel over, or the raster,
 * truncated by the canvas, could miss the last one.
 */
export const cellScale = ({ cols, rows }: PixelGrid, cell: number, view: { w: number; h: number }): number =>
	Math.max((cols * cell + 0.25) / view.w, (rows * cell + 0.25) / view.h);
