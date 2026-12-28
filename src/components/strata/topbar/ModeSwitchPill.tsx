import { DiPill, DiVSep } from '../../../design-system';
import { useStrata } from '../StrataContext';
import { DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n';
import { canShowDiorama, showDrawingInViewer } from '../../../utils/viewerOpen';
import { useTopBarRoom } from '../../../hooks/useTopBarRoom';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { TravellingPill } from './TravellingPill';

export function ModeSwitchPill({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const room = useTopBarRoom();   // upright tablets: fewer words, so the bar fits
	const isDrawing    = state.mode === 'drawing';
	const isCinematic  = state.mode === 'cinematic';
	const uiHidden     = state.isUIHidden;
	const isPlaybackLocked = state.isAnimationMode && state.isAnimationPlaying;

	const modes = (
		<>
			<DiActionButton
				name="draw-mode"
				onClick={() => dispatch({ type: 'SET_MODE', payload: 'drawing' })}
				dark={dark}
				active={isDrawing}
				activeStyle={NEW_INTERFACE ? 'over' : 'solid'}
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
				activeStyle={NEW_INTERFACE ? 'over' : 'solid'}
				label={room === 'tight' ? undefined : t('topbar.mode.view')}
				ariaLabel={t('topbar.mode.view')}
				tooltip={t('topbar.mode.viewTooltip')}
				disabled={isPlaybackLocked}
			/>
		</>
	);

	return (
		<DiPill dark={dark} height={40} padding="0 6px" gap={6}>
			{NEW_INTERFACE ? <TravellingPill dark={dark}>{modes}</TravellingPill> : modes}
			{/* «Diorama»: the drawing as it is now, in the viewer. On a computer too: there the mouse looks. */}
			<DiActionButton
				name="tablet"
				onClick={() => showDrawingInViewer(getState())}
				dark={dark}
				label={room === 'wide' ? t('topbar.mode.diorama') : undefined}
				tooltip={t('topbar.mode.dioramaTooltip')}
				ariaLabel={t('topbar.mode.diorama')}
				disabled={!canShowDiorama(state)}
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
