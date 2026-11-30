import React from 'react';
import { T } from './tokens';
import { useReducedMotion } from '../hooks/useReducedMotion';

// The Super Riso Lab's misregistration sheet (#dioLoad, lab\tools\studio\ui.src.html), the drawing of every «canvas wait»:
// a 124 × 156 sheet with three riso inks screened as 5 px dots, multiplied, each one drifting from its misregistered offset to
// registered and back (2.6 s, ease-in-out, alternate). `failed`: still, misregistered, at 55 %. Reduced motion: still,
// registered. `scale` multiplies every size (1 = the Lab's).
const INKS = [
	{ c: T.loader.inkPink, a: 15, dx: -5, dy: -3, left: 20, top: 34, delay: 0 },
	{ c: T.loader.inkBlue, a: 75, dx: 4, dy: -5, left: 42, top: 34, delay: -.85 },
	{ c: T.loader.inkYellow, a: 45, dx: 2, dy: 5, left: 31, top: 56, delay: -1.7 },
] as const;

interface DiInkLoaderProps {
	dark: boolean;
	failed?: boolean;
	scale?: number;
}

export function DiInkLoader({ dark, failed = false, scale = 1 }: DiInkLoaderProps) {
	const reduced = useReducedMotion();
	const px = (v: number) => `${v * scale}px`;
	return (
		<div aria-hidden="true" style={{
			position: 'relative', width: px(124), height: px(156), flexShrink: 0, overflow: 'hidden',
			background: T.loader.paper, borderRadius: px(2), boxShadow: dark ? T.loader.shadowDark : T.loader.shadow,
		}}>
			{INKS.map((k, i) => {
				const still = failed || reduced;
				const moved = `translate(${px(k.dx)}, ${px(k.dy)}) rotate(${k.a}deg)`;
				return (
					<i key={i} style={{
						position: 'absolute', left: px(k.left), top: px(k.top), width: px(64), height: px(64), borderRadius: '50%',
						mixBlendMode: 'multiply', background: `radial-gradient(circle, ${k.c} 0 36%, transparent 41%) 0 0 / ${px(5)} ${px(5)}`,
						['--a' as string]: `${k.a}deg`,
						transform: failed ? moved : reduced ? `rotate(${k.a}deg)` : moved,
						animation: still ? 'none' : `di-ink-reg 2.6s ease-in-out ${k.delay}s infinite alternate`,
						opacity: failed ? .55 : 1,
					} as React.CSSProperties} />
				);
			})}
			<div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse at 30% 20%, ${T.loader.sheen}, transparent 60%)` }} />
		</div>
	);
}
