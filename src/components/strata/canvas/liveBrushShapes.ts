import { buildStrokeShapes } from './commitStroke';
import { brushSmoothingFor, type BrushSmoothing } from '../../../utils/strokeSmoothing';
import type { CommitStrokeState } from './commitStroke';
import type { Point, Shape } from '../../../types/strataTypes';

let kept: { points: Point[]; count: number; state: CommitStrokeState; hand: Point[] | null | undefined; shapes: Shape[] } | null = null;

/**
 * What the Pincel shows under the pen: the stroke that would stay if it lifted now, the same shapes the release commits, for
 * the painter of every shape. And Blob in a layer with a gradient. Null for the Eraser. A single point shows nothing until it is
 * a dot. A long stroke of the Pincel is painted by stretches instead (growingStroke.ts).
 *
 * The Suavizado of Blob is for a closed outline: half way, the seam it looks for goes back and forth under the pen (up to 40 px).
 * As in a flat layer, the outline is the hand's until it is let go, or until it is held into a shape, which is closed.
 *
 * The last answer is kept: the loop paints on every frame, also while the pen rests or between two of its points.
 */
export function liveBrushShapes(points: Point[], state: CommitStrokeState, z: number, hand: Point[] | null | undefined, smoothing: BrushSmoothing | null = brushSmoothingFor(state, z, hand)): Shape[] | null {
	if (state.tool !== 'brush' && state.tool !== 'blob') return null;
	if (points.length < 2) return [];
	if (kept && kept.points === points && kept.count === points.length && kept.state === state && kept.hand === hand) return kept.shapes;
	const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state.tool === 'blob' && !hand ? { ...state, blobSmoothing: false } : state, z, smoothing);
	kept = { points, count: points.length, state, hand, shapes: shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal] };
	return kept.shapes;
}
