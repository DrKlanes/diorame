import type { Ink } from './ink';
import { clamp, mix } from './springs';

const SIZE = 152, C = SIZE / 2, R = 56, MARKS = 24;
const at = (deg: number, r: number) => ({ cx: +(C + Math.cos(deg * Math.PI / 180) * r).toFixed(2), cy: +(C + Math.sin(deg * Math.PI / 180) * r).toFixed(2) });

/** The hand of the dial: how far from the centre each intensity is, and back. */
const NEAR = 12, FAR = R;
export const handOf = (intensity: number) => mix(NEAR, FAR, intensity);
export const intensityAt = (distance: number) => Math.round(clamp((distance - NEAR) / (FAR - NEAR), 0, 1) * 20) / 20;

/** The loaded colour, large, while its direction and its intensity are being pulled: where it points and how much. */
export function Dial({ ink, on }: { ink: Ink; on: boolean }) {
	const angle = ((ink.angle % 360) + 360) % 360;
	return (
		<svg className={on ? 'nu-dial nu-on' : 'nu-dial'} width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
			<circle className="nu-dial-body" cx={C} cy={C} r={75} />
			<g className="nu-dial-marks">
				{Array.from({ length: MARKS }, (_, i) => {
					const here = angle / 15 === i, axis = i % 6 === 0;
					return <circle key={i} {...at(i * 15, 65.5)} r={here ? 3.6 : axis ? 1.6 : .9} opacity={here || axis ? 1 : .6} />;
				})}
			</g>
			<circle cx={C} cy={C} r={R} fill="url(#nu-chequer)" />
			<circle cx={C} cy={C} r={R} fill="url(#nu-ink)" />
			<circle {...at(angle, handOf(ink.intensity) * .84)} r={6.5} fill="#fff" stroke="#1b1b1a" strokeOpacity={.6} />
		</svg>
	);
}
