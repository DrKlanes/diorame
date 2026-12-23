import { useCallback, useEffect, useRef, useSyncExternalStore, type MutableRefObject } from 'react';
import { toast } from 'sonner';
import { getGrungeImage, getGrungeStatus, requestGrunge, showsGrunge, subscribeGrunge } from '../components/strata/canvas/grungeTexture';
import { useTranslation } from '../i18n';
import type { AppState } from '../types/strataTypes';
import { useCanvasWait } from './useCanvasWait';

const RETRY_MS = 15_000;

/**
 * Downloads the Grunge texture the first time the project has the effect on, and hands it to the live canvas through `imageRef`.
 * Slow: a canvas wait. Failed: said once, and tried again by itself while the effect is on.
 * Returns what an export calls when it is cancelled for lack of the texture.
 */
export function useGrungeTexture(state: AppState, imageRef: MutableRefObject<HTMLImageElement | null>): () => void {
	const { t } = useTranslation();
	const status = useSyncExternalStore(subscribeGrunge, getGrungeStatus);
	const on = state.postProcessingEnabled.grunge;
	const visible = showsGrunge(state) && !state.isExporting;
	const toldRef = useRef(false);

	useEffect(() => {
		const hand = () => { imageRef.current = getGrungeImage(); };
		hand();
		return subscribeGrunge(hand);
	}, [imageRef]);

	useEffect(() => {
		if (on) requestGrunge();
		else toldRef.current = false;
	}, [on, visible]);

	useEffect(() => {
		if (!on || status !== 'failed') return;
		const timer = setTimeout(requestGrunge, RETRY_MS);
		window.addEventListener('online', requestGrunge);
		return () => { clearTimeout(timer); window.removeEventListener('online', requestGrunge); };
	}, [on, status]);

	useEffect(() => {
		// Asked again: turning the effect on, or coming to CINEMA, has just started another try.
		if (!visible || getGrungeStatus() !== 'failed' || toldRef.current) return;
		toldRef.current = true;
		toast.warning(t('toast.grunge.failedTitle'), { description: t('toast.grunge.failedDesc'), duration: 8000 });
	}, [visible, status, t]);

	useCanvasWait(visible && status === 'loading' && !toldRef.current, { title: 'fx.texture.grunge.loading', endAtOnce: !visible });

	return useCallback(() => {
		toldRef.current = true;
		toast.error(t('toast.export.grungeMissingTitle'), { description: t('toast.export.grungeMissingDesc'), duration: 8000 });
	}, [t]);
}
