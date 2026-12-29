// One control for the gradient: pulling from the loaded colour gives it direction and intensity or, from a point, places its light.
// The hand moves it from afar and never runs out of room beside the corner (reach.ts). The dial itself does the same where it is
// touched (Dial.tsx). For the keyboard and the screen reader, ranges that say the same.
import type { Dispatch } from 'react';
import type { Action } from '../../../types/strataActions';
import { LIGHT_REACH } from '../../../constants/palette';
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';
import { EDGE } from './fan';
import { degOf, dialBox, handOf, holdHand, intensityAt, intensityOn, lightAt, restHand, RIM, showHand } from './hand';
import type { Ink } from './ink';
import type { Drag } from './press';
import { follow, within, type Point } from './reach';
import { hideTip, tipAbove } from './tip';

const STEP = 15;
const percent = (intensity: number) => `${Math.round(intensity * 100)} %`;
const tell = (text: string) => tipAbove(dialBox(), { text }, 0);

/** From an ink on, until it is let go: one undo step. */
export function aim(ink: Ink, dispatch: Dispatch<Action>) {
	let { angle, intensity, lightX, lightY } = ink;
	const strengthen = (to: number) => { if (to !== intensity) dispatch({ type: 'SET_PALETTE_GRADIENT_INTENSITY', payload: intensity = to }); };
	return {
		move: (hand: Point) => {
			holdHand(true);
			showHand(hand);
			if (ink.radial) {
				const { x, y } = lightAt(hand);
				if (x !== lightX || y !== lightY) dispatch({ type: 'SET_PALETTE_GRADIENT_LIGHT', payload: { x: lightX = x, y: lightY = y } });
				return;
			}
			const d = Math.hypot(hand.x, hand.y), deg = degOf(hand);
			// Half a step and a bit before it turns, so that it does not flicker between two.
			const off = ((deg - angle) % 360 + 540) % 360 - 180;
			const nextAngle = d > 9 && Math.abs(off) > 9 ? ((Math.round(deg / STEP) * STEP) % 360 + 360) % 360 : angle;
			if (nextAngle !== angle) dispatch({ type: 'SET_PALETTE_GRADIENT_ANGLE', payload: angle = nextAngle });
			strengthen(intensityAt(d));
			tell(`${angle}° · ${percent(intensity)}`);
		},
		/** The rim. `isFirst`: it goes to where it is touched, from wherever it was. */
		turn: (deg: number, isFirst: boolean) => { strengthen(intensityOn(deg, isFirst ? undefined : intensity)); tell(percent(intensity)); },
		end: () => {
			holdHand(false);
			restHand({ ...ink, angle, intensity, lightX, lightY });
			hideTip();
			dispatch({ type: 'COMMIT_PALETTE_GRADIENT' });
		},
	};
}

/** The drag over the loaded colour. A flat layer becomes a gradient as soon as it is pulled. */
export function useGradientPull(ink: Ink, setPulling: (on: boolean) => void): Drag {
	const { dispatch } = useStrata();
	const held = aim(ink, dispatch);
	let hand = handOf(ink), before: Point | null = null;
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
			held.move(hand);
		},
		end: () => { setPulling(false); held.end(); },
	};
}

export function GradientKeys({ ink }: { ink: Ink }) {
	const { dispatch } = useStrata();
	const { t } = useTranslation();
	const commit = () => dispatch({ type: 'COMMIT_PALETTE_GRADIENT' });
	const common = { type: 'range', className: 'nu-keys', style: { right: EDGE, bottom: EDGE }, onKeyUp: commit, onBlur: commit };
	const light = (at: Partial<Point>) => dispatch({ type: 'SET_PALETTE_GRADIENT_LIGHT', payload: within({ x: ink.lightX, y: ink.lightY, ...at }, LIGHT_REACH) });
	return (
		<>
			{ink.radial ? (
				<>
					<input {...common} min={-.8} max={.8} step={.1} value={ink.lightX} aria-label={t('palette.lightX')} onChange={e => light({ x: Number(e.target.value) })} />
					<input {...common} min={-.8} max={.8} step={.1} value={ink.lightY} aria-label={t('palette.lightY')} onChange={e => light({ y: Number(e.target.value) })} />
				</>
			) : (
				<input {...common} min={0} max={345} step={STEP} value={ink.angle % 360} aria-label={t('palette.angle')} aria-valuetext={`${ink.angle}°`}
					onChange={e => dispatch({ type: 'SET_PALETTE_GRADIENT_ANGLE', payload: Number(e.target.value) })} />
			)}
			<input {...common} min={0} max={1} step={.05} value={ink.intensity} aria-label={t('palette.intensity')} aria-valuetext={percent(ink.intensity)}
				onChange={e => dispatch({ type: 'SET_PALETTE_GRADIENT_INTENSITY', payload: Number(e.target.value) })} />
		</>
	);
}
