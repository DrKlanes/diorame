import { useCallback, useEffect } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n';
import { askForClipboard, whatIsPasted } from '../utils/clipboardRead';
import { clipboardReady, copyUnderWay } from '../utils/clipboardReady';
import { importPieces } from '../utils/importLazy';
import { shouldIgnoreGlobalKey } from '../utils/keyboardShortcuts';
import { withPiece } from '../utils/lazyPiece';
import { shortNotices } from '../utils/shortNotices';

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

/**
 * The «Pegar» button: the same, for who has no keyboard. The browser gives the clipboard to a button only if it is asked, and
 * may ask the user (Safari, its «Pegar» bubble); it has to be asked within the tap, before anything else. Refused, nothing
 * happens. A copy that has not finished is what gets pasted: there is nothing to ask for.
 */
export function usePasteButton(): () => void {
	const { dispatch, getState } = useStrata();
	const { t } = useTranslation();
	return useCallback(() => {
		if (!clipboardReady(getState())) return;
		const copying = copyUnderWay(), asked = copying ? Promise.resolve({ kind: 'nothing' } as const) : askForClipboard();
		withPiece(importPieces, t, () => {
			void asked.then(given => given && importPieces.now()!.pasteIn({ dispatch, getState, t: shortNotices(t) }, given, copying));
		});
	}, [dispatch, getState, t]);
}
