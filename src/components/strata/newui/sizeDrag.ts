// Pulling the thickness of the layer, or that of the Eraser that works with a stroke: what its button does (useSizeOption.tsx) and what
// holding G over the canvas does (sizeKey.ts). One drag, one step to undo, and the dot at its real size meanwhile.
import type { Dispatch } from 'react';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { sliderPositionToThickness, thicknessToSliderPosition } from '../../../utils/brushThicknessCurve';
import { layerThicknessRange } from '../../../utils/layerBrush';
import { pxPerWorldOf } from '../../../utils/strokeSmoothing';
import type { Action } from '../../../types/strataActions';
import type { AppState } from '../../../types/strataTypes';
import { clamp } from './springs';
import { showTrace } from './trace';

/** Positions of the slider (0 to 100) per px pulled. */
const PER_PX = .42;

export type SizeDrag = {
	/** `at`: where the dot goes, in px of the window; without it, above the tool. */
	begin: (at?: { x: number; y: number }) => void;
	move: (px: number) => void;
	end: () => void;
	/** As it was, with no step. */
	cancel: () => void;
};
type Env = { getState: () => AppState; dispatch: Dispatch<Action> };

/** Whether what is in the hand has a thickness. */
export const hasSize = ({ tool, eraser }: AppState): boolean => tool === 'brush' || (tool === 'eraser' && eraser.as === 'stroke');

export const scaleLayerTo = (dispatch: Env['dispatch'], k: number) => dispatch({ type: 'SCALE_LAYER_THICKNESS_PREVIEW', payload: Math.round(k * 10) / 10 });
/** To a position of the slider. `scaling`: the thickness when the gesture began, for all the strokes of the layer to grow as it does. */
export function moveLayerSize({ getState, dispatch }: Env, position: number, scaling: number | null): void {
	const next = sliderPositionToThickness(clamp(position, 0, 100));
	if (scaling) scaleLayerTo(dispatch, next / scaling);
	else if (next !== getState().currentBrushThickness) dispatch({ type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: next });
}
export function moveEraserSize({ getState, dispatch }: Env, position: number): void {
	const next = sliderPositionToThickness(clamp(position, 0, 100));
	if (next !== getState().eraser.thickness) dispatch({ type: 'SET_ERASER', payload: { thickness: next } });
}

export function sizeDrag(env: Env): SizeDrag {
	const { getState, dispatch } = env;
	let isEraser = false, base = 0, from = 0, scaling: number | null = null, hasMoved = false, at: { x: number; y: number } | undefined;
	const show = () => {
		const s = getState(), px = pxPerWorldOf(s, s.currentLayerIndex * -BASE_DEPTH_STEP);
		if (isEraser) showTrace(s.eraser.thickness * px, 'var(--nu-body)', 'eraser', at);
		else showTrace(s.currentBrushThickness * px, s.palette[s.currentColorIndex], 'brush', at);
	};
	return {
		begin: where => {
			const s = getState();
			isEraser = s.tool === 'eraser';
			base = isEraser ? s.eraser.thickness : s.currentBrushThickness;
			from = thicknessToSliderPosition(base);
			scaling = !isEraser && (s.brushScaleGesture || (s.brushScaleProportional && layerThicknessRange(s.shapes, s.currentLayerIndex)?.mixed)) ? base : null;
			hasMoved = false;
			at = where;
			if (at) show();
		},
		move: px => {
			hasMoved = true;
			if (isEraser) moveEraserSize(env, from + px * PER_PX);
			else moveLayerSize(env, from + px * PER_PX, scaling);
			show();
		},
		end: () => {
			showTrace(0);
			if (hasMoved && !isEraser) dispatch({ type: 'COMMIT_BRUSH_THICKNESS' });
		},
		cancel: () => {
			showTrace(0);
			if (!hasMoved) return;
			if (isEraser) { dispatch({ type: 'SET_ERASER', payload: { thickness: base } }); return; }
			// The thickness in the hand, and each stroke the one it had: a layer may have several, which one thickness for all does not give back.
			if (!scaling) dispatch({ type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: base });
			scaleLayerTo(dispatch, 1);
			dispatch({ type: 'COMMIT_BRUSH_THICKNESS' });
		},
	};
}
