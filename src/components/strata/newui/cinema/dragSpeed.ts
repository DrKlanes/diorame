import { REST_FROM, REST_TO, sliderToSpeed, SPEED_SLIDER_STEPS, speedToSlider } from '../../../../utils/cameraSpeed';
import { DIAL } from '../gesture';

/** The speed after dragging `d` px from `speed`: at once in either direction, also from 1, and stopping on it when it goes by. */
export function dragSpeed(speed: number, d: number): number {
	if (Math.round(d) === 0) return speed;
	const from = speed === 1 ? (d > 0 ? REST_TO : REST_FROM) : speedToSlider(speed);
	return sliderToSpeed(Math.min(SPEED_SLIDER_STEPS, Math.max(0, from + d / DIAL.range.speed * SPEED_SLIDER_STEPS)));
}
