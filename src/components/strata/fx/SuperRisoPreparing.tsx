import { useEffect, useSyncExternalStore } from 'react';
import { toast } from 'sonner@2.0.3';
import { useStrata } from '../StrataContext';
import { useTranslation } from '../../../i18n';
import { isSuperRisoPreparing, subscribeSuperRisoPreparing } from '../canvas/superRiso/preparing';

const TOAST_ID = 'superriso-preparing';
/** A warm start is ready within a frame or two: the notice only appears for a compile that really takes time. */
const SHOW_AFTER_MS = 250;

// Super Riso — the notice of Lab v23.31 while a technique compiles for the first time in this browser (canvas/superRiso/preparing.ts).
// Meanwhile CINEMA keeps painting without the effect. Shown only while the effect is really on screen: Super Riso on, FX on, CINEMA.
export function SuperRisoPreparing() {
	const { state } = useStrata();
	const { t } = useTranslation();
	const preparing = useSyncExternalStore(subscribeSuperRisoPreparing, isSuperRisoPreparing);
	const show = preparing && state.postProcessingEnabled.superRiso && state.fxMasterEnabled && state.mode === 'cinematic';
	const text = t('fx.superRiso.preparing');
	useEffect(() => {
		if (!show) { toast.dismiss(TOAST_ID); return; }
		const id = window.setTimeout(() => toast.loading(text, { id: TOAST_ID, duration: Infinity }), SHOW_AFTER_MS);
		return () => { window.clearTimeout(id); toast.dismiss(TOAST_ID); };
	}, [show, text]);
	return null;
}
