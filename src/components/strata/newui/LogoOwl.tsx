// The owl of the logo on its own, with its shadow (home/owlFloat.ts), where there is nothing to decide nor to lose: «Más», the end of the tour
// and the progress of a video. Never two at once.
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { loadOwl } from './home/owlPieces';

/** The owl and its shadow in the logo, in its units, and how wide the whole logo is. */
const OWL = { w: 184, h: 282 }, LOGO_W = 584.12;

/** `tall`, in px. `still`: its first picture and no more, as with reduced motion; while a video is made, nothing on screen moves on its own. */
export function LogoOwl({ tall, still }: { tall: number; still?: boolean }) {
	const canvas = useRef<HTMLCanvasElement>(null), reduced = useReducedMotion(), stays = still || reduced;
	useEffect(() => {
		let stop: (() => void) | null = null, gone = false;
		loadOwl().then(float => {
			if (gone || !canvas.current) return;
			stop = float(canvas.current, tall * LOGO_W / OWL.h);
			canvas.current.style.opacity = '1';
			if (stays) stop();
		}).catch(() => { /* The words are there */ });
		return () => { gone = true; stop?.(); };
	}, [tall, stays]);
	return <span className="nu-owl" style={{ width: tall * OWL.w / OWL.h, height: tall, '--nu-owl-air': `${tall / 10}px` } as React.CSSProperties} aria-hidden="true"><canvas ref={canvas} /></span>;
}
