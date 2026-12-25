import { buildStrokeShapes } from './commitStroke';
import { brushSmoothingFor } from '../../../utils/strokeSmoothing';
import type { AppState, Point, Shape } from '../../../types/strataTypes';

let kept: { points: Point[]; count: number; state: AppState; hand: Point[] | null | undefined; shapes: Shape[] } | null = null;

/**
 * With the Suavizado of the Pincel on, what is seen under the pen is the stroke that would stay if it lifted now: the same
 * shapes the release commits, for the painter of every shape. Null when the stroke is to be painted as always
 * (renderLiveStroke.ts): the switch off, another tool, or a single point, which shows nothing until it is a dot.
 *
 * The last answer is kept: the loop paints on every frame, also while the pen rests or between two of its points.
 */
export function smoothedLiveShapes(points: Point[], state: AppState, z: number, hand: Point[] | null | undefined): Shape[] | null {
	const smoothing = points.length > 1 ? brushSmoothingFor(state, z, hand) : null;
	if (!smoothing) return null;
	if (kept && kept.points === points && kept.count === points.length && kept.state === state && kept.hand === hand) return kept.shapes;
	const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state, z, smoothing);
	kept = { points, count: points.length, state, hand, shapes: shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal] };
	return kept.shapes;
}
