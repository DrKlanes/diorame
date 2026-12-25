// «Suavizado» of the Pincel (docs/suavizado-pincel.md). Each line mode has its own switch, remembered by this browser:
// never in the .dior, the history or isDirty, and never shared with the one of Blob and the eraser (`blobSmoothing`).
import type { BrushMode } from '../types/strataTypes';

/** Uniforme and Fluido come smoothed as Ink always is; Ink comes as it always was, and its switch adds to that. */
export const BRUSH_SMOOTHING_DEFAULTS: Readonly<Record<BrushMode, boolean>> = { uniform: true, tapered: true, ink: false };

/**
 * How far Ink's extra reaches, in CSS px of the screen: the hand trembles the same at any zoom. Waves shorter than about five
 * times this are ironed out; longer ones stay. The three were made for Moisés to choose from (tools/suavizado).
 */
export const INK_EXTRA_PX = { soft: 10, medium: 18, strong: 28 } as const;
/** The one the app uses. */
export const INK_EXTRA = INK_EXTRA_PX.medium;

export const brushSmoothingKey = (mode: BrushMode): string => `diorame-brush-smoothing-${mode}`;

/** Never throws (private mode, blocked storage, Node). */
export const readBrushSmoothing = (): Record<BrushMode, boolean> => {
	const read = (mode: BrushMode): boolean => {
		try {
			const saved = typeof window === 'undefined' ? null : window.localStorage?.getItem(brushSmoothingKey(mode));
			return saved === 'true' ? true : saved === 'false' ? false : BRUSH_SMOOTHING_DEFAULTS[mode];
		} catch (_) { return BRUSH_SMOOTHING_DEFAULTS[mode]; }
	};
	return { uniform: read('uniform'), tapered: read('tapered'), ink: read('ink') };
};

export const writeBrushSmoothing = (mode: BrushMode, on: boolean): void => {
	try { window.localStorage.setItem(brushSmoothingKey(mode), String(on)); } catch (_) { /* not remembered this time */ }
};
