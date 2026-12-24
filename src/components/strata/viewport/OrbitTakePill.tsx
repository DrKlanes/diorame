import React, { useSyncExternalStore } from 'react';
import { useTheme } from '../../../design-system/useTheme';
import { useTranslation } from '../../../i18n';
import { DiPill, DiVSep, DiActionButton, Ico, T, TYPE, Z_INDEX, dk } from '../../../design-system';
import { useStrata } from '../StrataContext';
import { useIsAnimationBarStacked } from '../../../hooks/useTopBarRoom';
import { rightPanelInsets } from '../../../utils/panelLayout';
import { useIsStandalone } from '../../../hooks/useIsStandalone';
import { orbitTake, TAKE_MAX_SECONDS } from '../canvas/orbitTake';

const clock = (ms: number) => {
	const s = Math.floor(ms / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * The take being recorded in the Free camera (canvas/orbitTake.ts): pulsing record mark, time out of the limit, Stop
 * (renders the video) and Discard. Top centre, under the TopBar; it stays with the interface hidden, so the artist can hide
 * everything and still stop. Nothing on screen goes into the video: the video is rendered from the take, not from the canvas.
 */
export function OrbitTakePill() {
	const status = useSyncExternalStore(orbitTake.subscribe, orbitTake.getStatus);
	const { dark } = useTheme();
	const { t } = useTranslation();
	const isStandalone = useIsStandalone();
	const { state } = useStrata();
	const secondRow = useIsAnimationBarStacked() && state.isAnimationMode;
	if (!status.recording) return null;
	const numeric: React.CSSProperties = {
		fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: 11,
		color: dk(dark, T.dark, T.textDark) as string, fontVariantNumeric: 'tabular-nums', minWidth: 72, textAlign: 'center',
	};
	return (
		<div role="status" aria-label={t('take.recording')} style={{
			position: 'fixed', top: rightPanelInsets(0, isStandalone, secondRow).top, left: '50%', transform: 'translateX(-50%)', zIndex: Z_INDEX.takePill,
		}}>
			<DiPill dark={dark} padding="0 4px 0 12px" gap={6}>
				<Ico name="record" size={14} color={T.purple} style={{ animation: 'ico-pulse 1.5s ease-in-out infinite' }} />
				<span style={numeric}>{clock(status.elapsedMs)} / {clock(TAKE_MAX_SECONDS * 1000)}</span>
				<DiVSep dark={dark} />
				<DiActionButton name="check" label={t('take.stop')} tooltip={t('take.stop.tooltip')} onClick={() => orbitTake.stop()} dark={dark} active activeStyle="solid" />
				<DiActionButton name="x" tooltip={t('take.discard')} ariaLabel={t('take.discard')} onClick={() => orbitTake.discard()} dark={dark} iconWeight="secondary" />
			</DiPill>
		</div>
	);
}
