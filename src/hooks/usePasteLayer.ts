import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useStrata } from '../components/strata/StrataContext';
import { getLayerBoundingBox } from '../components/strata/canvas/transformUtils';
import { MAX_IMAGES } from '../constants/imageImport';
import { useTranslation } from '../i18n';
import { askForSvg, whatIsPasted } from '../utils/clipboardRead';
import { clipboardReady } from '../utils/clipboardReady';
import { decodeImages } from '../utils/imageAssets';
import { importSpot, roomFor, strokeFinished } from '../utils/importSpot';
import { shouldIgnoreGlobalKey } from '../utils/keyboardShortcuts';
import { copiedLayer, type CopiedLayer } from '../utils/layerClipboard';
import { useImageImport } from './useImageImport';

/** One notice, however many times it is pasted. */
const PASTE_TOAST = 'layer-pasted';

/**
 * Ctrl/Cmd+V in DRAW: what another app left in the clipboard, through the importers a dropped file goes through (their caps,
 * their notices, one undo step, the Move tool). An SVG comes in whole on one layer, so that it moves on its own. The `paste`
 * event gives it without asking for permission. A layer copied in Diorame comes back as it was drawn, at its size.
 */
export function usePasteLayer(): void {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const { importPictures } = useImageImport();
	const pasting = useRef(false);

	useEffect(() => {
		const say = (what: 'figma' | 'text' | 'nothing') => toast(t(`toast.paste.${what}Title`), { id: PASTE_TOAST, description: t(`toast.paste.${what}Desc`), duration: 10000 });
		const full = (title: string, description: string) => { toast.error(title, { id: PASTE_TOAST, description }); };
		const bringOwn = async ({ shapes, images, brush, renderMode, gradParams }: CopiedLayer) => {
			// Before its box is measured: a picture that is not decoded has none.
			await decodeImages(images);
			await strokeFinished(getState);
			const s = getState(), room = roomFor(s);
			if (s.isExporting) return;
			if (room.layers <= 0) { full(t('toast.image.layersFullTitle'), t('toast.paste.layersFullDesc')); return; }
			const inUse = new Set(s.shapes.map(x => x.image?.id));
			if (Object.keys(images).filter(id => !inUse.has(id)).length > room.images) { full(t('toast.image.tooManyTitle'), t('toast.image.tooManyDesc', { count: MAX_IMAGES })); return; }
			const box = getLayerBoundingBox(shapes), { cx, cy } = importSpot(s);
			dispatch({ type: 'PASTE_LAYER', payload: { shapes, images, brush, renderMode, gradParams, dx: box ? cx - box.cx : 0, dy: box ? cy - box.cy : 0 } });
			if (s.tool !== 'move') dispatch({ type: 'SET_TOOL', payload: 'move' });
		};
		const bring = async (given: DataTransfer) => {
			let found = whatIsPasted(given);
			if (found.kind === 'svgToAsk') {
				const { files } = found, text = await askForSvg();
				found = text ? { kind: 'svg', text } : files.length ? { kind: 'files', files, loose: true } : { kind: 'nothing' };
			}
			if (found.kind !== 'svg' && found.kind !== 'files') { say(found.kind); return; }
			const own = found.kind === 'svg' ? await copiedLayer({ svg: found.text }) : found.loose ? await copiedLayer({ picture: found.files[0] }) : null;
			if (own) { await bringOwn(own); return; }
			// «Todas las capas» would drag the whole drawing with what has just been pasted.
			if (getState().moveAllLayers) dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: false });
			if (found.kind === 'svg') await importPictures([new File([found.text], 'clipboard.svg', { type: 'image/svg+xml' })], { oneLayer: true });
			else await importPictures(found.files, { oneLayer: true, note: found.loose ? t('toast.paste.wasVectorDesc') : undefined });
		};
		const onPaste = (e: ClipboardEvent) => {
			if (e.defaultPrevented || !e.clipboardData || !clipboardReady(getState())) return;
			if (shouldIgnoreGlobalKey({ key: 'v' }, { textSessionActive: false, animationBlocking: false })) return;
			e.preventDefault();
			if (pasting.current) return;
			pasting.current = true;
			void bring(e.clipboardData).finally(() => { pasting.current = false; });
		};
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	}, [dispatch, getState, importPictures, t]);
}
