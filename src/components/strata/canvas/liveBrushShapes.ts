import { buildStrokeShapes } from './commitStroke';
import { onceEach, smoothOutline } from '../../../utils/closedSmoothing';
import { penOf } from '../../../utils/eraserStroke';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { brushSmoothingFor, pxPerWorldOf, type BrushSmoothing } from '../../../utils/strokeSmoothing';
import type { CommitStrokeState } from './commitStroke';
import type { Point, Shape } from '../../../types/strataTypes';

let kept: { points: Point[]; count: number; state: CommitStrokeState; hand: Point[] | null | undefined; shapes: Shape[] } | null = null;

/**
 * What the Pincel shows under the pen: the stroke that would stay if it lifted now, the same shapes the release commits, for
 * the painter of every shape. The same for the Eraser that works with a stroke, and for Blob in a layer with a gradient. Null for the
 * Eraser that works with a patch (liveHole). A single point shows nothing until it is
 * a dot. A long stroke of the Pincel is painted by stretches instead (growingStroke.ts).
 *
 * The Suavizado of Blob is for a closed outline: half way, the seam it looks for goes back and forth under the pen (up to 40 px).
 * As in a flat layer, the outline is the hand's until it is let go, or until it is held into a shape, which is closed.
 *
 * The last answer is kept: the loop paints on every frame, also while the pen rests or between two of its points.
 */
export function liveBrushShapes(points: Point[], state: CommitStrokeState, z: number, hand: Point[] | null | undefined, smoothing: BrushSmoothing | null = brushSmoothingFor(state, z, hand)): Shape[] | null {
	const { tool } = penOf(state);
	if (tool !== 'brush' && tool !== 'blob') return null;
	if (points.length < 2) return [];
	if (kept && kept.points === points && kept.count === points.length && kept.state === state && kept.hand === hand) return kept.shapes;
	const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, state.tool === 'blob' && !hand ? { ...state, blobSmoothing: false } : state, z, smoothing);
	kept = { points, count: points.length, state, hand, shapes: shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal] };
	return kept.shapes;
}

let hole: { points: Point[]; count: number; px: number; outline: Point[] } | null = null;

/** The outline the Eraser that works with a patch shows under the pen, and Blob in a flat layer: the hand's until it is let go, as above, so that what is
 *  drawn already does not move. Held into a shape (`hand`), with the Suavizado of the new interface, the one that will stay. */
export function liveHole(points: Point[], state: CommitStrokeState, z: number, hand?: Point[] | null): Point[] {
	if (!NEW_INTERFACE || !hand || !(state.tool === 'eraser' || state.tool === 'blob') || !state.blobSmoothing || points.length < 4) return points;
	const px = pxPerWorldOf(state, z);
	if (hole?.points !== points || hole.count !== points.length || hole.px !== px) hole = { points, count: points.length, px, outline: smoothOutline(onceEach(points), px) };
	return hole.outline;
}
