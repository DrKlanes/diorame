import { useEffect, useMemo } from 'react';
import { useStrata } from '../components/strata/StrataContext';
import { layerHasInk } from '../utils/layerInk';

/**
 * Whether the active layer has visible ink, for the Draw Inside / Draw Behind buttons. If one of those modes is on and
 * the ink is gone (everything erased, a stroke undone, another layer), it goes back to the normal mode without a word.
 * Only the drawing tools ask: Move, Text and the eraser have no such buttons, so a Move drag never rescans the layer. While the
 * thickness is pulled the answer is the one from before: the ink is looked at again when it is let go.
 */
export function useLayerInk(): boolean {
	const { state, dispatch } = useStrata();
	const drawsWithModes = state.tool === 'blob' || state.tool === 'brush';
	const shapes = state.brushThicknessBeforePreview ?? state.shapes;
	const hasInk = useMemo(
		() => !drawsWithModes || layerHasInk({ shapes }, state.currentLayerIndex),
		// Scanning the ink is dear: only when the strokes or the layer change.
		[drawsWithModes, shapes, state.currentLayerIndex],
	);
	const modeOn = state.isDrawInside || state.isDrawBehind;
	useEffect(() => {
		if (!hasInk && modeOn) dispatch({ type: 'CLEAR_DRAW_MODES' });
	}, [hasInk, modeOn, dispatch]);
	return hasInk;
}
