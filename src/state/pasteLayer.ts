// Layers copied in Diorame, pasted: their shapes as they were drawn, in one undo step. All or none.
import { BASE_DEPTH_STEP } from '../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import { resolveLayerBrush, withInkSeed } from '../utils/layerBrush';
import { withBlockOnTop } from '../utils/layerDepth';
import { onPlane } from '../utils/mergeLayers';
import { movedHand } from '../utils/strokeHand';
import { addLayer, withActiveShown } from './layerNav';
import { pushHistory, createSnapshot } from './history';
import { landing, stepSeen } from './shapeLayers';
import type { CopiedLayer } from '../utils/layerClipboard';
import type { AppState, Point, Shape } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

/** The shapes onto the active layer, which is empty, with their brush pair and their gradient. */
function fill(base: AppState, { brush, renderMode, gradParams }: CopiedLayer, shapes: Shape[]): AppState {
	const layer = base.currentLayerIndex;
	const pair = resolveLayerBrush(shapes, layer, brush) ?? { thickness: base.currentBrushThickness, mode: base.brushMode };
	// With «Aplicar a todas» on, the layer is painted like the rest, and its own mode is what it goes back to.
	const kept = base.paletteApplyToAllActive ? base.paletteApplyToAllSnapshot : null;
	const own = <T,>(map: Record<number, T>, value: T) => ({ ...map, [layer]: value });
	return {
		...base,
		shapes: [...base.shapes, ...shapes],
		layerBrushSettings: own(base.layerBrushSettings, pair),
		currentBrushThickness: pair.thickness,
		brushMode: pair.mode,
		...(base.paletteApplyToAllActive ? {} : {
			layerRenderModes: own(base.layerRenderModes, renderMode),
			layerGradParams: own(base.layerGradParams, { ...gradParams }),
			paletteMode: renderMode,
		}),
		...(kept ? { paletteApplyToAllSnapshot: { layerRenderModes: own(kept.layerRenderModes, renderMode), layerGradParams: own(kept.layerGradParams, { ...gradParams }) } } : {}),
	};
}

/**
 * Back to front, where `landing` says, moved (dx, dy) as seen from the layer that ends up active: they keep the
 * places and the sizes they had with each other seen from the front one, and their distances in «Espacio».
 */
export function pasteLayers(state: AppState, action: Extract<Action, { type: 'PASTE_LAYERS' }>): AppState {
	const { layers, images, dx, dy } = action.payload;
	const land = landing(state, layers.length);
	if (!land) return state;
	const t = Date.now(), front = layers[layers.length - 1].index, step = stepSeen(state);
	// Groups of its own: under the layer it was copied from, both would act as one after «Acoplar abajo».
	const tag = '~' + t.toString(36);
	let next = land.onActive ? withActiveShown(state) : state;
	layers.forEach((copied, i) => {
		if (i > 0 || !land.onActive) next = addLayer({ ...next, currentLayerIndex: next.totalLayers - 1 });
		const zIndex = next.currentLayerIndex * -BASE_DEPTH_STEP || 0;
		// Layers left out between two of them (hidden, empty) bring them a step closer: DRAW would show the back one larger.
		const plane = DRAW_FOCAL_LENGTH + (land.top - next.currentLayerIndex) * step;
		const k = plane / (DRAW_FOCAL_LENGTH + (front - copied.index) * step);
		const mx = dx * plane / DRAW_FOCAL_LENGTH, my = dy * plane / DRAW_FOCAL_LENGTH;
		const move = (points: Point[]) => points.map(p => ({ ...p, x: p.x + mx, y: p.y + my }));
		next = fill(next, copied, copied.shapes.map(shape => {
			const s = k === 1 ? withInkSeed(shape) : onPlane(shape, zIndex, k);
			return {
				...s,
				// Its first two characters seed the wiggle of CINEMA (shapeWiggle): the copy trembles like the original.
				id: s.id.slice(0, 2) + crypto.randomUUID().slice(2),
				zIndex,
				t,
				...movedHand(s, [1, 0, 0, 1, mx, my]),
				points: move(s.points),
				...(s.group ? { group: s.group.map(g => g + tag) } : {}),
				...(s.originalPoints ? { originalPoints: move(s.originalPoints) } : {}),
				...(s.eraserPolygon ? { eraserPolygon: move(s.eraserPolygon) } : {}),
			};
		}));
	});
	const first = next.totalLayers - layers.length;
	if (layers.length > 1 && (!land.onActive || state.currentLayerIndex === state.totalLayers - 1)) {
		next = { ...next, layerPositions: withBlockOnTop(state.layerPositions, first, layers.map(l => l.position - layers[0].position)) };
	}
	next = { ...next, images: { ...images, ...next.images } };
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(next));
	return { ...next, history, historyIndex: index, isLayerSelected: true, moveAllLayers: false, isDirty: true };
}
