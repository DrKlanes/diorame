import { useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n/useTranslation';
import { MAX_IMAGES } from '../constants/imageImport';
import { MAX_LAYERS } from '../constants/layers';
import { isSvgFile } from '../constants/svgImport';
import { byFileNumber } from '../utils/fileOrder';
import { pruneDecodedImages } from '../utils/imageAssets';
import { openImageAdjust } from '../utils/imageAdjust';
import { importSpot, roomFor, strokeFinished } from '../utils/importSpot';
import { isPsdFile, readPsdFile } from '../utils/psdImport';
import { startCanvasWait } from '../utils/canvasWait';
import { reloadAction } from '../utils/reloadAction';
import { useSvgImport } from './useSvgImport';
import type { Shape } from '../types/strataTypes';
import type { ImportedPicture } from '../utils/imageImport';

const PSD_TOAST = 'psd-unavailable';

type Pic = ImportedPicture & { id: string };
/** Where a picture sits in its source document (a PSD); without one, each picture is centred on its own. */
type Box = { x: number; y: number; w: number; h: number };
/** For what is pasted, `oneLayer`: an SVG whole on one layer, and `note`: a sentence its notice also says. `among`: other files came with these. */
type How = { oneLayer?: boolean; note?: string; among?: boolean };

/**
 * Importing pictures as layers, from a drop on the window or the layers panel's button. A picture goes onto
 * the active layer if it is empty, else onto a new layer on top (one undo step), centred in the view, and the Move tool
 * is picked so it can be placed at once. A picture with no transparency gets a toast offering to remove its background
 * (modals/ImageAdjustPanel.tsx; automatic, no AI; one undo step).
 * Several pictures at once (ADD_IMAGES: one layer each, ordered by the number in the name, one undo step), and
 * a PSD, whose top-level layers and groups come in as pictures in register (utils/psdCompose.ts); more than 10 → warning.
 * An SVG comes in as shapes, not as a picture (useSvgImport). Files of different kinds: the SVGs, then the PSDs, then the
 * pictures; what does not come in is told.
 */
export function useImageImport() {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const importSvg = useSvgImport();

	/** Adds the pictures, bottom first, in one undo step. `doc`: the source document they share (PSD). */
	const place = useCallback((pics: Pic[], boxes: Box[] | null, doc: { w: number; h: number } | null) => {
		const s = getState();
		// All the pictures of one import share the scale, so layers exported at one size (or a PSD's) stay in register.
		const { cx, cy, side } = importSpot(s);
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
				action: reloadAction(PSD_TOAST, t),
			});
			else toast.error(t('toast.psd.unreadableTitle'), { description: t('toast.psd.unreadableDesc') });
			return;
		}
		const noRoom = () => {
			const room = roomFor(getState()), fit = Math.min(room.images, room.layers);
			if (out.parts.length <= fit) return false;
			wait.end({ atOnce: true });
			toast.error(t('toast.psd.noRoomTitle', { count: out.parts.length }), { description: t('toast.psd.noRoomDesc', { free: Math.max(0, fit) }), duration: 12000 });
			return true;
		};
		if (noRoom()) return;
		const pics: Pic[] = [], boxes: Box[] = [];
		for (const part of out.parts) {
			const pic = await reader.readPictureFile(new File([part.png], (part.name || 'layer') + '.png', { type: 'image/png' })).catch(() => null);
			if (pic) { pics.push(pic); boxes.push(part); }
		}
		await strokeFinished(getState);
		// That stroke may have taken the empty layer.
		if (noRoom()) return;
		wait.end();
		if (!pics.length) { toast.error(t('toast.psd.unreadableTitle'), { description: t('toast.psd.unreadableDesc') }); return; }
		place(pics, boxes, { w: out.width, h: out.height });
		const lost = [out.lost.effects && t('toast.psd.lostEffects'), out.lost.adjustments && t('toast.psd.lostAdjustments'), out.lost.blend && t('toast.psd.lostBlend')].filter(Boolean);
		toast(t('toast.psd.doneTitle', { count: pics.length }), {
			description: lost.length ? t('toast.psd.doneLostDesc', { list: lost.join(', ') }) : t('toast.psd.doneDesc'),
			duration: lost.length ? 12000 : 5000,
		});
	}, [place, t, getState]);

	const importPictures = useCallback(async function importAll(files: readonly File[], how: How = {}): Promise<void> {
		const { oneLayer, note } = how;
		const s0 = getState();
		if (s0.isExporting || files.length === 0) return;
		const svgs = files.filter(isSvgFile);
		if (svgs.length) {
			if (roomFor(s0).layers <= 0) {
				toast.error(t('toast.image.layersFullTitle'), { description: t('toast.svg.layersFullDesc') });
				return;
			}
			// Each one on its own, up to one whose notice offers another way in; if it is taken, the rest follow.
			const queue = byFileNumber(svgs);
			const from = async (i: number): Promise<void> => {
				for (; i < queue.length; i++) if (!await importSvg(queue[i], () => { void from(i + 1); }, oneLayer)) return;
			};
			await from(0);
			// The pictures dropped along with them.
			await importAll(files.filter(f => !isSvgFile(f)), { ...how, among: true });
			return;
		}
		const leftOut = (names: string[]) => {
			toast.error(t('toast.image.leftOutTitle', { count: names.length }), {
				description: t('toast.image.leftOutDesc', { names: names.join(', '), count: MAX_IMAGES, layers: MAX_LAYERS }),
				duration: 12000,
			});
		};
		/** How many pictures fit now; with none, it says so. */
		const fitting = () => {
			const room = roomFor(getState()), fit = Math.max(0, Math.min(room.images, room.layers));
			if (fit) return fit;
			if (how.among) leftOut(files.map(f => f.name));
			else if (room.images <= 0) toast.error(t('toast.image.tooManyTitle'), { description: t('toast.image.tooManyDesc', { count: MAX_IMAGES }) });
			else toast.error(t('toast.image.layersFullTitle'), { description: t('toast.image.layersFullDesc') });
			return 0;
		};
		const fit = fitting();
		if (!fit) return;
		// Each PSD on its own, its layers in register, and then the pictures dropped along with them.
		const psds = files.filter(isPsdFile);
		if (psds.length) {
			for (const psd of byFileNumber(psds)) await importPsd(psd);
			await importAll(files.filter(f => !isPsdFile(f)), { ...how, among: true });
			return;
		}
		// Several at once: by the number in the name, 1 at the bottom; those that do not fit are left out.
		const reader = await import('../utils/imageImport');
		const pics: Pic[] = [], names: string[] = [], left: string[] = [], unreadable: string[] = [];
		// One at a time: each decode holds a full-size bitmap (iPad memory).
		for (const file of byFileNumber(files)) {
			if (pics.length === fit) { left.push(file.name); continue; }
			const pic = await reader.readPictureFile(file).catch(() => null);
			if (pic) { pics.push(pic); names.push(file.name); } else unreadable.push(file.name);
		}
		await strokeFinished(getState);
		if (unreadable.length) {
			if (how.among || files.length > 1) toast.error(t('toast.image.notAllTitle'), { description: t('toast.image.notAllDesc', { names: unreadable.join(', ') }), duration: 12000 });
			else toast.error(t('toast.image.unreadableTitle'), { description: t('toast.image.unreadableDesc') });
		}
		if (!pics.length) return;
		// That stroke may have taken the empty layer.
		const fitNow = fitting();
		if (!fitNow) return;
		left.unshift(...names.slice(fitNow));
		pics.length = Math.min(pics.length, fitNow);
		if (left.length) leftOut(left);
		const ids = place(pics, null, null);
		const opaque = ids.filter((_, i) => pics[i].opaque);
		if (opaque.length) {
			toast(t('toast.image.hasBackgroundTitle'), {
				description: [opaque.length > 1 ? t('toast.image.hasBackgroundManyDesc', { count: opaque.length }) : t('toast.image.hasBackgroundDesc'), note].filter(Boolean).join(' '),
				duration: 12000,
				action: { label: t('toast.image.removeBackground'), onClick: () => openImageAdjust(opaque[0]) },
			});
		} else if (note) toast(t('toast.paste.pictureTitle'), { description: note, duration: 8000 });
	}, [importPsd, importSvg, place, t, getState]);

	const importPicture = useCallback((file: File) => importPictures([file]), [importPictures]);

	return { importPicture, importPictures };
}

/** Lets go of the decoded pixels of pictures no longer in the project (a new or loaded drawing). Mounted once (App). */
export function useImageAssetsPrune() {
	const { state } = useStrata();
	useEffect(() => { pruneDecodedImages(state.images); }, [state.images]);
}
