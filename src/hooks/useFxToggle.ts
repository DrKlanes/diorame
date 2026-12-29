import { toast } from 'sonner';
import { analytics } from '../analytics/analytics';
import { isWebGL2Available } from '../components/strata/canvas/superRiso/flag';
import { setSuperRisoSessionOff } from '../components/strata/canvas/superRiso/failure';
import { useStrata } from '../components/strata/StrataContext';
import { useTranslation } from '../i18n';
import type { PostProcessingEnabled } from '../types/strataTypes';
import { useSuperRisoSessionOff } from './useSuperRisoSessionOff';

/**
 * Turning an effect of CINEMA on or off, from the FX panel (fx/FXPanel.tsx) or from the row of the new interface
 * (newui/cinema/EffectRow.tsx). `on`: the ones that are shown as on. After an engine failure Super Riso shows off for the
 * session while the project keeps its setting (canvas/superRiso/failure.ts). `toggle` says whether it did it: without
 * WebGL2 Super Riso cannot be turned on. It counts an effect as applied when it is turned on, unless `count` is false.
 */
export function useFxToggle() {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const isSessionOff = useSuperRisoSessionOff();
	const on: PostProcessingEnabled = isSessionOff ? { ...state.postProcessingEnabled, superRiso: false } : state.postProcessingEnabled;

	const toggle = (key: keyof PostProcessingEnabled, count = !on[key]): boolean => {
		if (key === 'superRiso' && !on.superRiso && !isWebGL2Available()) {
			toast.warning(t('fx.superRiso.noWebgl2'));
			return false;
		}
		if (count) analytics.filterApplied(key);
		if (key === 'superRiso' && isSessionOff) {
			// Switching it on again: the project may still have it on, and then there is nothing to dispatch.
			setSuperRisoSessionOff(false);
			if (state.postProcessingEnabled.superRiso) return true;
		}
		dispatch({ type: 'TOGGLE_FX', payload: key });
		return true;
	};
	return { on, toggle };
}
