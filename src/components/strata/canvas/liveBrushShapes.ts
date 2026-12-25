import { buildStrokeShapes } from './commitStroke';
import { brushSmoothingFor, type BrushSmoothing } from '../../../utils/strokeSmoothing';
import type { CommitStrokeState } from './commitStroke';
import type { Point, Shape } from '../../../types/strataTypes';

let kept: { points: Point[]; count: number; state: CommitStrokeState; hand: Point[] | null | undefined; shapes: Shape[] } | null = null;

/**
 * What the Pincel shows under the pen: the stroke that would stay if it lifted now, the same shapes the release commits, for
 * the painter of every shape. Null for the other tools. A single point shows nothing until it is a dot. A long stroke is
 * painted by stretches instead (growingStroke.ts).
 *
 * The last answer is kept: the loop paints on every frame, also while the pen rests or between two of its points.
 */
export function liveBrushShapes(points: Point[], state: CommitStrokeState, z: number, hand: Point[] | null | undefined, smoothing: BrushSmoothing | null = brushSmoothingFor(state, z, hand)): Shape[] | null {
	if (state.tool !== 'brush') return null;
	if (points.length < 2) return [];
	if (kept && kept.points === points && kept.count === points.length && kept.state === state && kept.hand === hand) return kept.shapes;
	const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state, z, smoothing);
	kept = { points, count: points.length, state, hand, shapes: shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal] };
	return kept.shapes;
}
