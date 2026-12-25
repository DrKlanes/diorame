// The references frozen before utils/smallStroke.ts (25 Dec 2026, asked for by Moisés) hold small strokes of Fluido with the outline
// that left nothing to see. They are not generated again: this puts the new outline in the place of the old one, and all the rest stays pinned.
import type { Shape } from '../../src/types/strataTypes';
import { isSmallStroke, smallStroke } from '../../src/utils/smallStroke';

export function withSmallStrokes<T>(pinned: T, seen: (outline: { x: number; y: number }[]) => unknown = o => o): T {
	if (Array.isArray(pinned)) return pinned.map(v => withSmallStrokes(v, seen)) as T;
	if (!pinned || typeof pinned !== 'object') return pinned;
	const all = Object.fromEntries(Object.entries(pinned).map(([k, v]) => [k, withSmallStrokes(v, seen)]));
	const { brushMode, originalPoints, brushThickness, isEraser } = pinned as Partial<Shape>;
	if (brushMode === 'tapered' && !isEraser && originalPoints && isSmallStroke(originalPoints, brushThickness!)) all.points = seen(smallStroke(originalPoints, brushThickness!));
	return all as T;
}
