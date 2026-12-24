// Ctrl/Cmd+V of what was copied in Diorame: the layers come back as they were drawn, with the sizes and the places they had
// with each other, centred in the view.
import { toast } from 'sonner';
import { MAX_IMAGES } from '../../../constants/imageImport';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../../../constants/renderConstants';
import { DRAWING_WEIGHT, weightOf } from '../../../constants/svgImport';
import { decodeImages } from '../../../utils/imageAssets';
import { importSpot, roomFor, strokeFinished } from '../../../utils/importSpot';
import { copiedHere, type CopiedLayer } from '../../../utils/layerClipboard';
import { layerIndexOf } from '../../../utils/layerDepth';
import { onPlane } from '../../../utils/mergeLayers';
import { inkOf } from './copyLayer';
import type { AppState, Shape } from '../../../types/strataTypes';
import type { Action } from '../../../types/strataActions';
import type { TranslationParams } from '../../../i18n';

type App = { getState: () => AppState; dispatch: (action: Action) => void; t: (key: string, params?: TranslationParams) => string };

/** One notice, however many times it is pasted (hooks/usePasteLayer.ts uses the same). */
const PASTE_TOAST = 'layer-pasted';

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

/** Whether what was pasted is the last copy made here; then it is brought in, or a notice says why not. */
export async function pasteOwn(pasted: { svg: string } | { picture: File }, { getState, dispatch, t }: App): Promise<boolean> {
	const copied = await copiedHere(pasted);
	if (!copied) return false;
	const { images } = copied;
	const no = (title: string, description: string, more = {}) => { toast.error(title, { id: PASTE_TOAST, description, ...more }); };
	const bring = async (layers: CopiedLayer[]): Promise<void> => {
		await strokeFinished(getState);
		const s = getState(), room = roomFor(s), count = layers.length, blank = !s.shapes.length;
		const shapes = layers.flatMap(l => l.shapes);
		if (s.isExporting) return;
		if (room.layers <= 0) { no(t('toast.image.layersFullTitle'), t('toast.paste.layersFullDesc')); return; }
		const inUse = new Set(s.shapes.map(x => x.image?.id));
		if (Object.keys(images).filter(id => !inUse.has(id)).length > room.images) { no(t('toast.image.tooManyTitle'), t('toast.image.tooManyDesc', { count: MAX_IMAGES })); return; }
		// As an SVG: a whole drawing on top of another is what makes one too heavy to move.
		if (copied.layers.length > 1 && !blank && weightOf(s.shapes) + weightOf(shapes) > DRAWING_WEIGHT) { no(t('toast.paste.tooHeavyTitle'), t('toast.paste.tooHeavyDesc'), { duration: 12000 }); return; }
		if (count > room.layers) {
			no(t('toast.paste.noRoomTitle', { count }), t('toast.paste.noRoomDesc', { free: room.layers }), {
				duration: 20000,
				action: { label: t('toast.svg.oneLayer'), onClick: () => { void bring([inOneLayer(layers)]); } },
			});
			return;
		}
		const front = layers[count - 1].index, { cx, cy } = importSpot(s);
		const ink = inkOf(shapes, z => seenFrom(front, layerIndexOf(z)));
		dispatch({ type: 'PASTE_LAYERS', payload: { layers, images, dx: ink ? cx - ink.x - ink.w / 2 : 0, dy: ink ? cy - ink.y - ink.h / 2 : 0 } });
		if (s.mode === 'drawing' && s.tool !== 'move') dispatch({ type: 'SET_TOOL', payload: 'move' });
		if (count < 2) {
			if (copied.layers.some(l => l.renderMode !== layers[0].renderMode)) toast(t('toast.layers.mergeGradient'), { duration: 3000 });
			return;
		}
		// Alone in the drawing, they are «Todas las capas»: one block, ready to be moved.
		if (blank && s.mode === 'drawing') dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: true });
		toast.success(t('toast.paste.manyTitle', { count }), { id: PASTE_TOAST, description: t(blank ? 'toast.paste.manyBlockDesc' : 'toast.paste.manyDesc'), duration: 5000 });
	};
	// Before their box is measured: a picture that is not decoded has none.
	await decodeImages(images);
	await bring(copied.layers);
	return true;
}
