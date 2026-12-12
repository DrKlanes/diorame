import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner@2.0.3';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n/useTranslation';
import { canAddImage, referencedImages } from '../state/images';
import { MAX_IMAGES } from '../constants/imageImport';
import { pruneDecodedImages } from '../utils/imageAssets';
import type { Shape } from '../types/strataTypes';

/** Long side of a new picture on screen, as a share of the window's shorter side. */
const FIT = 0.6;

/**
 * Importing a picture as a layer (v3.30.0), from a drop on the window or the layers panel's button. The picture goes
 * onto the active layer if it is empty, else onto a new layer above it (one undo step), centred in the view, and the
 * Move tool is picked so it can be placed at once. A picture with no transparency gets a toast offering to remove its
 * background (utils/imagePixels.ts: automatic, no AI; one more undo step).
 */
export function useImageImport() {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const stateRef = useRef(state);
	stateRef.current = state;

	const removeBackgroundOf = useCallback(async (shapeId: string) => {
		const s = stateRef.current;
		const id = s.shapes.find(x => x.id === shapeId)?.image?.id;
		const asset = id ? s.images[id] : undefined;
		if (!asset) return;
		const pic = await import('../utils/imageImport').then(m => m.pictureWithoutBackground(asset)).catch(() => null);
		if (!pic) { toast.error(t('toast.image.noBackgroundTitle'), { description: t('toast.image.noBackgroundDesc') }); return; }
		dispatch({ type: 'REPLACE_IMAGE', payload: { shapeId, id: pic.id, asset: pic.asset, inks: pic.inks } });
		toast.success(t('toast.image.backgroundRemovedTitle'), { description: t('toast.image.backgroundRemovedDesc'), duration: 5000 });
	}, [dispatch, t]);

	const importPicture = useCallback(async (file: File) => {
		const s0 = stateRef.current;
		if (s0.isExporting) return;
		if (Object.keys(referencedImages(s0.shapes, s0.images)).length >= MAX_IMAGES) {
			toast.error(t('toast.image.tooManyTitle'), { description: t('toast.image.tooManyDesc', { count: MAX_IMAGES }) });
			return;
		}
		if (!canAddImage(s0)) {
			toast.error(t('toast.image.layersFullTitle'), { description: t('toast.image.layersFullDesc') });
			return;
		}
		const pic = await import('../utils/imageImport').then(m => m.readPictureFile(file)).catch(() => null);
		if (!pic) { toast.error(t('toast.image.unreadableTitle'), { description: t('toast.image.unreadableDesc') }); return; }
		const s = stateRef.current;
		// Centre of the view on the picture's layer plane (the camera sits on the active layer: scale 1 there).
		const zoom = s.drawingZoom || 1;
		const cx = -s.drawingPan.x / zoom, cy = -s.drawingPan.y / zoom;
		const side = Math.min(window.innerWidth, window.innerHeight) * FIT / zoom;
		const k = Math.min(1, side / Math.max(pic.asset.w, pic.asset.h));
		const hw = pic.asset.w * k / 2, hh = pic.asset.h * k / 2;
		const shapeId = 'image-' + pic.id;
		const shape: Shape = {
			id: shapeId,
			type: 'image',
			points: [{ x: cx - hw, y: cy - hh }, { x: cx + hw, y: cy - hh }, { x: cx + hw, y: cy + hh }, { x: cx - hw, y: cy + hh }],
			color: pic.inks[0]?.[0] ?? '#000000',
			zIndex: 0,
			image: { id: pic.id, inks: pic.inks },
		};
		dispatch({ type: 'ADD_IMAGE', payload: { asset: pic.asset, shape } });
		if (s.mode === 'drawing' && s.tool !== 'move') dispatch({ type: 'SET_TOOL', payload: 'move' });
		if (pic.opaque) {
			toast(t('toast.image.hasBackgroundTitle'), {
				description: t('toast.image.hasBackgroundDesc'),
				duration: 12000,
				action: { label: t('toast.image.removeBackground'), onClick: () => { void removeBackgroundOf(shapeId); } },
			});
		}
	}, [dispatch, t, removeBackgroundOf]);

	return { importPicture };
}

/** Lets go of the decoded pixels of pictures no longer in the project (a new or loaded drawing). Mounted once (App). */
export function useImageAssetsPrune() {
	const { state } = useStrata();
	useEffect(() => { pruneDecodedImages(state.images); }, [state.images]);
}
