// The four things a camera has, as what the corner shows and drags: speed, focal length, distance and handheld. The values, their
// limits and what turns them off are today's (bottombar/CameraSlidersZone.tsx, CameraSpeedZone.tsx).
import { useTranslation } from '../../../../i18n';
import type { HandheldIntensity } from '../../../../types/strataTypes';
import { nudgeSpeed, SPEED_SLIDER_STEPS, speedToSlider } from '../../../../utils/cameraSpeed';
import { distanceRange, LENS_SLIDER_STEPS, mmToSlider, sliderToMm } from '../../../../utils/cinemaLens';
import { flToMm, mmToFl } from '../../../../utils/cinematic';
import { flatViewUsesLens, isFlatView } from '../../../../utils/flatView';
import { distanceIsSeen } from '../../canvas/cinemaDistance';
import { useStrataCamera } from '../../StrataContext';
import { clamp } from '../springs';
import { dragSpeed } from './dragSpeed';

/** `slider`: the same on the keyboard and in a screen reader. `drag`: what there is after dragging `d` px from what there was. */
export type Dial = {
	name: string; said: string; share: number; off: boolean; reason?: string;
	slider: { min: number; max: number; step: number; value: number; set: (v: number) => void };
	drag: () => (d: number) => void;
};
/** Px of a drag for the whole range of a lens and of the distance, and for one step of the handheld. */
const LENS_PX = 200, DISTANCE_PX = 280, HAND_PX = 26;
const HANDS: readonly (HandheldIntensity | null)[] = [null, 'low', 'medium', 'high'];

export function useCameraDials() {
	const { state, dispatch, getState } = useStrataCamera();
	const { t, language } = useTranslation();
	const isFlat = isFlatView(state), isAnimationFlat = state.isAnimationMode && state.isAnimationFlatZ;
	const number = (v: number, digits = 0) => v.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits });

	const speed = state.cinematicSpeed ?? 1, setSpeed = (v: number) => { if (v !== getState().cinematicSpeed) dispatch({ type: 'SET_CINEMATIC_SPEED', payload: v }); };
	const mm = flToMm(state.focalLength), setLens = (step: number) => { const fl = mmToFl(sliderToMm(step)); if (fl !== getState().focalLength) dispatch({ type: 'SET_FOCAL_LENGTH', payload: fl }); };
	const range = distanceRange(state.focalLength), distance = state.viewZoomOffset ?? 0;
	const setDistance = (v: number) => { const next = clamp(Math.round(v / 10) * 10, range.min, range.max); if (next !== getState().viewZoomOffset) dispatch({ type: 'SET_VIEW_ZOOM_OFFSET', payload: next }); };
	const spacing = state.layerSpacingFactor ?? 1, setSpacing = (v: number) => { const next = clamp(Math.round(v * 20) / 20, 0, 2); if (next !== getState().layerSpacingFactor) dispatch({ type: 'SET_LAYER_SPACING_FACTOR', payload: next }); };
	const isFocalOff = isFlat ? !flatViewUsesLens(state) : isAnimationFlat;

	const dials: Record<'speed' | 'focal' | 'distance' | 'spacing', Dial> = {
		speed: {
			name: t('bottombar.view.slider.speed'), said: t('cinema.speed', { value: number(speed, 1) }), share: speedToSlider(speed) / SPEED_SLIDER_STEPS, off: isFlat,
			slider: { min: 0, max: SPEED_SLIDER_STEPS, step: 1, value: speedToSlider(speed), set: at => setSpeed(nudgeSpeed(speed, at)) },
			drag: () => d => setSpeed(dragSpeed(speed, d)),
		},
		focal: {
			name: t('bottombar.view.slider.focal'), said: `${t('bottombar.view.slider.focal')} ${number(mm)} mm`, share: mmToSlider(mm) / LENS_SLIDER_STEPS, off: isFocalOff,
			reason: isFlat ? t(state.isAnimationMode ? 'bottombar.view.slider.focal.flatOffAnim' : 'bottombar.view.slider.focal.flatOff') : undefined,
			slider: { min: 0, max: LENS_SLIDER_STEPS, step: 1, value: mmToSlider(mm), set: setLens },
			drag: () => { const from = mmToSlider(mm); return d => setLens(Math.round(clamp(from + d / LENS_PX * LENS_SLIDER_STEPS, 0, LENS_SLIDER_STEPS))); },
		},
		distance: {
			name: t('bottombar.view.slider.distance'), said: `${t('bottombar.view.slider.distance')} ${distance > 0 ? '+' : ''}${number(distance)}`, share: (distance - range.min) / (range.max - range.min), off: isFlat || !distanceIsSeen(state),
			slider: { min: range.min, max: range.max, step: 10, value: distance, set: setDistance },
			drag: () => d => setDistance(distance + d / DISTANCE_PX * (range.max - range.min)),
		},
		spacing: {
			name: t('bottombar.view.slider.spacing'), said: `${t('bottombar.view.slider.spacing')} ${number(spacing * 100)}`, share: spacing / 2, off: isFlat || isAnimationFlat,
			slider: { min: 0, max: 2, step: .05, value: spacing, set: setSpacing },
			drag: () => d => setSpacing(spacing + d / 75),
		},
	};

	const handheld = state.isHandheldEnabled ? state.handheldIntensity ?? 'low' : null, step = HANDS.indexOf(handheld);
	const setHand = (to: number) => {
		const now = getState(), next = HANDS[clamp(to, 0, HANDS.length - 1)];
		if (!!next !== !!now.isHandheldEnabled) dispatch({ type: 'TOGGLE_HANDHELD' });
		if (next && next !== now.handheldIntensity) dispatch({ type: 'SET_HANDHELD_INTENSITY', payload: next });
	};
	const hand = {
		value: handheld, step, steps: HANDS.length - 1, off: isFlat,
		said: handheld ? t('bottombar.view.handheld.dynamic', { intensity: t(`bottombar.view.handheld.intensity.${handheld}`) }) : t('cinema.handheldOff'),
		next: () => setHand((step + 1) % HANDS.length),
		drag: () => (d: number) => setHand(step + Math.round(d / HAND_PX)),
	};
	return { ...dials, hand };
}

/** A drag of the interface as one of these: it starts where it becomes a drag, not where it was pressed, and up or to the right is more. */
export function dragOf(start: () => (d: number) => void, moved: () => void, ended: () => void) {
	let set: ((d: number) => void) | null = null, from: number | null = null;
	return {
		begin: () => { set = start(); from = null; },
		move: (dx: number, dy: number) => { const d = dx - dy; from ??= d; set?.(d - from); moved(); },
		end: ended,
	};
}
