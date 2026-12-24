import { useCallback, useRef } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { exportPieces } from '../components/strata/canvas/exportLazy';
import { useTranslation } from '../i18n';
import { clipboardReady } from '../utils/clipboardReady';
import { withPiece } from '../utils/lazyPiece';

/** Ctrl/Cmd+C in DRAW: the active layer, or every visible one, into the clipboard (canvas/copyLayer.ts). */
export function useCopyLayer(): () => void {
	const { getState } = useStrata();
	const { t } = useTranslation();
	const copying = useRef(false);

	return useCallback(() => {
		const s = getState();
		if (copying.current || !clipboardReady(s)) return;
		withPiece(exportPieces, t, () => {
			copying.current = true;
			void exportPieces.now()!.copyLayers(s, t).finally(() => { copying.current = false; });
		});
	}, [getState, t]);
}
