import { useEffect, useRef, useSyncExternalStore } from 'react';
import { toast } from 'sonner@2.0.3';
import { useStrata } from '../StrataContext';
import { useTranslation } from '../../../i18n';
import { getSuperRisoFailure, subscribeSuperRisoFailure, takeSuperRisoFailure, type SuperRisoFailureKind } from '../canvas/superRiso/failure';

const REASON: Readonly<Record<SuperRisoFailureKind, string>> = {
	shader: 'fx.superRiso.failed.shader',
	error: 'fx.superRiso.failed.shader',
	context: 'fx.superRiso.failed.context',
	load: 'fx.superRiso.failed.load',
};

// Super Riso — when the engine fails (canvas/superRiso/failure.ts: a program that does not compile or link, a WebGL context
// lost for good, textures or code that did not arrive), the effect is switched off in the state — panel, canvas, exports and
// the saved file agree — and a toast says why, with «Reactivar» to try again from scratch (v3.27.4; a console.warn until then).
// A failure while Super Riso is not on needs no notice: taking it is enough for the next activation to start afresh.
export function SuperRisoHealth() {
	const { state, dispatch } = useStrata();
	const { t } = useTranslation();
	const failure = useSyncExternalStore(subscribeSuperRisoFailure, getSuperRisoFailure);
	const on = useRef(false);
	on.current = state.postProcessingEnabled.superRiso;

	useEffect(() => {
		if (!failure) return;
		const f = takeSuperRisoFailure();
		if (!f || !on.current) return;
		dispatch({ type: 'TOGGLE_FX', payload: 'superRiso' });
		toast.error(t('fx.superRiso.failed.title'), {
			description: f.inExport ? t('fx.superRiso.failed.inExport', { reason: t(REASON[f.kind]) }) : t(REASON[f.kind]),
			duration: 12000,
			action: { label: t('fx.superRiso.failed.retry'), onClick: () => { if (!on.current) dispatch({ type: 'TOGGLE_FX', payload: 'superRiso' }); } },
		});
	}, [failure, dispatch, t]);

	return null;
}
