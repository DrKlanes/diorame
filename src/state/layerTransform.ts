// Moving, transforming and flipping a layer: the transform is baked into its shapes (outline and spine; text anchor
// and matrix), one undo step each. The eraser polygon follows only in transformLayer (H8 of docs/audit-2026-11.md).
import { BASE_DEPTH_STEP } from '../constants/layers';
import { bakeTextTransform, flipTextProps } from '../utils/textTransform';
import { enlargedSpine, resolveLayerBrush, withInkSeed } from '../utils/layerBrush';
import { movedHand } from '../utils/strokeHand';
import { pushHistory, createSnapshot } from './history';
import type { AppState, LayerTransform, Point, Shape } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

export function moveLayer(state: AppState, action: Extract<Action, { type: 'MOVE_LAYER' }>): AppState {
	const { layerIndex, deltaX, deltaY } = action.payload;
	// Nothing to move on an empty layer: no history step (an undo that changes nothing
	// feels broken, and it spends one of the MAX_HISTORY_STEPS). A layer holding only
	// eraser shapes is NOT empty and still moves.
	if (!state.shapes.some(s => s.zIndex === layerIndex * -BASE_DEPTH_STEP)) return state;
	const newShapes = state.shapes.map(unseeded => {
		if (unseeded.zIndex === layerIndex * -BASE_DEPTH_STEP) {
			const shape = withInkSeed(unseeded);
			const updatedShape = {
				...shape,
				...movedHand(shape, [1, 0, 0, 1, deltaX, deltaY]),
				points: shape.points.map(point => ({
					x: point.x + deltaX,
					y: point.y + deltaY,
					pressure: point.pressure
				}))
			};

			if (shape.originalPoints) {
				updatedShape.originalPoints = shape.originalPoints.map(point => ({
					x: point.x + deltaX,
					y: point.y + deltaY,
					pressure: point.pressure
				}));
			}
			// The eraser's polygon moves with it, as it already did on a resize.
			if (shape.eraserPolygon) {
				updatedShape.eraserPolygon = shape.eraserPolygon.map(point => ({
					x: point.x + deltaX,
					y: point.y + deltaY,
					pressure: point.pressure
				}));
			}
			return updatedShape;
		}
		return unseeded;
	});
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot({ ...state, shapes: newShapes }));
	return {
		...state,
		shapes: newShapes,
		history,
		historyIndex: index,
		isDirty: true,
	};
}

/** What a transform does to one shape (TRANSFORM_LAYER and TRANSFORM_ALL_LAYERS): rotation, uniform or per-axis scale, translation. */
export function transformShape(unseeded: Shape, transform: LayerTransform): Shape {
	const { rotation, scale, dx, dy, centerX, centerY } = transform;
	const sin = Math.sin(rotation);
	const cos = Math.cos(rotation);

	const shape = withInkSeed(unseeded);
	// Non-uniform deformation (squash & stretch), text included: its
	// anchor moves like any point and its matrix absorbs the stretch. When
	// scaleX/scaleY are absent (every legacy uniform transform), sx===sy===scale
	// and the formula below reduces to the original uniform bake byte-identically.
	const hasNonUniform = transform.scaleX !== undefined || transform.scaleY !== undefined;
	// Clamp ONLY the non-uniform axes to prevent flip/collapse (scale <= 0).
	// The uniform path is left untouched to preserve exact legacy behavior.
	const sx = hasNonUniform ? Math.max(0.01, transform.scaleX ?? scale) : scale;
	const sy = hasNonUniform ? Math.max(0.01, transform.scaleY ?? scale) : scale;

	// Handle Text specific transforms
	const newProps = shape.type === 'text'
		? bakeTextTransform(shape, { rotation, scale, sx, sy, nonUniform: hasNonUniform })
		: {};

	const transformPoint = (point: Point) => {
		// 1. Translate to origin
		const ox = point.x - centerX;
		const oy = point.y - centerY;

		// 2. Rotate & Scale (per-axis). sx===sy===scale reduces this to the
		//    original uniform formula exactly.
		const rx = (ox * cos - oy * sin) * sx;
		const ry = (ox * sin + oy * cos) * sy;

		// 3. Translate back & Apply delta
		return {
			x: rx + centerX + dx,
			y: ry + centerY + dy,
			pressure: point.pressure
		};
	};

	const updatedShape = {
		...shape,
		...newProps,
		...movedHand(shape, [cos * sx, -sin * sx, sin * sy, cos * sy, centerX + dx - (centerX * cos - centerY * sin) * sx, centerY + dy - (centerX * sin + centerY * cos) * sy]),
		points: shape.points.map(transformPoint)
	};

	if (shape.originalPoints) {
		updatedShape.originalPoints = enlargedSpine(shape.originalPoints, shape.originalPoints.map(transformPoint));
	}

	// #7: bake eraserPolygon with the SAME transformPoint so the eraser's SVG-export
	// mask/bounds stay coherent with the deformed points. Erasers are never text, so
	// under uniform scale this matches the canvas result (canvas always used `points`);
	// it only improves SVG export coherence (was stale before).
	if (shape.eraserPolygon) {
		updatedShape.eraserPolygon = shape.eraserPolygon.map(transformPoint);
	}

	// D3: the stored thickness follows the geometry in the three brush modes, as it
	// already did on a merge, so the slider keeps saying what is on the canvas and the next
	// re-style no longer snaps the stroke back to its old width. A per-axis stretch has no single
	// width: the geometric mean of the two factors. Stored exact, rounded only for display (D4).
	if (shape.brushThickness !== undefined) {
		updatedShape.brushThickness = shape.brushThickness * (hasNonUniform ? Math.sqrt(Math.abs(sx * sy)) : Math.abs(scale));
	}

	return updatedShape;
}

export function transformLayer(state: AppState, action: Extract<Action, { type: 'TRANSFORM_LAYER' }>): AppState {
	const { layerIndex, transform } = action.payload;
	// Same guard as MOVE_LAYER: an empty layer gets no history step.
	if (!state.shapes.some(s => s.zIndex === layerIndex * -BASE_DEPTH_STEP)) return state;

	const newShapes = state.shapes.map(shape => (shape.zIndex === layerIndex * -BASE_DEPTH_STEP ? transformShape(shape, transform) : shape));
	// The layer's pair follows its strokes, and the slider with it when the layer is the active one.
	const layerBrush = resolveLayerBrush(newShapes, layerIndex, state.layerBrushSettings[layerIndex]);
	const layerBrushSettings = layerBrush ? { ...state.layerBrushSettings, [layerIndex]: layerBrush } : state.layerBrushSettings;
	const slider = layerBrush && layerIndex === state.currentLayerIndex
		? { currentBrushThickness: layerBrush.thickness, brushMode: layerBrush.mode } : {};
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot({ ...state, shapes: newShapes, layerBrushSettings }));
	return {
		...state,
		shapes: newShapes,
		layerBrushSettings,
		...slider,
		history,
		historyIndex: index,
		isDirty: true,
	};
}

/** What a mirror about a vertical or horizontal axis does to one shape (FLIP_LAYER and FLIP_ALL_LAYERS). */
export function flipShape(unseeded: Shape, direction: 'horizontal' | 'vertical', centerX: number, centerY: number): Shape {
	const shape = withInkSeed(unseeded);

	const flipPoint = (point: Point): Point => {
		if (direction === 'horizontal') {
			return { ...point, x: 2 * centerX - point.x };
		} else {
			return { ...point, y: 2 * centerY - point.y };
		}
	};

	// Text mirrors for real, like every drawing on the layer
	const newProps: Partial<Shape> = shape.type === 'text' ? flipTextProps(shape, direction) : {};

	const updatedShape: Shape = {
		...shape,
		...newProps,
		...movedHand(shape, direction === 'horizontal' ? [-1, 0, 0, 1, 2 * centerX, 0] : [1, 0, 0, -1, 0, 2 * centerY]),
		points: shape.points.map(flipPoint)
	};
	// A seeded stroke remembers it was mirrored: its noise is laid along the normal, which a
	// flip turns over, so a later re-style draws it mirrored and the pattern stays. Two flips cancel.
	if (shape.inkSeed !== undefined) {
		if (shape.inkMirrored) delete updatedShape.inkMirrored;
		else updatedShape.inkMirrored = true;
	}

	if (shape.originalPoints) {
		updatedShape.originalPoints = shape.originalPoints.map(flipPoint);
	}
	// The eraser's polygon mirrors with it, as it already did on a resize.
	if (shape.eraserPolygon) {
		updatedShape.eraserPolygon = shape.eraserPolygon.map(flipPoint);
	}

	return updatedShape;
}

export function flipLayer(state: AppState, action: Extract<Action, { type: 'FLIP_LAYER' }>): AppState {
	const { layerIndex, direction, centerX, centerY } = action.payload;
	const layerZ = layerIndex * -BASE_DEPTH_STEP;

	const newShapes = state.shapes.map(shape => (shape.zIndex === layerZ ? flipShape(shape, direction, centerX, centerY) : shape));

	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot({ ...state, shapes: newShapes }));
	return {
		...state,
		shapes: newShapes,
		history,
		historyIndex: index,
		isDirty: true,
	};
}
