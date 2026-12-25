import { useCallback } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { exportPieces } from '../components/strata/canvas/exportLazy';
import { useTranslation } from '../i18n';
import { clipboardReady } from '../utils/clipboardReady';
import { withPiece } from '../utils/lazyPiece';
import { shortNotices } from '../utils/shortNotices';

/**
 * Ctrl/Cmd+C in DRAW and the «Copiar» button: the active layer, or every visible one, into the clipboard (canvas/copyLayer.ts),
 * within the key press or the tap, which the browser asks for. `brief`: with the short notices of the button.
 */
export function useCopyLayer(brief = false): () => void {
	const { getState } = useStrata();
	const { t } = useTranslation();
	return useCallback(() => {
		if (clipboardReady(getState())) withPiece(exportPieces, t, () => exportPieces.now()!.copyLayers({ getState, t: brief ? shortNotices(t) : t }));
	}, [getState, t, brief]);
}
