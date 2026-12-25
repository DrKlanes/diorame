import { toast } from 'sonner';
import { MAX_IMAGES } from '../constants/imageImport';
import { BASE_DEPTH_STEP } from '../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import { DRAWING_WEIGHT, weightOf } from '../constants/svgImport';
import { decodeImages } from './imageAssets';
import { importSpot, roomFor, strokeFinished, type Importing } from './importSpot';
import { onPlane } from './mergeLayers';
import type { Shape } from '../types/strataTypes';
import type { Copied, CopiedLayer } from './layerClipboard';

/** One notice, however many times it is pasted. */
export const PASTE_TOAST = 'layer-pasted';

let last: Promise<void> = Promise.resolve();
/** Two pastes in a row come in one after the other. */
export function inTurn(paste: () => Promise<void>): Promise<void> {
	const turn = last.then(paste);
	last = turn.catch(() => {});
	return turn;
}

/** How large the layer is seen from the front one. */
const seenFrom = (front: number, index: number) => DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + (front - index) * BASE_DEPTH_STEP);

/**
 * Several layers as one, the way «Acoplar con la capa de abajo» leaves them: on the plane of the front one, in order, with
 * the brush and the gradient of the back one. What erases, or is drawn inside or behind, only reaches what was on its layer.
 */
export function inOneLayer(layers: readonly CopiedLayer[]): CopiedLayer {
	const front = layers[layers.length - 1].index;
	return {
		...layers[0], index: 0, position: 0,
		shapes: layers.flatMap((layer, i) => {
			const k = seenFrom(front, layer.index);
			const apart = i > 0 && layer.shapes.some(s => s.isEraser || s.isDrawInside || s.isDrawBehind);
			return layer.shapes.map((shape): Shape => {
				const s = k === 1 ? { ...shape, zIndex: 0 } : onPlane(shape, 0, k);
				return apart ? { ...s, group: [`p${i}`, ...(s.group ?? [])] } : s;
			});
		}),
	};
}

/**
 * What was copied in Diorame comes back as it was drawn, at its size, centred in the view, or a notice says why not. All or
 * none: the layers that do not fit are offered as one.
 */
export async function bringOwn(on: Importing, copied: Copied, layers = copied.layers): Promise<void> {
	const { dispatch, getState, t } = on, { images, centre } = copied;
	const no = (title: string, description: string, more = {}) => { toast.error(title, { id: PASTE_TOAST, description, ...more }); };
	// Before they are seen: the frame of the Move tool does not know the box of a picture that is not decoded.
	await decodeImages(images);
	await strokeFinished(getState);
	const s = getState(), room = roomFor(s), count = layers.length, blank = !s.shapes.length;
	if (s.isExporting) return;
	if (room.layers <= 0) { no(t('toast.image.layersFullTitle'), t('toast.paste.layersFullDesc')); return; }
	const inUse = new Set(s.shapes.map(x => x.image?.id));
	if (Object.keys(images).filter(id => !inUse.has(id)).length > room.images) { no(t('toast.image.tooManyTitle'), t('toast.image.tooManyDesc', { count: MAX_IMAGES })); return; }
	// As an SVG: a whole drawing on top of another is what makes one too heavy to move.
	if (copied.layers.length > 1 && !blank && weightOf(s.shapes) + weightOf(layers.flatMap(l => l.shapes)) > DRAWING_WEIGHT) { no(t('toast.paste.tooHeavyTitle'), t('toast.paste.tooHeavyDesc'), { duration: 12000 }); return; }
	if (count > room.layers) {
		no(t('toast.paste.noRoomTitle', { count }), t('toast.paste.noRoomDesc', { free: room.layers }), {
			duration: 20000,
			action: { label: t('toast.svg.oneLayer'), onClick: () => { void inTurn(() => bringOwn(on, copied, [inOneLayer(layers)])); } },
		});
		return;
	}
	const { cx, cy } = importSpot(s);
	dispatch({ type: 'PASTE_LAYERS', payload: { layers, images, dx: cx - centre.x, dy: cy - centre.y } });
	if (s.mode === 'drawing' && s.tool !== 'move') dispatch({ type: 'SET_TOOL', payload: 'move' });
	if (count < 2) {
		if (copied.layers.some(l => l.renderMode !== layers[0].renderMode)) toast(t('toast.layers.mergeGradient'), { duration: 3000 });
		return;
	}
	// Alone in the drawing, they are «Todas las capas»: one block, ready to be moved.
	if (blank && s.mode === 'drawing') dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: true });
	toast.success(t('toast.paste.manyTitle', { count }), { id: PASTE_TOAST, description: blank ? t('toast.paste.manyBlockDesc') : undefined, duration: blank ? 5000 : 3000 });
}
