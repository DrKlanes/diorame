import { useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { useStrata } from '../components/strata/StrataContext';
import { exportPieces } from '../components/strata/canvas/exportLazy';
import { BASE_DEPTH_STEP } from '../constants/layers';
import { useTranslation } from '../i18n';
import { startCanvasWait } from '../utils/canvasWait';
import { clipboardReady } from '../utils/clipboardReady';
import { withPiece } from '../utils/lazyPiece';

/** One notice, however many times it is copied. */
const COPY_TOAST = 'layer-copied';

/** Ctrl/Cmd+C in DRAW: the active layer into the clipboard, as an SVG that Illustrator and Figma take as editable vector. */
export function useCopyLayer(): () => void {
	const { getState } = useStrata();
	const { t } = useTranslation();
	const copying = useRef(false);

	return useCallback(() => {
		const s = getState();
		if (copying.current || !clipboardReady(s)) return;
		const shapes = s.shapes.filter(x => x.zIndex === s.currentLayerIndex * -BASE_DEPTH_STEP);
		const nothing = () => toast(t('toast.copy.emptyTitle'), { id: COPY_TOAST, description: t('toast.copy.emptyDesc'), duration: 4000 });
		if (!shapes.length) { nothing(); return; }
		withPiece(exportPieces, t, () => {
			const { copyAsVector, NothingToCopyError } = exportPieces.now()!;
			copying.current = true;
			const wait = startCanvasWait({ title: 'viewport.copy.title', hint: 'viewport.copy.hint' });
			copyAsVector(shapes).then(doc => {
				toast.success(t('toast.copy.doneTitle'), { id: COPY_TOAST, description: t('toast.copy.doneDesc'), duration: 3000 });
				if (doc.fallbackChars) toast.warning(t('toast.export.vector.textFallbackTitle'), { description: t('toast.export.vector.textFallbackDesc', { count: doc.fallbackChars }), duration: 6000 });
				if (doc.failures) toast.warning(t('toast.export.vector.geometryFallbackTitle'), { description: t('toast.export.vector.geometryFallbackDesc', { count: doc.failures }), duration: 6000 });
			}, error => {
				if (error instanceof NothingToCopyError) { nothing(); return; }
				console.warn('[copy]', error);
				toast.error(t('toast.copy.errorTitle'), { id: COPY_TOAST, description: t('toast.copy.errorDesc'), duration: 6000 });
			}).finally(() => { copying.current = false; wait.end(); });
		});
	}, [getState, t]);
}
