// The speed of CINEMA's cameras, 0.1 to 3, on its slider: the usual one, 1, is in the middle and takes a quarter of the
// track, so a finger lands on it without aiming. A pixel or so per position (CameraSpeedZone.tsx).

export const CAMERA_SPEED_MAX = 3;
export const SPEED_SLIDER_STEPS = 80;
/** Where 1 begins and ends on the slider. */
export const REST_FROM = 30, REST_TO = 50;

/** In tenths up to 1, as always; in fifths from there on. */
export const CAMERA_SPEEDS: readonly number[] = [
	...Array.from({ length: 10 }, (_, i) => (i + 1) / 10),
	...Array.from({ length: 10 }, (_, i) => (12 + 2 * i) / 10),
];

/** Where a speed goes on the slider, also one that is not in the list. */
export function speedToSlider(speed: number): number {
	if (speed === 1) return (REST_FROM + REST_TO) / 2;
	const at = speed < 1 ? ((speed - 0.1) / 0.9) * REST_FROM : REST_TO + ((speed - 1) / (CAMERA_SPEED_MAX - 1)) * (SPEED_SLIDER_STEPS - REST_TO);
	return Math.round(Math.min(SPEED_SLIDER_STEPS, Math.max(0, at)));
}

/** The speed under a position of the slider. */
export function sliderToSpeed(position: number): number {
	if (position >= REST_FROM && position <= REST_TO) return 1;
	const side = CAMERA_SPEEDS.filter(v => (position < REST_FROM ? v < 1 : v > 1));
	return side.reduce((best, v) => (Math.abs(speedToSlider(v) - position) < Math.abs(speedToSlider(best) - position) ? v : best));
}

/** The same for a key or a screen reader, whose step is shorter than the way to the next speed: it always moves on, at least by one. */
export function nudgeSpeed(speed: number, position: number): number {
	const asked = sliderToSpeed(position), up = position > speedToSlider(speed);
	if (up ? asked > speed : asked < speed) return asked;
	return (up ? CAMERA_SPEEDS.find(v => v > speed) : [...CAMERA_SPEEDS].reverse().find(v => v < speed)) ?? speed;
}
