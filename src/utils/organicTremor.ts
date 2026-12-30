const AMPLITUDE = 8.0;

/** How far the tremor of Orgánico takes a sample from where the hand was, at a phase: three harmonics. */
export const tremorAt = (phase: number): { x: number; y: number } => ({
	x: (
		Math.sin(phase) +
		Math.cos(phase * 0.43) * 1.2 +
		Math.sin(phase * 2.7) * 0.4
	) * AMPLITUDE,
	y: (
		Math.cos(phase * 0.87) +
		Math.sin(phase * 0.37) * 1.2 +
		Math.cos(phase * 2.3) * 0.4
	) * AMPLITUDE,
});

/** The phase at the next sample: it goes on with what the hand does from the last point, trembling, to here. */
export const nextPhase = (phase: number, x: number, y: number, last: { x: number; y: number }): number =>
	phase + Math.hypot(x - last.x, y - last.y) * 0.25;
