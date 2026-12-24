import { useEffect } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n';
import { whatIsPasted } from '../utils/clipboardRead';
import { clipboardReady } from '../utils/clipboardReady';
import { importPieces } from '../utils/importLazy';
import { shouldIgnoreGlobalKey } from '../utils/keyboardShortcuts';
import { copyUnderWay } from '../utils/layerClipboard';
import { withPiece } from '../utils/lazyPiece';

/**
 * Ctrl/Cmd+V in DRAW: what is in the clipboard, into the drawing (utils/pasteIn.ts). The `paste` event gives it without
 * asking for permission, and only while it lasts: it is read here, before anything is waited for.
 */
export function usePasteLayer(): void {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();

	useEffect(() => {
		const onPaste = (e: ClipboardEvent) => {
			if (e.defaultPrevented || !e.clipboardData || !clipboardReady(getState())) return;
			if (shouldIgnoreGlobalKey({ key: 'v' }, { textSessionActive: false, animationBlocking: false })) return;
			e.preventDefault();
			const given = whatIsPasted(e.clipboardData), copying = copyUnderWay();
			withPiece(importPieces, t, () => { void importPieces.now()!.pasteIn({ dispatch, getState, t }, given, copying); });
		};
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	}, [dispatch, getState, t]);
}
