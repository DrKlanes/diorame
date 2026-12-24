import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useStrata } from '../components/strata/StrataContext';
import { exportPieces } from '../components/strata/canvas/exportLazy';
import { useTranslation } from '../i18n';
import { askForSvg, whatIsPasted } from '../utils/clipboardRead';
import { clipboardReady } from '../utils/clipboardReady';
import { shouldIgnoreGlobalKey } from '../utils/keyboardShortcuts';
import { useImageImport } from './useImageImport';

/** One notice, however many times it is pasted. */
const PASTE_TOAST = 'layer-pasted';

/**
 * Ctrl/Cmd+V in DRAW: what another app left in the clipboard, through the importers a dropped file goes through (their caps,
 * their notices, one undo step, the Move tool). An SVG comes in whole on one layer, so that it moves on its own. The `paste`
 * event gives it without asking for permission. What was copied in Diorame comes back as it was drawn (canvas/pasteOwn.ts).
 */
export function usePasteLayer(): void {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const { importPictures } = useImageImport();
	const pasting = useRef(false);

	useEffect(() => {
		const say = (what: 'figma' | 'text' | 'nothing') => toast(t(`toast.paste.${what}Title`), { id: PASTE_TOAST, description: t(`toast.paste.${what}Desc`), duration: 10000 });
		const bring = async (given: DataTransfer) => {
			let found = whatIsPasted(given);
			if (found.kind === 'svgToAsk') {
				const { files } = found, text = await askForSvg();
				found = text ? { kind: 'svg', text } : files.length ? { kind: 'files', files, loose: true } : { kind: 'nothing' };
			}
			if (found.kind !== 'svg' && found.kind !== 'files') { say(found.kind); return; }
			const ours = found.kind === 'svg' ? { svg: found.text } : found.loose ? { picture: found.files[0] } : null;
			// Without that piece (no network, just opened) it comes in as it would from any other app.
			const here = ours && await exportPieces.ask().catch(() => null);
			if (ours && here && await here.pasteOwn(ours, { getState, dispatch, t })) return;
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
