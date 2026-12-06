import { useEffect, useRef, useSyncExternalStore } from 'react';
import { toast } from 'sonner@2.0.3';
import { useStrata } from '../StrataContext';
import { useTranslation } from '../../../i18n';
import { getSuperRisoFailure, setSuperRisoSessionOff, subscribeSuperRisoFailure, switchOffSuperRisoForSession, type SuperRisoFailureKind } from '../canvas/superRiso/failure';

const REASON: Readonly<Record<SuperRisoFailureKind, string>> = {
	shader: 'fx.superRiso.failed.shader',
	error: 'fx.superRiso.failed.shader',
	context: 'fx.superRiso.failed.context',
	load: 'fx.superRiso.failed.load',
};

// Super Riso — when the engine fails (canvas/superRiso/failure.ts: a program that does not compile or link, a WebGL context
// lost for good, textures or code that did not arrive), the effect is switched off for the SESSION (failure.ts: panel, canvas and
// exports show it off; the state and so the saved file keep the user's setting, nothing turns «unsaved», nothing clicks) and a toast
// says why, with «Reactivar» to try again from scratch (v3.27.4 switched it off in the state with TOGGLE_FX; v3.27.6 not any more).
// A failure while Super Riso is not on needs no notice: taking it is enough for the next activation to start afresh.
export function SuperRisoHealth() {
	const { state } = useStrata();
	const { t } = useTranslation();
	const failure = useSyncExternalStore(subscribeSuperRisoFailure, getSuperRisoFailure);
	const on = useRef(false);
	on.current = state.postProcessingEnabled.superRiso;

	useEffect(() => {
		if (!failure) return;
		const f = switchOffSuperRisoForSession(on.current);
		if (!f) return;
		toast.error(t('fx.superRiso.failed.title'), {
			description: f.inExport ? t('fx.superRiso.failed.inExport', { reason: t(REASON[f.kind]) }) : t(REASON[f.kind]),
			duration: 12000,
			action: { label: t('fx.superRiso.failed.retry'), onClick: () => setSuperRisoSessionOff(false) },
		});
	}, [failure, t]);

	return null;
}
