import React from 'react';
import { useStrataCamera } from '../StrataContext';
import { Ico, DiMiniSlider } from '../../../design-system';
import { T, dk } from '../../../design-system/tokens';
import { EnhancedTooltip } from '../../ui/enhanced-tooltip';
import { useTranslation } from '../../../i18n';
import { flToMm, mmToFl } from '../../../utils/cinematic';
import { isFlatView } from '../../../utils/flatView';
import { distanceRange, LENS_SLIDER_STEPS, mmToSlider, sliderToMm } from '../../../utils/cinemaLens';
import { distanceIsSeen } from '../canvas/cinemaDistance';

interface CameraSlidersZoneProps { dark: boolean; }

export function CameraSlidersZone({ dark }: CameraSlidersZoneProps) {
	const { state, dispatch } = useStrataCamera();
	const { t } = useTranslation();

	const focalMm       = flToMm(state.focalLength);
	const range         = distanceRange(state.focalLength);
	const offset        = state.viewZoomOffset ?? 0;
	const offsetDisplay = (offset > 0 ? '+' : '') + Math.round(offset).toString();
	const spacingPct    = Math.round((state.layerSpacingFactor ?? 1) * 100).toString();

	const iconColor = dk(dark, T.dark, T.textDark) as string;

	// Zero-Z flat playback (CINEMA animation): focal + layer-spacing have no useful
	// effect on a flattened scene, so they're disabled. Zoom (ctrl-distance) stays
	// active — it still scales the flat plane.
	const flatZMode = state.isAnimationMode && state.isAnimationFlatZ;
	const disabledStyle: React.CSSProperties = flatZMode
		? { opacity: 0.35, pointerEvents: 'none' }
		: {};
	// The flat front view has no lens to move: its framing is DRAW's pan and zoom. The three sliders still feed
	// the depth of fog and DoF there (decision D5), but they are dimmed, as with the zero-Z playback.
	const flat = isFlatView(state);
	const flatStyle: React.CSSProperties = flat ? { opacity: 0.35, pointerEvents: 'none' } : {};
	// Storytelling takes the distance back out of its camera: the value would move and the picture would not.
	const distanceStyle: React.CSSProperties = distanceIsSeen(state) ? flatStyle : { opacity: 0.35, pointerEvents: 'none' };

	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 6px', flexShrink: 0 }}>
			<div style={flat ? flatStyle : disabledStyle}>
				<SliderSlot
					icon="ctrl-focal"
					name={t('bottombar.view.slider.focal')}
					formattedValue={`${focalMm}mm`}
					sliderValue={mmToSlider(focalMm)}
					onSliderChange={v => dispatch({ type: 'SET_FOCAL_LENGTH', payload: mmToFl(sliderToMm(v)) })}
					min={0} max={LENS_SLIDER_STEPS} step={1}
					dark={dark} iconColor={iconColor}
				/>
			</div>
			<div style={distanceStyle}>
			<SliderSlot
				icon="ctrl-distance"
				name={t('bottombar.view.slider.distance')}
				formattedValue={offsetDisplay}
				sliderValue={offset}
				onSliderChange={v => dispatch({ type: 'SET_VIEW_ZOOM_OFFSET', payload: v })}
				min={range.min} max={range.max} step={10}
				dark={dark} iconColor={iconColor}
			/>
			</div>
			<div style={flat ? flatStyle : disabledStyle}>
				<SliderSlot
					icon="ctrl-spacing"
					name={t('bottombar.view.slider.spacing')}
					formattedValue={spacingPct}
					sliderValue={state.layerSpacingFactor ?? 1}
					onSliderChange={v => dispatch({ type: 'SET_LAYER_SPACING_FACTOR', payload: v })}
					min={0} max={2.0} step={0.05}
					dark={dark} iconColor={iconColor}
				/>
			</div>
		</div>
	);
}

interface SliderSlotProps {
	icon: string;
	name: string;
	formattedValue: string;
	sliderValue: number;
	onSliderChange: (v: number) => void;
	min: number;
	max: number;
	step: number;
	dark: boolean;
	iconColor: string;
}

function SliderSlot({ icon, name, formattedValue, sliderValue, onSliderChange, min, max, step, dark, iconColor }: SliderSlotProps) {
	return (
		<EnhancedTooltip content={name} side="top">
			<div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
				<Ico name={icon} size={16} color={iconColor} />
				<DiMiniSlider
					value={sliderValue}
					onChange={onSliderChange}
					dark={dark}
					min={min}
					max={max}
					step={step}
					width={60}
					formattedValue={formattedValue}
					ariaLabel={name}
				/>
			</div>
		</EnhancedTooltip>
	);
}
