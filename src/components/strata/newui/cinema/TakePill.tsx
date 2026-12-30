// The take that is being recorded in the Free camera (canvas/orbitTake.ts): how long it is, out of how much, what ends it and what throws it
// away. What it does is today's (viewport/OrbitTakePill.tsx). It stays with the interface hidden; the video is rendered from the take, and
// nothing of the screen goes into it.
import { useSyncExternalStore } from 'react';
import { useIsStandalone } from '../../../../hooks/useIsStandalone';
import { useIsAnimationBarStacked } from '../../../../hooks/useTopBarRoom';
import { useTranslation } from '../../../../i18n';
import { rightPanelInsets } from '../../../../utils/panelLayout';
import { orbitTake, TAKE_MAX_SECONDS } from '../../canvas/orbitTake';
import { useStrata } from '../../StrataContext';
import { Icon } from '../glyphs';
import './print.css';

const clock = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function TakePill() {
	const { recording, elapsedMs } = useSyncExternalStore(orbitTake.subscribe, orbitTake.getStatus);
	const { state } = useStrata();
	const { t } = useTranslation();
	const secondRow = useIsAnimationBarStacked() && state.isAnimationMode;
	const { top } = rightPanelInsets(0, useIsStandalone(), secondRow);
	if (!recording) return null;
	return (
		<div className="nu nu-take" role="status" aria-label={t('take.recording')} style={{ top }}>
			<Icon name="take" />
			<span>{clock(elapsedMs)} / {clock(TAKE_MAX_SECONDS * 1000)}</span>
			<button type="button" title={t('take.stop.tooltip')} onMouseDown={e => e.preventDefault()} onClick={() => orbitTake.stop()}><Icon name="done" />{t('take.stop')}</button>
			<button type="button" title={t('take.discard')} aria-label={t('take.discard')} onMouseDown={e => e.preventDefault()} onClick={() => orbitTake.discard()}><Icon name="close" size={18} /></button>
		</div>
	);
}
