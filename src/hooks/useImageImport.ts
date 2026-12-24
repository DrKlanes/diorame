import { useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n/useTranslation';
import { referencedImages } from '../state/images';
import { MAX_IMAGES } from '../constants/imageImport';
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { byFileNumber } from '../utils/fileOrder';
import { pruneDecodedImages } from '../utils/imageAssets';
import { openImageAdjust } from '../utils/imageAdjust';
import { isPsdFile, readPsdFile } from '../utils/psdImport';
import { startCanvasWait } from '../utils/canvasWait';
import { reloadOrStay } from '../utils/reloadFresh';
import type { AppState, Shape } from '../types/strataTypes';
import type { ImportedPicture } from '../utils/imageImport';

const PSD_TOAST = 'psd-unavailable';

/** Long side of a new picture (or of a PSD's document) on screen, as a share of the window's shorter side. */
const FIT = 0.6;

type Pic = ImportedPicture & { id: string };
/** Where a picture sits in its source document (a PSD); without one, each picture is centred on its own. */
type Box = { x: number; y: number; w: number; h: number };

/** Free picture slots and free layers for an import (the active layer counts when empty). */
function roomFor(s: AppState): { images: number; layers: number } {
	const activeEmpty = !s.shapes.some(x => x.zIndex === s.currentLayerIndex * -BASE_DEPTH_STEP);
	return {
		images: MAX_IMAGES - Object.keys(referencedImages(s.shapes, s.images)).length,
		layers: MAX_LAYERS - s.totalLayers + (activeEmpty ? 1 : 0),
	};
}

/**
 * Importing pictures as layers, from a drop on the window or the layers panel's button. A picture goes onto
 * the active layer if it is empty, else onto a new layer on top (one undo step), centred in the view, and the Move tool
 * is picked so it can be placed at once. A picture with no transparency gets a toast offering to remove its background
 * (modals/ImageAdjustPanel.tsx; automatic, no AI; one undo step).
 * Several pictures at once (ADD_IMAGES: one layer each, ordered by the number in the name, one undo step), and
 * a PSD, whose top-level layers and groups come in as pictures in register (utils/psdCompose.ts); more than 10 → warning.
 */
export function useImageImport() {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();

	/** Adds the pictures, bottom first, in one undo step. `doc`: the source document they share (PSD). */
	const place = useCallback((pics: Pic[], boxes: Box[] | null, doc: { w: number; h: number } | null) => {
		const s = getState();
		// Centre of the view on the picture's layer plane (the camera sits on the active layer: scale 1 there). All the
		// pictures of one import share the scale, so layers exported at one size (or a PSD's) stay in register.
		// In CINEMA, the view DRAW was left with: that is where the picture will be looked for.
		const view = s.mode === 'cinematic' && s.otherView ? s.otherView : { zoom: s.drawingZoom, pan: s.drawingPan };
		const zoom = view.zoom || 1;
		const cx = -view.pan.x / zoom, cy = -view.pan.y / zoom;
		const side = Math.min(window.innerWidth, window.innerHeight) * FIT / zoom;
		const longest = doc ? Math.max(doc.w, doc.h) : Math.max(...pics.map(p => Math.max(p.asset.w, p.asset.h)));
		const k = Math.min(1, side / longest);
		const items = pics.map((pic, i) => {
			const b = boxes?.[i];
			const x0 = b && doc ? cx + (b.x - doc.w / 2) * k : cx - pic.asset.w * k / 2;
			const y0 = b && doc ? cy + (b.y - doc.h / 2) * k : cy - pic.asset.h * k / 2;
			const x1 = x0 + (b ? b.w : pic.asset.w) * k, y1 = y0 + (b ? b.h : pic.asset.h) * k;
			const shape: Shape = {
				id: 'image-' + pic.id,
				type: 'image',
				points: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
				color: pic.inks[0]?.[0] ?? '#000000',
				zIndex: 0,
				image: { id: pic.id, inks: pic.inks },
			};
			return { asset: pic.asset, shape };
		});
		if (items.length === 1) dispatch({ type: 'ADD_IMAGE', payload: items[0] });
		else dispatch({ type: 'ADD_IMAGES', payload: { items } });
		if (s.mode === 'drawing' && s.tool !== 'move') dispatch({ type: 'SET_TOOL', payload: 'move' });
		return items.map(it => it.shape.id);
	}, [dispatch, getState]);

	const importPsd = useCallback(async (file: File) => {
		const room = roomFor(getState());
		const wait = startCanvasWait({ title: 'viewport.psd.title', hint: 'viewport.psd.hint' });
		const reader = await import('../utils/imageImport');
		const out = await readPsdFile(file).catch(() => ({ kind: 'read' as const }));
		if (out.kind !== 'ok') {
			wait.end({ atOnce: true });
			if (out.kind === 'tooMany') toast.error(t('toast.psd.tooManyTitle', { count: out.count }), { description: t('toast.psd.tooManyDesc', { max: MAX_LAYERS }), duration: 12000 });
			else if (out.kind === 'tooBig') {
				const many = (out.count ?? 0) > MAX_LAYERS ? ' ' + t('toast.psd.tooBigManyDesc', { count: out.count ?? 0, max: MAX_LAYERS }) : '';
				toast.error(t('toast.psd.tooBigTitle'), { description: t('toast.psd.tooBigDesc') + many, duration: many ? 12000 : undefined });
			}
			else if (out.kind === 'empty') toast.error(t('toast.psd.emptyTitle'), { description: t('toast.psd.emptyDesc') });
			else if (out.kind === 'unavailable') toast.error(t('toast.psd.unavailableTitle'), {
				id: PSD_TOAST,
				description: t('toast.psd.unavailableDesc'),
				duration: 20000,
				action: {
					label: t('pwa.update.reload'),
					// The toast stays, without its button, while the new version installs: it can take half a minute.
					onClick: e => {
						e.preventDefault();
						toast.loading(t('pwa.update.reloading'), { id: PSD_TOAST, description: undefined, duration: Infinity, action: undefined });
						// Still here: unsaved changes, and the browser's question was answered no.
						void reloadOrStay().then(() => toast.dismiss(PSD_TOAST));
					},
				},
			});
			else toast.error(t('toast.psd.unreadableTitle'), { description: t('toast.psd.unreadableDesc') });
			return;
		}
		const fit = Math.min(room.images, room.layers);
		if (out.parts.length > fit) {
			wait.end({ atOnce: true });
			toast.error(t('toast.psd.noRoomTitle', { count: out.parts.length }), { description: t('toast.psd.noRoomDesc', { free: Math.max(0, fit) }), duration: 12000 });
			return;
		}
		const pics: Pic[] = [], boxes: Box[] = [];
		for (const part of out.parts) {
			const pic = await reader.readPictureFile(new File([part.png], (part.name || 'layer') + '.png', { type: 'image/png' })).catch(() => null);
			if (pic) { pics.push(pic); boxes.push(part); }
		}
		wait.end();
		if (!pics.length) { toast.error(t('toast.psd.unreadableTitle'), { description: t('toast.psd.unreadableDesc') }); return; }
		place(pics, boxes, { w: out.width, h: out.height });
		const lost = [out.lost.effects && t('toast.psd.lostEffects'), out.lost.adjustments && t('toast.psd.lostAdjustments'), out.lost.blend && t('toast.psd.lostBlend')].filter(Boolean);
		toast(t('toast.psd.doneTitle', { count: pics.length }), {
			description: lost.length ? t('toast.psd.doneLostDesc', { list: lost.join(', ') }) : t('toast.psd.doneDesc'),
			duration: lost.length ? 12000 : 5000,
		});
	}, [place, t, getState]);

	const importPictures = useCallback(async (files: readonly File[]) => {
		const s0 = getState();
		if (s0.isExporting || files.length === 0) return;
		const room = roomFor(s0);
		if (room.images <= 0) {
			toast.error(t('toast.image.tooManyTitle'), { description: t('toast.image.tooManyDesc', { count: MAX_IMAGES }) });
			return;
		}
		if (room.layers <= 0) {
			toast.error(t('toast.image.layersFullTitle'), { description: t('toast.image.layersFullDesc') });
			return;
		}
		// A PSD comes in alone: its layers are the import.
		const psd = files.find(isPsdFile);
		if (psd) { await importPsd(psd); return; }
		// Several at once: by the number in the name, 1 at the bottom; those that do not fit are left out.
		const ordered = byFileNumber(files);
		const fit = Math.min(room.images, room.layers);
		const taken = ordered.slice(0, fit), left = ordered.slice(fit);
		const reader = await import('../utils/imageImport');
		const pics: Pic[] = [];
		let unreadable = 0;
		// One at a time: each decode holds a full-size bitmap (iPad memory).
		for (const file of taken) {
			const pic = await reader.readPictureFile(file).catch(() => null);
			if (pic) pics.push(pic); else unreadable++;
		}
		if (unreadable) toast.error(t('toast.image.unreadableTitle'), { description: t('toast.image.unreadableDesc') });
		if (left.length) {
			toast.error(t('toast.image.leftOutTitle', { count: left.length }), {
				description: t('toast.image.leftOutDesc', { names: left.map(f => f.name).join(', '), count: MAX_IMAGES, layers: MAX_LAYERS }),
				duration: 12000,
			});
		}
		if (!pics.length) return;
		const ids = place(pics, null, null);
		const opaque = ids.filter((_, i) => pics[i].opaque);
		if (opaque.length) {
			toast(t('toast.image.hasBackgroundTitle'), {
				description: opaque.length > 1 ? t('toast.image.hasBackgroundManyDesc', { count: opaque.length }) : t('toast.image.hasBackgroundDesc'),
				duration: 12000,
				action: { label: t('toast.image.removeBackground'), onClick: () => openImageAdjust(opaque[0]) },
			});
		}
	}, [importPsd, place, t, getState]);

	const importPicture = useCallback((file: File) => importPictures([file]), [importPictures]);

	return { importPicture, importPictures };
}

/** Lets go of the decoded pixels of pictures no longer in the project (a new or loaded drawing). Mounted once (App). */
export function useImageAssetsPrune() {
	const { state } = useStrata();
	useEffect(() => { pruneDecodedImages(state.images); }, [state.images]);
}
