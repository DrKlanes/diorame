// The thickness of the layer: a dot the size of what it will paint, pulled up or to the right to grow. On a layer with several
// thicknesses («Mixto»), a lock beside it says whether pulling scales them all or makes them one. The rules, and the actions,
// are those of drawing/ToolOptionsPanel.tsx. The Eraser that works with a stroke has the same button, for a thickness of its own.
import { useMemo, type ReactNode } from 'react';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { BRUSH_THICKNESS_MAX, BRUSH_THICKNESS_MIN } from '../../../constants/brush';
import { useTranslation } from '../../../i18n';
import { sliderPositionToThickness, thicknessToSliderPosition } from '../../../utils/brushThicknessCurve';
import { layerThicknessRange, shownThickness } from '../../../utils/layerBrush';
import { pxPerWorldOf } from '../../../utils/strokeSmoothing';
import { useStrata } from '../StrataContext';
import { Icon } from './glyphs';
import { clamp, mix } from './springs';
import type { Option } from './useOptions';
import { showTrace } from './trace';

/** Positions of the slider (0 to 100) per px pulled. */
const PER_PX = .42;

const Dot = ({ thickness }: { thickness: number }): ReactNode => (
	<svg className="nu-icon" width={38} height={38} viewBox="-19 -19 38 38" aria-hidden="true">
		<circle className="nu-line nu-soft" r={13} />
		<circle r={mix(1.3, 11.5, Math.sqrt(clamp((thickness - BRUSH_THICKNESS_MIN) / (BRUSH_THICKNESS_MAX - BRUSH_THICKNESS_MIN), 0, 1))).toFixed(2)} />
	</svg>
);

/** That of the Eraser: what is erased already does not change, and neither does the layer. */
export function useEraserSize(): Option {
	const { state, dispatch, getState } = useStrata();
	const { t } = useTranslation();
	const { thickness } = state.eraser, name = t('bottombar.draw.toolOptions.size'), shown = String(shownThickness(thickness));
	const moveTo = (position: number) => {
		const next = sliderPositionToThickness(clamp(position, 0, 100));
		if (next !== getState().eraser.thickness) dispatch({ type: 'SET_ERASER', payload: { thickness: next } });
	};
	let from = 0;
	return {
		id: 'size', name, tip: `${name} ${shown}`, saysName: true, icon: <Dot thickness={thickness} />,
		slider: {
			min: BRUSH_THICKNESS_MIN, max: BRUSH_THICKNESS_MAX, now: shownThickness(thickness), text: shown,
			drag: {
				begin: () => { from = thicknessToSliderPosition(thickness); },
				move: (dx, dy) => {
					moveTo(from + (dx - dy) * PER_PX);
					const s = getState();
					showTrace(s.eraser.thickness * pxPerWorldOf(s, s.currentLayerIndex * -BASE_DEPTH_STEP), 'var(--nu-body)', 'eraser');
				},
				end: () => showTrace(0),
			},
			nudge: dir => moveTo(thicknessToSliderPosition(thickness) + dir * 2),
			settle: () => {},
		},
	};
}

export function useSizeOption(): Option[] {
	const { state, dispatch, getState } = useStrata();
	const { t, language } = useTranslation();
	const isBrush = state.tool === 'brush';
	const range = useMemo(() => (isBrush ? layerThicknessRange(state.shapes, state.currentLayerIndex) : null), [isBrush, state.shapes, state.currentLayerIndex]);
	if (!isBrush) return [];

	const thickness = state.currentBrushThickness, gesture = state.brushScaleGesture, mixed = !!range?.mixed;
	const proportional = !!gesture || (mixed && state.brushScaleProportional);
	const formatK = (k: number) => k.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
	const shown = gesture ? `×${formatK(gesture.k)}` : mixed ? t('bottombar.draw.toolOptions.mixed') : String(shownThickness(thickness));
	const text = range && proportional ? t('bottombar.draw.toolOptions.mixedScaleAria', { min: range.min, max: range.max, k: formatK(gesture?.k ?? 1) })
		: range && mixed ? t('bottombar.draw.toolOptions.mixedAria', { min: range.min, max: range.max }) : shown;

	const scaleTo = (k: number) => dispatch({ type: 'SCALE_LAYER_THICKNESS_PREVIEW', payload: Math.round(k * 10) / 10 });
	/** To a position of the slider. `base`: the thickness when the gesture began. */
	const moveTo = (position: number, base: number, scaling: boolean) => {
		const next = sliderPositionToThickness(clamp(position, 0, 100));
		if (scaling) scaleTo(next / base);
		else if (next !== getState().currentBrushThickness) dispatch({ type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: next });
	};
	const settle = () => dispatch({ type: 'COMMIT_BRUSH_THICKNESS' });

	let from = 0, base = thickness, scaling = proportional;
	const size: Option = {
		id: 'size', name: t('bottombar.draw.toolOptions.size'), tip: `${t('bottombar.draw.toolOptions.size')} ${shown}`, saysName: true,
		icon: <Dot thickness={thickness} />,
		slider: {
			min: BRUSH_THICKNESS_MIN, max: BRUSH_THICKNESS_MAX, now: shownThickness(thickness), text,
			drag: {
				begin: () => { from = thicknessToSliderPosition(thickness); base = thickness; scaling = proportional; },
				move: (dx, dy) => {
					moveTo(from + (dx - dy) * PER_PX, base, scaling);
					const s = getState();
					showTrace(s.currentBrushThickness * pxPerWorldOf(s, s.currentLayerIndex * -BASE_DEPTH_STEP), s.palette[s.currentColorIndex]);
				},
				end: () => { showTrace(0); settle(); },
			},
			nudge: dir => (proportional ? scaleTo((gesture?.k ?? 1) + dir * .1) : moveTo(thicknessToSliderPosition(thickness) + dir * 2, thickness, false)),
			settle,
		},
	};
	if (!mixed && !gesture) return [size];
	const locked = state.brushScaleProportional;
	return [size, {
		id: 'scale', name: t(locked ? 'bottombar.draw.toolOptions.scaleProportional' : 'bottombar.draw.toolOptions.scaleUnify'), icon: <Icon name={locked ? 'lock' : 'unlock'} />, on: locked, beside: 'size',
		act: () => dispatch({ type: 'SET_BRUSH_SCALE_PROPORTIONAL', payload: !locked }),
	}];
}
