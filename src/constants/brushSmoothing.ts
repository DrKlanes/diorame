// «Suavizado» of the Pincel (docs/suavizado-pincel.md). Each line mode has its own switch, off until somebody turns it on and
// remembered by this browser: never in the .dior, the history or isDirty, and never shared with the one of Blob and the
// eraser (`blobSmoothing`).
import type { BrushMode } from '../types/strataTypes';

/**
 * How far it reaches, in CSS px of the screen: the hand trembles the same at any zoom. Waves shorter than about five times
 * this are ironed out; longer ones stay. The three were made for Moisés to choose from (tools/suavizado).
 */
export const SMOOTHING_PX = { soft: 10, medium: 18, strong: 28 } as const;
/** The one the app uses: Moisés chose the medium one, for Ink (25 Dec 2026). */
export const SMOOTHING = SMOOTHING_PX.medium;

export const brushSmoothingKey = (mode: BrushMode): string => `diorame-brush-smoothing-${mode}`;

/** Never throws (private mode, blocked storage, Node). */
export const readBrushSmoothing = (): Record<BrushMode, boolean> => {
	const read = (mode: BrushMode): boolean => {
		try { return typeof window !== 'undefined' && window.localStorage?.getItem(brushSmoothingKey(mode)) === 'true'; } catch (_) { return false; }
	};
	return { uniform: read('uniform'), tapered: read('tapered'), ink: read('ink'), cleanInk: read('cleanInk') };
};

export const writeBrushSmoothing = (mode: BrushMode, on: boolean): void => {
	try { window.localStorage.setItem(brushSmoothingKey(mode), String(on)); } catch (_) { /* not remembered this time */ }
};
