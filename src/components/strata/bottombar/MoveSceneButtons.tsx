import { useMemo } from 'react';
import { useStrata } from '../StrataContext';
import { DiActionButton } from '../../../design-system';
import { fitSceneAction } from '../canvas/sceneBox';
import { useCopyLayer } from '../../../hooks/useCopyLayer';
import { usePasteButton } from '../../../hooks/usePasteLayer';
import { useTranslation } from '../../../i18n';
import { hasInkToCopy } from '../../../utils/layerInk';

/** The Move tool's options: act on the whole scene as one block, copy what its box holds, paste and, for the whole scene, fit it to the frame or the screen. */
export function MoveSceneButtons({ dark }: { dark: boolean }) {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const copy = useCopyLayer(true), paste = usePasteButton();
	const canCopy = useMemo(
		() => hasInkToCopy(state),
		// eslint-disable-next-line react-hooks/exhaustive-deps -- with an eraser on the layer it paints it: only when what would be copied changes
		[state.shapes, state.currentLayerIndex, state.moveAllLayers, state.moveAllLayers && state.hiddenLayers],
	);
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
			<DiActionButton name="copy" onClick={copy} dark={dark} tooltip={t('bottombar.draw.move.copy')} shortcut="Ctrl+C" disabled={!canCopy} />
			<DiActionButton name="paste" onClick={paste} dark={dark} tooltip={t('bottombar.draw.move.paste')} shortcut="Ctrl+V" disabled={!navigator.clipboard?.read} />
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
