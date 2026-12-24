// Imported pictures: a picture is a shape of type 'image' on a layer (its 4 corners in `points`), and its
// pixels live once in AppState.images, outside the history. Adding one is one undo step; so is removing its background,
// which swaps the picture the shape points at (the old one stays in the map, so undo brings it back). The .dior and the
// autosave keep only the pictures some shape uses (referencedImages).
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { MAX_IMAGES } from '../constants/imageImport';
import { addLayer, withActiveShown } from './layerNav';
import { pushHistory, createSnapshot } from './history';
import type { AppState, ImageAsset, Shape, UIState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

/** Whether a picture can come in: the active layer is empty, or there is room for one more layer. */
export const canAddImage = (state: UIState): boolean =>
	!state.shapes.some(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP) || state.totalLayers < MAX_LAYERS;

/** One picture onto the drawing, without a history step: the active layer if empty (shown if it was hidden), else a new layer on top. */
function placeImage(state: AppState, asset: ImageAsset, shape: Shape): AppState {
	if (!shape.image || !canAddImage(state)) return state;
	// An empty active layer takes it; otherwise a new layer on top of the stack (as ADD_LAYER makes one above the top
	// layer), in the same step: a new picture is seen at once, and the panel's arrows send it back.
	const activeEmpty = !state.shapes.some(s => s.zIndex === state.currentLayerIndex * -BASE_DEPTH_STEP);
	const base = activeEmpty ? withActiveShown(state) : addLayer({ ...state, currentLayerIndex: state.totalLayers - 1 });
	const shapes = [...base.shapes, { ...shape, zIndex: base.currentLayerIndex * -BASE_DEPTH_STEP || 0, t: Date.now() }];
	return { ...base, shapes, images: { ...base.images, [shape.image.id]: asset } };
}

function commitImages(state: AppState, next: AppState): AppState {
	if (next === state) return state;
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot(next));
	return { ...next, history, historyIndex: index, isLayerSelected: true, isDirty: true };
}

export function addImage(state: AppState, action: Extract<Action, { type: 'ADD_IMAGE' }>): AppState {
	return commitImages(state, placeImage(state, action.payload.asset, action.payload.shape));
}

/**
 * Several pictures at once, in the order given (bottom first): each one on its own layer, the first on the
 * active layer if it is empty; those that no longer find a free layer are left out. One undo step for all.
 */
export function addImages(state: AppState, action: Extract<Action, { type: 'ADD_IMAGES' }>): AppState {
	let next = state;
	for (const { asset, shape } of action.payload.items) next = placeImage(next, asset, shape);
	return commitImages(state, next);
}

export function replaceImage(state: AppState, action: Extract<Action, { type: 'REPLACE_IMAGE' }>): AppState {
	const { shapeId, id, asset, inks, points } = action.payload;
	if (!state.shapes.some(s => s.id === shapeId && s.type === 'image')) return state;
	// `points`: a cut that also trimmed the picture to its visible box moves its corners in.
	const corners = points && points.length === 4 ? points : null;
	const shapes = state.shapes.map(s => (s.id === shapeId ? { ...s, color: inks[0]?.[0] ?? s.color, image: { id, inks }, ...(corners ? { points: corners } : {}) } : s));
	const { history, index } = pushHistory(state.history, state.historyIndex, createSnapshot({ ...state, shapes }));
	return { ...state, shapes, images: { ...state.images, [id]: asset }, history, historyIndex: index, isDirty: true };
}

let lastRef: { shapes: readonly Shape[]; images: Readonly<Record<string, ImageAsset>>; out: Record<string, ImageAsset> } | null = null;

/** The pictures some shape uses: what a .dior and the autosave write. The same inputs give the same object. */
export function referencedImages(shapes: readonly Shape[], images: Readonly<Record<string, ImageAsset>>): Record<string, ImageAsset> {
	if (lastRef && lastRef.shapes === shapes && lastRef.images === images) return lastRef.out;
	const out: Record<string, ImageAsset> = {};
	for (const s of shapes) {
		const id = s.image?.id;
		if (id && images[id]) out[id] = images[id];
	}
	lastRef = { shapes, images, out };
	return out;
}

const isAsset = (a: any): a is ImageAsset => !!a && typeof a === 'object' && typeof a.src === 'string'
	&& /^data:image\/(png|jpeg|webp);base64,/.test(a.src) && Number.isFinite(a.w) && a.w > 0 && Number.isFinite(a.h) && a.h > 0;

const isInks = (v: any): boolean => Array.isArray(v) && v.every((e: any) => Array.isArray(e) && e.length === 2
	&& typeof e[0] === 'string' && /^#[0-9a-f]{6}$/i.test(e[0]) && Number.isFinite(e[1]) && e[1] >= 0);

// Merged layers can hold several each, so more than MAX_IMAGES is possible; a file with hundreds is not a drawing, and each
// one costs its decoded pixels.
const MAX_FILE_IMAGES = MAX_IMAGES * 4;

/** Pictures a payload lists without their pixels: LOAD_PROJECT leaves them out, and whoever opens it says so. */
export function lostPictures(json: any): number {
	const pics = json.images && typeof json.images === 'object' ? json.images : {};
	return Array.isArray(json.shapes) ? json.shapes.filter((s: any) => s?.type === 'image' && !pics[s?.image?.id]).length : 0;
}

/**
 * LOAD_PROJECT's reader of the pictures: a picture shape needs its 4 corners and a readable picture, or it is left out
 * (older apps draw it as a filled quad of its colour); the map keeps only well-formed pictures a shape uses.
 */
export function readImages(shapes: Shape[], raw: unknown): { shapes: Shape[]; images: Record<string, ImageAsset> } {
	const map = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
	const images: Record<string, ImageAsset> = {};
	const kept = shapes.filter(s => {
		if (s.type !== 'image') return true;
		const id = s.image?.id;
		const a = typeof id === 'string' ? map[id] : undefined;
		if (!id || s.points.length !== 4 || !isInks(s.image!.inks) || !isAsset(a)) return false;
		if (!images[id] && Object.keys(images).length >= MAX_FILE_IMAGES) return false;
		images[id] = { src: a.src, w: a.w, h: a.h };
		return true;
	});
	return { shapes: kept.length === shapes.length ? shapes : kept, images };
}
