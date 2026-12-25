import { useEffect, type MutableRefObject } from 'react';
import type { TransformRefState } from '../components/strata/canvas/renderContext';
import { moveBox } from '../components/strata/canvas/sceneBox';
import { useTranslation } from '../i18n';
import type { AppState } from '../types/strataTypes';

/** The box the Move tool holds (canvas/sceneBox.ts), measured again when what it holds changes. */
export function useMoveBox(state: AppState, transformRef: MutableRefObject<TransformRefState>): void {
	const { t } = useTranslation();
	const sceneLabel = state.moveAllLayers ? t('viewport.allLayers', { n: state.totalLayers }) : undefined;
	useEffect(() => {
		if (state.mode !== 'drawing' || state.tool !== 'move') return;
		const box = moveBox(state);
		const tr = transformRef.current;
		tr.sceneLabel = sceneLabel;
		tr.layerBB = box;
		if (box) {
			tr.centerX = box.cx;
			tr.centerY = box.cy;
		}
	// eslint-disable-next-line react-hooks/exhaustive-deps -- moveBox(state) reads these fields; hidden and locked layers count only with «Todas las capas»
	}, [state.shapes, state.currentLayerIndex, state.tool, state.mode, sceneLabel, state.moveAllLayers && state.hiddenLayers, state.moveAllLayers && state.locked3DLayers]);
}

/**
 * Escape cancels a gizmo drag in flight: no dispatch, the shapes were never touched (TRANSFORM_LAYER only fires on pointerup).
 * Only while a drag is on, so it cannot take the Escape of a modal or of the text session. Keyboard only: on a tablet the drag's
 * dead zone (isDragEngaged) already keeps an accidental touch from starting one.
 */
export function useGizmoEscape(tool: AppState['tool'], transformRef: MutableRefObject<TransformRefState>): void {
	useEffect(() => {
		const onEscape = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			if (tool !== 'move' || !transformRef.current.isActive) return;
			transformRef.current.isActive = false;
			transformRef.current.mode = 'none';
		};
		window.addEventListener('keydown', onEscape);
		return () => window.removeEventListener('keydown', onEscape);
	}, [tool, transformRef]);
}
