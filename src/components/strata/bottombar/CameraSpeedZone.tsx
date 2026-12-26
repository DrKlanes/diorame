import { useRef } from 'react';
import { useStrataCamera } from '../StrataContext';
import { Ico, DiMiniSlider, DiActionButton } from '../../../design-system';
import { EnhancedTooltip } from '../../ui/enhanced-tooltip';
import { useTranslation } from '../../../i18n';
import { T, dk } from '../../../design-system/tokens';
import { isFlatView } from '../../../utils/flatView';
import { nudgeSpeed, sliderToSpeed, SPEED_SLIDER_STEPS, speedToSlider } from '../../../utils/cameraSpeed';
import { DIMMED } from './CameraSlidersZone';

interface CameraSpeedZoneProps { dark: boolean; }

export function CameraSpeedZone({ dark }: CameraSpeedZoneProps) {
	const { state, dispatch } = useStrataCamera();
	const { t } = useTranslation();
	const speed     = state.cinematicSpeed ?? 1.0;
	const enabled   = state.isHandheldEnabled ?? false;
	const intensity = state.handheldIntensity ?? 'low';
	// A finger or a mouse stays on 1 while it is over it; a key always moves on (cameraSpeed.ts).
	const pointed = useRef(false);

	// Cycle: Off → Low → Medium → High → Off
	const cycleHandshake = () => {
		if (!enabled) {
			dispatch({ type: 'TOGGLE_HANDHELD' });
			dispatch({ type: 'SET_HANDHELD_INTENSITY', payload: 'low' });
			return;
		}
		if (intensity === 'low') {
			dispatch({ type: 'SET_HANDHELD_INTENSITY', payload: 'medium' });
			return;
		}
		if (intensity === 'medium') {
			dispatch({ type: 'SET_HANDHELD_INTENSITY', payload: 'high' });
			return;
		}
		// intensity === 'high' → Off
		dispatch({ type: 'TOGGLE_HANDHELD' });
	};

	const iconColor = dk(dark, T.dark, T.textDark) as string;
	const handheldLabel = enabled
		? t('bottombar.view.handheld.dynamic', { intensity: t(`bottombar.view.handheld.intensity.${intensity}`) })
		: t('bottombar.view.handheld.label');

	// The flat front view is static and ignores the handheld (decision D7): both controls dimmed, the
	// project's handheld setting untouched.
	const flat = isFlatView(state);

	return (
		<div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 6px', flexShrink: 0, ...(flat ? DIMMED : undefined) }}>
			<EnhancedTooltip content={t('bottombar.view.slider.speed')} side="top">
				<div
					style={{ display: 'flex', alignItems: 'center', gap: 10 }}
					onPointerDownCapture={() => { pointed.current = true; }}
					onKeyDownCapture={() => { pointed.current = false; }}
					onBlur={() => { pointed.current = false; }}
				>
					<Ico name="ctrl-speed" size={16} color={iconColor} />
					<DiMiniSlider
						value={speedToSlider(speed)}
						onChange={at => dispatch({ type: 'SET_CINEMATIC_SPEED', payload: pointed.current ? sliderToSpeed(at) : nudgeSpeed(speed, at) })}
						dark={dark}
						min={0}
						max={SPEED_SLIDER_STEPS}
						step={1}
						mark={speedToSlider(1)}
						width={80}
						formattedValue={speed.toFixed(1)}
						ariaLabel={t('bottombar.view.slider.speed')}
					/>
				</div>
			</EnhancedTooltip>

			{/* Handheld cycle button: off → low → medium → high → off */}
			<DiActionButton
				name={enabled ? 'ctrl-handshake' : 'ctrl-handshake-off'}
				label={handheldLabel}
				onClick={cycleHandshake}
				dark={dark}
				active={enabled}
				activeStyle="wash"
				iconSize={16}
				tooltip={t('bottombar.view.handheld.tooltip')}
				minWidth={200}
			/>
		</div>
	);
}
