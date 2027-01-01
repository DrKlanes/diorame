// The three finishes as signs: what each one does, always the same, whatever the colour and the light of the layer. In paper and in the
// grey of the dial (dialFace.ts), with its grain hardly there and an edge of paper, or on the black of the core they would be lost.
import { DOT, grainOn, greyOf } from './dialFace';
import { dice } from './grain';
import type { Finish } from './ink';
import { mix } from './springs';

const R = 8;
/** From the top down: how light each one is, and how much of it there is. */
const ENDS = { gradient: { grey: [.97, .2], ink: [1, 1] }, fade: { grey: [.22, .22], ink: [1, 0] } };

function dots(kind: 'gradient' | 'fade') {
	const roll = dice(3), { grey: [a, b], ink: [p, q] } = ENDS[kind];
	let d = '';
	for (let n = 300; n > 0; n--) {
		const x = (roll() * 2 - 1) * R, y = (roll() * 2 - 1) * R, k = (y / R + 1) / 2, need = roll() * grainOn(1);
		if (Math.hypot(x, y) < R - 1 && grainOn((1 - mix(a, b, k)) * mix(p, q, k)) > need) d += `M${(x - DOT).toFixed(2)} ${y.toFixed(2)}a${DOT} ${DOT} 0 1 0 ${2 * DOT} 0a${DOT} ${DOT} 0 1 0 ${-2 * DOT} 0`;
	}
	return d;
}
const GRAIN = { gradient: dots('gradient'), fade: dots('fade') };

/** What the signs are filled with, once for all of them. */
export const SignPaints = () => (
	<>
		{(['gradient', 'fade'] as const).map(kind => (
			<linearGradient key={kind} id={`nu-sign-${kind}`} x1={.5} y1={0} x2={.5} y2={1}>
				{[0, 1].map(i => <stop key={i} offset={i} stopColor={greyOf(ENDS[kind].grey[i], ENDS[kind].ink[i])} />)}
			</linearGradient>
		))}
	</>
);

export function FinishSign({ finish }: { finish: Finish }) {
	if (finish === 'flat') return <circle r={R} className="nu-sign-paper" />;
	return (
		<>
			{finish === 'fade' && <circle r={R} fill="url(#nu-chequer-pale)" />}
			<circle r={R} fill={`url(#nu-sign-${finish})`} />
			<path d={GRAIN[finish]} fill="#1b1b1a" opacity={.3} />
			<circle r={R} className="nu-sign-edge" />
		</>
	);
}
