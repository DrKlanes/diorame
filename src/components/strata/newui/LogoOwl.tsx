// The owl of the logo on its own, with its shadow (home/owlFloat.ts), where there is nothing to decide nor to lose: «Más», the end of the tour,
// the offer and the end of the help, the letter, and the progress of a video. Never two at once. In the dark, on the blot of paper of the brand
// (waiting/brandPiece.ts), whose room is always there.
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { loadOwl } from './home/owlPieces';
import { BLOT, OWL as IN_PIECE, ROOM, SHADOW } from './waiting/brandPiece';

/** The owl and its shadow in the logo, in its units, and how wide the whole logo is. */
const OWL = { w: 184, h: 282 }, LOGO_W = 584.12;
/** And how tall the two are in the piece of the brand, of its side. */
const TALL = (SHADOW.y + SHADOW.h - IN_PIECE.y) / 100;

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
	return (
		<span className="nu-owl" style={{ width: tall / TALL, height: tall / TALL }} aria-hidden="true">
			<svg viewBox={`${-ROOM / 2} ${-ROOM / 2} ${ROOM} ${ROOM}`}><path d={BLOT} /></svg>
			<span style={{ width: tall * OWL.w / OWL.h, height: tall }}><canvas ref={canvas} /></span>
		</span>
	);
}
