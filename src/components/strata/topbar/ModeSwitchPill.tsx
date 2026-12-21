import React from 'react';
import { DiPill, DiVSep } from '../../../design-system';
import { useStrata } from '../StrataContext';
import { DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { buildAutosaveData } from '../../../utils/diorPayload';
import { isTouchDevice } from '../../../utils/formatExport';
import { setViewerOpen } from '../../../utils/viewerOpen';
import { viewerLens } from '../../../utils/viewerLens';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { useTopBarRoom } from '../../../hooks/useTopBarRoom';

export function ModeSwitchPill({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const room = useTopBarRoom();   // upright tablets: fewer words, so the bar fits (v3.31.26)
	const isDrawing    = state.mode === 'drawing';
	const isCinematic  = state.mode === 'cinematic';
	const uiHidden     = state.isUIHidden;
	const isPlaybackLocked = state.isAnimationMode && state.isAnimationPlaying;

	return (
		<DiPill dark={dark} height={40} padding="0 6px" gap={6}>
			<DiActionButton
				name="draw-mode"
				onClick={() => dispatch({ type: 'SET_MODE', payload: 'drawing' })}
				dark={dark}
				active={isDrawing}
				activeStyle="solid"
				label={room === 'tight' ? undefined : t('topbar.mode.draw')}
				ariaLabel={t('topbar.mode.draw')}
				tooltip={t('topbar.mode.drawTooltip')}
				disabled={isPlaybackLocked}
			/>
			<DiActionButton
				name="view-mode"
				onClick={() => dispatch({ type: 'SET_MODE', payload: 'cinematic' })}
				dark={dark}
				active={isCinematic}
				activeStyle="solid"
				label={room === 'tight' ? undefined : t('topbar.mode.view')}
				ariaLabel={t('topbar.mode.view')}
				tooltip={t('topbar.mode.viewTooltip')}
				disabled={isPlaybackLocked}
			/>
			{/* «Diorama» (v3.31.25): the drawing as it is now, in the viewer. On a computer too (v3.31.43): there the mouse looks. */}
			<DiActionButton
				name="tablet"
				onClick={() => setViewerOpen(true, buildAutosaveData(getState()), viewerLens({ drawing: state.mode === 'drawing', cinematicType: state.cinematicType, focalLength: state.focalLength }))}
				dark={dark}
				label={room === 'wide' ? t('topbar.mode.diorama') : undefined}
				tooltip={t(isTouchDevice() ? 'topbar.mode.dioramaTooltip' : 'topbar.mode.dioramaTooltipDesktop')}
				ariaLabel={t('topbar.mode.diorama')}
				// Nothing to show: no ink on a visible layer. Not in the flipbook either: its layers are frames, not depth.
				disabled={state.isAnimationMode || !state.shapes.some(s => !state.hiddenLayers.includes(Math.round(Math.abs(s.zIndex / BASE_DEPTH_STEP))))}
			/>
			<DiVSep dark={dark} />
			<DiActionButton
				name="hide-ui"
				onClick={() => dispatch({ type: 'TOGGLE_UI' })}
				dark={dark}
				active={uiHidden}
				activeStyle="solid"
				iconWeight="secondary"
				iconSize={14}
				tooltip={t('topbar.mode.hideUi')}
				disabled={isPlaybackLocked}
			/>
		</DiPill>
	);
}
