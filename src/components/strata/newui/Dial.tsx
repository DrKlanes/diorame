import { inkBackground, type Ink } from './ink';
import { within, type Point } from './reach';
import { clamp, mix } from './springs';

const SIZE = 152, C = SIZE / 2, R = 56, MARKS = 24;
/** From the edges of the screen: up and away from the corner, where the hand that pulls does not cover it. */
export const DIAL = { size: SIZE, right: 92, bottom: 140 };
const at = (deg: number, r: number) => ({ x: Math.cos(deg * Math.PI / 180) * r, y: Math.sin(deg * Math.PI / 180) * r });
const moved = (deg: number, r: number) => { const { x, y } = at(deg, r); return { transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)` }; };

/** The hand of the dial: how far from the centre each intensity is, and back. */
const NEAR = 12;
export const RIM = R;
export const handOf = (intensity: number) => mix(NEAR, RIM, intensity);
export const intensityAt = (distance: number) => Math.round(clamp((distance - NEAR) / (RIM - NEAR), 0, 1) * 20) / 20;

let ball: HTMLElement | null = null;
/** Follows the hand without steps, though the direction and the intensity go by theirs. Outside React. */
export function showHand(hand: Point) {
	const { x, y } = within(hand, RIM);
	if (ball) ball.style.transform = `translate(${(x * .84).toFixed(2)}px,${(y * .84).toFixed(2)}px)`;
}

/** The loaded colour, large, while its direction and its intensity are being pulled: where it points and how much. What moves are
 *  elements of their own, with their own layer: moved inside the drawing, Safari left pieces of them on the colour. */
export function Dial({ ink, on }: { ink: Ink; on: boolean }) {
	const angle = ((ink.angle % 360) + 360) % 360;
	return (
		<div className={on ? 'nu-dial nu-on' : 'nu-dial'} style={{ width: SIZE, height: SIZE, right: DIAL.right, bottom: DIAL.bottom }} aria-hidden="true">
			<svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
				<circle className="nu-dial-body" cx={C} cy={C} r={75} />
				<g className="nu-dial-marks">
					{Array.from({ length: MARKS }, (_, i) => {
						const { x, y } = at(i * 15, 65.5), axis = i % 6 === 0;
						return <circle key={i} cx={(C + x).toFixed(2)} cy={(C + y).toFixed(2)} r={axis ? 1.6 : .9} opacity={axis ? 1 : .6} />;
					})}
				</g>
				<circle cx={C} cy={C} r={R} fill="url(#nu-chequer)" />
			</svg>
			<i className="nu-dial-ink" style={{ width: 2 * R, height: 2 * R, left: C - R, top: C - R, background: inkBackground(ink, 2 * R) }} />
			<i className="nu-dial-mark" style={moved(angle, 65.5)} />
			<i ref={el => { ball = el; }} className="nu-dial-ball" />
		</div>
	);
}
