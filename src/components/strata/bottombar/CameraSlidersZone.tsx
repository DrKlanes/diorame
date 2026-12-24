import React from 'react';
import { useStrataCamera } from '../StrataContext';
import { Ico, DiMiniSlider } from '../../../design-system';
import { T, dk } from '../../../design-system/tokens';
import { OffReason } from '../OffReason';
import { EnhancedTooltip } from '../../ui/enhanced-tooltip';
import { useTranslation } from '../../../i18n';
import { flToMm, mmToFl } from '../../../utils/cinematic';
import { flatViewUsesLens, isFlatView } from '../../../utils/flatView';
import { distanceRange, LENS_SLIDER_STEPS, mmToSlider, sliderToMm } from '../../../utils/cinemaLens';
import { distanceIsSeen } from '../canvas/cinemaDistance';

interface CameraSlidersZoneProps { dark: boolean; }

/** A control that does nothing in this view: dimmed, and no pointer reaches it. */
export const DIMMED: React.CSSProperties = { opacity: 0.35, pointerEvents: 'none' };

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
	// The flat front view has no camera to move: its framing is DRAW's pan and zoom, and the distance and the spacing are
	// dimmed. The lens too, unless one of the FX that measure with it is on (Moisés, 24 Dec 2026).
	const flat = isFlatView(state);
	const focalOff = flat ? !flatViewUsesLens(state) : flatZMode;
	const spacingOff = flat || flatZMode;
	// Storytelling takes the distance back out of its camera: the value would move and the picture would not.
	const distanceOff = flat || !distanceIsSeen(state);
	const focalName = t('bottombar.view.slider.focal');

	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 6px', flexShrink: 0 }}>
			<OffReason name={focalName} reason={flat && focalOff ? t(state.isAnimationMode ? 'bottombar.view.slider.focal.flatOffAnim' : 'bottombar.view.slider.focal.flatOff') : null} side="top">
				<div style={focalOff ? DIMMED : undefined}>
					<SliderSlot
						icon="ctrl-focal"
						name={focalName}
						formattedValue={`${focalMm}mm`}
						sliderValue={mmToSlider(focalMm)}
						onSliderChange={v => dispatch({ type: 'SET_FOCAL_LENGTH', payload: mmToFl(sliderToMm(v)) })}
						min={0} max={LENS_SLIDER_STEPS} step={1}
						dark={dark} iconColor={iconColor}
					/>
				</div>
			</OffReason>
			<div style={distanceOff ? DIMMED : undefined}>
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
			<div style={spacingOff ? DIMMED : undefined}>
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
