// What is done with the chosen layer (over the sheets, in its options and over the larger view), with the actions and the names of today's layer panel
// (layers/LayersPanel.tsx) and of «Espacio» (espacio/EspacioWindow.tsx).
import { useMemo, useState } from 'react';
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../../../../constants/layers';
import { useMergeLayerDown } from '../../../../hooks/useMergeLayerDown';
import { useTranslation } from '../../../../i18n';
import { openImageAdjust } from '../../../../utils/imageAdjust';
import { useStrata } from '../../StrataContext';
import type { GlyphName } from '../glyphs';

const OF_DRAW = ['duplicate', 'merge', 'delete', 'adjust'];

export type LayerKey = { id: string; name: string; shortcut?: string; icon: GlyphName; on?: boolean; off?: boolean; /** The sheet may end in another row, and the options stay under the hand. */ shifts?: boolean; /** It opens another panel: the options close. */ leaves?: boolean; act: () => void };

/** In CINEMA the layers are put in order and in depth and pinned: making, joining and deleting them is DRAW's. The frames of an
 *  animation do not change places there. `isOpen`: with the options of a layer open. */
export function useLayerKeys(isOpen: boolean): LayerKey[] {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const { canMerge, mergeDown } = useMergeLayerDown();
	const { currentLayerIndex: at, totalLayers, shapes } = state;
	const { empty, image } = useMemo(() => {
		const mine = shapes.filter(s => s.zIndex === at * -BASE_DEPTH_STEP);
		return { empty: mine.length === 0, image: mine.filter(s => s.type === 'image').pop()?.id };
	}, [shapes, at]);
	// The one of the images has its place on every layer while there is one in the drawing, and for as long as the options are open: as they go from
	// one layer to the next, it does not push the others.
	const some = useMemo(() => shapes.some(s => s.type === 'image'), [shapes]), [hasImages, setHasImages] = useState(some);
	if (some !== hasImages && (some || !isOpen)) setHasImages(some);
	const pinned = state.locked3DLayers.includes(at);
	const inCinema = state.mode === 'cinematic', isAnimation = state.isAnimationMode;
	// MOVE_LAYER_TO takes the layer in focus with it, that in CINEMA is seen.
	const swap = (to: number) => dispatch({ type: inCinema ? 'MOVE_LAYER_TO' : 'REORDER_LAYERS', payload: { fromIndex: at, toIndex: to } });

	const keys: LayerKey[] = [
		{ id: 'up', name: t('layers.action.moveUp'), icon: 'up', shifts: true, off: at >= totalLayers - 1, act: () => swap(at + 1) },
		{ id: 'down', name: t('layers.action.moveDown'), icon: 'down', shifts: true, off: at <= 0, act: () => swap(at - 1) },
		{ id: 'pin', name: isAnimation ? t(pinned ? 'layers.action.unpin.anim' : 'layers.action.pin.anim') : t(pinned ? 'layers.action.unpin' : 'layers.action.pin'), icon: 'pin', on: pinned, off: isAnimation && state.isAnimationPlaying, act: () => dispatch({ type: 'TOGGLE_3D_LOCK', payload: at }) },
		{ id: 'duplicate', name: t('layers.action.duplicate'), icon: 'duplicate', shifts: true, off: empty || totalLayers >= MAX_LAYERS, act: () => dispatch({ type: 'DUPLICATE_LAYER', payload: at }) },
		{ id: 'merge', name: t('layers.action.mergeDown'), shortcut: 'Shift+M', icon: 'merge', shifts: true, off: !canMerge, act: mergeDown },
		{ id: 'delete', name: t('layers.action.delete'), icon: 'trash', shifts: true, off: totalLayers <= 1, act: () => dispatch({ type: 'DELETE_CURRENT_LAYER' }) },
	];
	// In an animation the frame already is the only one there.
	if (!inCinema && !isAnimation) keys.push({ id: 'solo', name: t('layers.action.solo'), shortcut: 'S', icon: 'solo', on: state.isLayerSolo, act: () => dispatch({ type: 'SET_LAYER_SOLO', payload: !state.isLayerSolo }) });
	if (hasImages) keys.push({ id: 'adjust', name: t('layers.action.adjustImage'), icon: 'adjust', leaves: true, off: !image, act: () => { if (image) openImageAdjust(image); } });
	if (state.layerPositions !== null) keys.push({ id: 'spread', name: t('espacio.spread.tooltip'), icon: 'spread', act: () => dispatch({ type: 'RESET_LAYER_POSITIONS' }) });
	return inCinema ? keys.filter(k => !OF_DRAW.includes(k.id) && !(isAnimation && (k.id === 'up' || k.id === 'down'))) : keys;
}
