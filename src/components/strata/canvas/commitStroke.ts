// From the pointer
// samples of a finished brush / blob / eraser gesture to the shape(s) it commits. Pure — the
// handler still decides WHEN (pointerup, after the touch micro-stroke filter) and dispatches.
// Pinned by tests/commitStroke.test.ts.
import { generateStrokeForMode } from '../../../utils/strokeGenerators';
import { brushOutline } from '../../../utils/smallStroke';
import { smoothOutline } from '../../../utils/closedSmoothing';
import { brushSmoothingFor, pxPerWorldOf, smoothGrain, smoothSpine, type BrushSmoothing } from '../../../utils/strokeSmoothing';
import type { AppState, Point, Shape } from '../../../types/strataTypes';

export type CommitStrokeState = Pick<AppState, 'tool' | 'blobSmoothing' | 'currentBrushThickness' | 'brushMode' | 'drawingZoom' | 'palette' | 'currentColorIndex' | 'isDrawInside' | 'isDrawBehind' | 'isSymmetryEnabled'>
	& Partial<Pick<AppState, 'brushSmoothing' | 'camera'>>;

/**
 * `shapeMirrored` only with symmetry on: the caller dispatches ADD_SHAPES for the pair, ADD_SHAPE otherwise.
 * `smoothing`: the Suavizado of the Pincel, that of the state unless the points are a recognized shape.
 */
export const buildStrokeShapes = (points: Point[], state: CommitStrokeState, newZ: number, smoothing: BrushSmoothing | null = brushSmoothingFor(state, newZ)): { shapeOriginal: Shape; shapeMirrored?: Shape } => {
		// Ensure visibility for small shapes (dots/lines) since fill() requires area
	let finalPoints = [...points];
	const isBrushTool = state.tool === 'brush';

	if (state.tool === 'blob' && state.blobSmoothing && finalPoints.length >= 4) {
		finalPoints = smoothOutline(finalPoints, pxPerWorldOf(state, newZ));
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
	const grain = isBrushTool ? smoothGrain(points, state.brushMode, state.currentBrushThickness, smoothing) : null;

	if (isBrushTool) {
		finalPoints = [...smoothSpine(points, state.brushMode, state.currentBrushThickness, smoothing)];
		if (finalPoints.length === 1) {
			const p = finalPoints[0];
			finalPoints.push({ ...p, x: p.x + 0.1, y: p.y + 0.1 });
		}
		originalPoints = [...finalPoints];
		const thicknessVal = state.currentBrushThickness;
		finalPoints = brushOutline(state.brushMode, finalPoints, thicknessVal, undefined, grain?.inkSeed, grain?.inkWobble);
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
		originalPoints: isBrushTool ? originalPoints : undefined,
		brushThickness: (isBrushTool || isEraserTool) ? state.currentBrushThickness : undefined,
		brushMode: isBrushTool ? state.brushMode : undefined,
		eraserPolygon: isEraserTool ? eraserPolygon : undefined,
		...grain,
	};
	const shapeOriginal: Shape = {
		id: crypto.randomUUID(),
		points: finalPoints,
		...shapeProps
	};

	if (state.isSymmetryEnabled) {
		// For lines, we mirror the original points and then regenerate the taper
		let shapeMirrored: Shape;

		if (isBrushTool) {
			const mirroredOriginals = originalPoints.map(p => ({ ...p, x: -p.x }));
			const thicknessVal = state.currentBrushThickness;
			const mirroredGrain = smoothGrain(points, state.brushMode, thicknessVal, smoothing, true);
			const mirroredFinals = brushOutline(state.brushMode, mirroredOriginals, thicknessVal, undefined, mirroredGrain?.inkSeed, mirroredGrain?.inkWobble);
			shapeMirrored = {
				id: crypto.randomUUID(),
				points: mirroredFinals,
				...shapeProps,
				originalPoints: mirroredOriginals,
				...mirroredGrain,
		};
		} else {
			shapeMirrored = {
				id: crypto.randomUUID(),
				points: finalPoints.map(p => ({ ...p, x: -p.x })),
				...shapeProps,
				// H11: the eraser's polygon goes through the same mirror as its points.
				eraserPolygon: shapeProps.eraserPolygon?.map(p => ({ ...p, x: -p.x }))
			};
		}
		return { shapeOriginal, shapeMirrored };
	}
	return { shapeOriginal };
};
