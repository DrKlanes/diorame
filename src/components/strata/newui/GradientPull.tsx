// One control for the gradient: pulling from the loaded colour gives it direction and intensity. The hand moves it from afar
// and never runs out of room beside the corner (reach.ts). For the keyboard and the screen reader, two ranges that say the same.
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';
import { DIAL, handOf, intensityAt, RIM, showHand } from './Dial';
import { EDGE } from './fan';
import type { Ink } from './ink';
import type { Drag } from './press';
import { follow, type Point } from './reach';
import { hideTip, tipAbove } from './tip';

const STEP = 15;
const say = (angle: number, intensity: number) => `${angle}° · ${Math.round(intensity * 100)} %`;

/** The drag over the loaded colour. A flat layer becomes a gradient as soon as it is pulled. */
export function useGradientPull(ink: Ink, setPulling: (on: boolean) => void): Drag {
	const { dispatch } = useStrata();
	let { angle, intensity } = ink;
	const a = angle * Math.PI / 180, l = handOf(intensity);
	let hand: Point = { x: Math.cos(a) * l, y: Math.sin(a) * l }, before: Point | null = null;
	return {
		begin: () => {
			if (ink.finish === 'flat') {
				dispatch({ type: 'SET_PALETTE_MODE', payload: 'grad' });
				dispatch({ type: 'SET_PALETTE_GRADIENT_TYPE', payload: 'solid' });
			}
			showHand(hand);
			setPulling(true);
		},
		move: (_dx, _dy, nowX, nowY) => {
			// From here on, and not from where it was pressed: what it took to become a drag would be a jump.
			const now = { x: nowX, y: nowY };
			if (before) hand = follow(hand, before, now, { width: window.innerWidth, height: window.innerHeight }, RIM);
			before = now;
			showHand(hand);
			const { x, y } = hand, d = Math.hypot(x, y), deg = Math.atan2(y, x) * 180 / Math.PI;
			// Half a step and a bit before it turns, so that it does not flicker between two.
			const off = ((deg - angle) % 360 + 540) % 360 - 180;
			const nextAngle = d > 9 && Math.abs(off) > 9 ? ((Math.round(deg / STEP) * STEP) % 360 + 360) % 360 : angle, nextIntensity = intensityAt(d);
			if (nextAngle !== angle) { angle = nextAngle; dispatch({ type: 'SET_PALETTE_GRADIENT_ANGLE', payload: angle }); }
			if (nextIntensity !== intensity) { intensity = nextIntensity; dispatch({ type: 'SET_PALETTE_GRADIENT_INTENSITY', payload: intensity }); }
			const right = window.innerWidth - DIAL.right, bottom = window.innerHeight - DIAL.bottom;
			tipAbove({ left: right - DIAL.size, right, top: bottom - DIAL.size, bottom }, { text: say(angle, intensity) }, 0);
		},
		end: () => { setPulling(false); hideTip(); dispatch({ type: 'COMMIT_PALETTE_GRADIENT' }); },
	};
}

export function GradientKeys({ ink }: { ink: Ink }) {
	const { dispatch } = useStrata();
	const { t } = useTranslation();
	const commit = () => dispatch({ type: 'COMMIT_PALETTE_GRADIENT' });
	const common = { type: 'range', className: 'nu-keys', style: { right: EDGE, bottom: EDGE }, onKeyUp: commit, onBlur: commit };
	return (
		<>
			<input {...common} min={0} max={345} step={STEP} value={ink.angle % 360} aria-label={t('palette.angle')} aria-valuetext={`${ink.angle}°`}
				onChange={e => dispatch({ type: 'SET_PALETTE_GRADIENT_ANGLE', payload: Number(e.target.value) })} />
			<input {...common} min={0} max={1} step={.05} value={ink.intensity} aria-label={t('palette.intensity')} aria-valuetext={`${Math.round(ink.intensity * 100)} %`}
				onChange={e => dispatch({ type: 'SET_PALETTE_GRADIENT_INTENSITY', payload: Number(e.target.value) })} />
		</>
	);
}
