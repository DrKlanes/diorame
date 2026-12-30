import type { StrokeHand } from '../types/strokeHand';

/** What the hand of a stroke weighs, in points of an outline. */
export const handPoints = (hand: unknown): number => {
	const h = hand as StrokeHand | undefined, count = (v: unknown, each: number) => (typeof v === 'string' ? v.length / 20 : Array.isArray(v) ? v.length / each : 0);
	return h && typeof h === 'object' ? count(h.xy, 2) + count(h.phase, 2) : 0;
};
