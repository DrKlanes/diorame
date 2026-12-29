// The canvas of the viewfinder (motes.ts), over its disc. It only runs while the camera goes on its own.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { CinematicType, HandheldIntensity } from '../../../../types/strataTypes';
import { LENS } from './cameraFan';
import { movesAlone, paintMotes } from './motes';

type Props = { type: CinematicType; speed: number; handheld: HandheldIntensity | null; paused: boolean; dark: boolean };
/** Thirty pictures a second are enough for it. */
const FRAME_MS = 30;

export const Viewfinder = forwardRef<HTMLCanvasElement, Props>(function Viewfinder({ type, speed, handheld, paused, dark }, ref) {
	const canvas = useRef<HTMLCanvasElement>(null), clock = useRef({ seconds: 0, shakeSeconds: 0 }), pace = useRef(speed);
	useImperativeHandle(ref, () => canvas.current!, []);
	pace.current = speed;
	const size = Math.round(2 * LENS * Math.max(2, window.devicePixelRatio || 1));

	useEffect(() => {
		const ctx = canvas.current?.getContext('2d');
		if (!ctx) return;
		// On its disc, the ink; paused there is no disc, and it goes on the core.
		const colour = dark !== paused ? '#f3f1ec' : '#1b1b1a';
		const paint = () => paintMotes(ctx, size, LENS, { type, ...clock.current, shake: handheld, paused, colour });
		paint();
		if (paused || !movesAlone(type, handheld !== null) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		let last = performance.now(), frame = requestAnimationFrame(function tick(now) {
			frame = requestAnimationFrame(tick);
			if (now - last < FRAME_MS) return;
			const dt = Math.min(.1, (now - last) / 1000);
			last = now;
			clock.current = { seconds: clock.current.seconds + dt * pace.current, shakeSeconds: clock.current.shakeSeconds + dt };
			paint();
		});
		return () => cancelAnimationFrame(frame);
	}, [type, handheld, paused, dark, size]);

	return <canvas ref={canvas} className="nu-lens" width={size} height={size} aria-hidden="true" />;
});
