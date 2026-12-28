// What a colour dropped on the drawing changes (state/palette.ts writes it; strata/newui/recolor/ shows it first): the strokes and
// the texts of one layer that are of one colour. Not what the eraser did, nor the pictures, whose colours are their own.
import { BASE_DEPTH_STEP } from '../constants/layers';
import type { Shape } from '../types/strataTypes';

const plain = (color: string) => color.trim().toLowerCase();
/** The colour it is painted with, or null for an eraser pass or a picture. */
export const inkOf = (shape: Shape): string | null => (shape.isEraser || shape.type === 'image' ? null : plain(shape.color));

/** The same shapes with the ones of `layer` that are `from` in `to`; the very same array when there is nothing to change. */
export function withInk(shapes: Shape[], layer: number, from: string, to: string): Shape[] {
	const z = layer * -BASE_DEPTH_STEP, was = plain(from);
	if (was === plain(to) || !shapes.some(s => s.zIndex === z && inkOf(s) === was)) return shapes;
	return shapes.map(s => (s.zIndex === z && inkOf(s) === was ? { ...s, color: to } : s));
}
