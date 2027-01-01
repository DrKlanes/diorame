// From the pointer
// samples of a finished brush / blob / eraser gesture to the shape(s) it commits. Pure — the
// handler still decides WHEN (pointerup, after the touch micro-stroke filter) and dispatches.
// Pinned by tests/commitStroke.test.ts.
import { generateStrokeForMode } from '../../../utils/strokeGenerators';
import { brushOutline } from '../../../utils/smallStroke';
import { onceEach, smoothOutline } from '../../../utils/closedSmoothing';
import { modeFields } from '../../../utils/layerBrush';
import { brushSmoothingFor, pxPerWorldOf, smoothSpine, strokeSeed, type BrushSmoothing } from '../../../utils/strokeSmoothing';
import { asEraser, penOf } from '../../../utils/eraserStroke';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { mirrorOf } from '../../../utils/symmetryAxis';
import type { AppState, Point, Shape } from '../../../types/strataTypes';

export type CommitStrokeState = Pick<AppState, 'tool' | 'blobSmoothing' | 'currentBrushThickness' | 'brushMode' | 'drawingZoom' | 'palette' | 'currentColorIndex' | 'isDrawInside' | 'isDrawBehind' | 'isSymmetryEnabled'>
	& Partial<Pick<AppState, 'brushSmoothing' | 'camera' | 'symmetryAxis' | 'eraser'>>;

/** Whether the stroke will take its light from what is seen of it (seenLight.ts). Today's interface lights it as a whole. */
export const isSeenLit = ({ isDrawInside, isDrawBehind }: Pick<AppState, 'isDrawInside' | 'isDrawBehind'>): boolean => NEW_INTERFACE && isDrawInside && !isDrawBehind;

/**
 * `shapeMirrored` only with symmetry on: the caller dispatches ADD_SHAPES for the pair, ADD_SHAPE otherwise.
 * `smoothing`: how the line of the Pincel is made, as the state says unless the points are a recognized shape.
 */
export const buildStrokeShapes = (points: Point[], state: CommitStrokeState, newZ: number, smoothing: BrushSmoothing | null = brushSmoothingFor(state, newZ)): { shapeOriginal: Shape; shapeMirrored?: Shape } => {
	const pen = penOf(state);
	if (pen !== state) {
		const { shapeOriginal, shapeMirrored } = buildStrokeShapes(points, pen, newZ, smoothing);
		return { shapeOriginal: asEraser(shapeOriginal), ...(shapeMirrored && { shapeMirrored: asEraser(shapeMirrored) }) };
	}
	// Ensure visibility for small shapes (dots/lines) since fill() requires area
	let finalPoints = [...points];
	const isBrushTool = state.tool === 'brush';

	// The Eraser of today's interface keeps its own, that leaves a peak where the outline closes.
	if ((state.tool === 'blob' || (NEW_INTERFACE && state.tool === 'eraser')) && state.blobSmoothing && finalPoints.length >= 4) {
		finalPoints = smoothOutline(onceEach(finalPoints), pxPerWorldOf(state, newZ));
	} else if (state.tool === 'eraser' && state.blobSmoothing && finalPoints.length >= 4) {
		const decimate = (pts: Point[], n: number): Point[] => {
			if (pts.length <= 4) return pts;
			const result: Point[] = [pts[0]];
			for (let i = n; i < pts.length - 1; i += n) {
				result.push(pts[i]);
			}
			result.push(pts[pts.length - 1]);
			return result;
		};
		const chaikinSmooth = (pts: Point[], iterations = 2): Point[] => {
			for (let iter = 0; iter < iterations; iter++) {
				const smoothed: Point[] = [pts[0]];
				for (let i = 0; i < pts.length - 1; i++) {
					smoothed.push({
						x: 0.75 * pts[i].x + 0.25 * pts[i + 1].x,
						y: 0.75 * pts[i].y + 0.25 * pts[i + 1].y
					});
					smoothed.push({
						x: 0.25 * pts[i].x + 0.75 * pts[i + 1].x,
						y: 0.25 * pts[i].y + 0.75 * pts[i + 1].y
					});
				}
				smoothed.push(pts[pts.length - 1]);
				pts = smoothed;
			}
			return pts;
		};
		finalPoints = chaikinSmooth(decimate(finalPoints, 3), 3);
	}

	let originalPoints: Point[] = [];
	const seed = isBrushTool ? strokeSeed(points, state.brushMode, smoothing) : null;

	if (isBrushTool) {
		finalPoints = [...smoothSpine(points, state.brushMode, state.currentBrushThickness, smoothing)];
		if (finalPoints.length === 1) {
			const p = finalPoints[0];
			finalPoints.push({ ...p, x: p.x + 0.1, y: p.y + 0.1 });
		}
		originalPoints = [...finalPoints];
		const thicknessVal = state.currentBrushThickness;
		finalPoints = brushOutline(state.brushMode, finalPoints, thicknessVal, undefined, seed?.inkSeed);
	} else if (finalPoints.length < 3) {
		const offset = 1.5 / (state.drawingZoom || 1);
		const last = finalPoints[finalPoints.length - 1];
		if (finalPoints.length === 1) {
			finalPoints.push({ ...last, x: last.x + offset, y: last.y + offset });
			finalPoints.push({ ...last, x: last.x - offset, y: last.y + offset });
		} else if (finalPoints.length === 2) {
			// Turn line into thin triangle
			finalPoints.push({ ...last, x: last.x + offset, y: last.y + offset });
		}
	}

	const isEraserTool = state.tool === 'eraser';
	const eraserPolygon = isEraserTool
		? generateStrokeForMode('tapered', finalPoints, state.currentBrushThickness)
		: undefined;
	const shapeProps = {
		color: state.palette[state.currentColorIndex],
		zIndex: newZ,
		isEraser: isEraserTool,
		isDrawInside: state.isDrawInside,
		isDrawBehind: state.isDrawBehind,
		...(!isEraserTool && isSeenLit(state) && { seenLight: true as const }),
		originalPoints: isBrushTool ? originalPoints : undefined,
		brushThickness: (isBrushTool || isEraserTool) ? state.currentBrushThickness : undefined,
		...(isBrushTool ? modeFields(state.brushMode) : { brushMode: undefined }),
		eraserPolygon: isEraserTool ? eraserPolygon : undefined,
		...seed,
	};
	const shapeOriginal: Shape = {
		id: crypto.randomUUID(),
		points: finalPoints,
		...shapeProps
	};

	const mirror = mirrorOf(state);
	if (mirror) {
		// For lines, we mirror the original points and then regenerate the taper
		let shapeMirrored: Shape;

		if (isBrushTool) {
			const mirroredOriginals = originalPoints.map(mirror.point);
			const thicknessVal = state.currentBrushThickness;
			const mirroredSeed = strokeSeed(points, state.brushMode, smoothing, mirror);
			const mirroredFinals = brushOutline(state.brushMode, mirroredOriginals, thicknessVal, undefined, mirroredSeed?.inkSeed);
			shapeMirrored = {
				id: crypto.randomUUID(),
				points: mirroredFinals,
				...shapeProps,
				originalPoints: mirroredOriginals,
				...mirroredSeed,
		};
		} else {
			shapeMirrored = {
				id: crypto.randomUUID(),
				points: finalPoints.map(mirror.point),
				...shapeProps,
				// H11: the eraser's polygon goes through the same mirror as its points.
				eraserPolygon: shapeProps.eraserPolygon?.map(mirror.point)
			};
		}
		return { shapeOriginal, shapeMirrored };
	}
	return { shapeOriginal };
};
