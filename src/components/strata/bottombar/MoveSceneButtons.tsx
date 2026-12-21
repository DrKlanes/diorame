import React from 'react';
import { useStrata } from '../StrataContext';
import { DiActionButton } from '../../../design-system';
import { fitSceneAction } from '../canvas/sceneBox';
import { useTranslation } from '../../../i18n';

/** The Move tool's options (v3.31.72): act on the whole scene as one block and, while that is on, fit it to the frame or the screen. */
export function MoveSceneButtons({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const fit = () => {
		const action = fitSceneAction(getState());
		if (action) dispatch(action);
	};
	return (
		<>
			<DiActionButton
				name="layers"
				label={t('bottombar.draw.move.allLayers')}
				labelSize={11}
				iconSize={16}
				active={state.moveAllLayers}
				activeStyle="wash"
				onClick={() => dispatch({ type: 'SET_MOVE_ALL_LAYERS', payload: !state.moveAllLayers })}
				dark={dark}
				tooltip={t('bottombar.draw.move.allLayersTooltip')}
			/>
			{state.moveAllLayers && (
				<DiActionButton
					name="scale-centre"
					onClick={fit}
					dark={dark}
					tooltip={t(state.format ? 'bottombar.draw.move.fitToFormat' : 'bottombar.draw.move.fitToScreen')}
					ariaLabel={t(state.format ? 'bottombar.draw.move.fitToFormat' : 'bottombar.draw.move.fitToScreen')}
					disabled={state.shapes.length === 0}
				/>
			)}
		</>
	);
}
