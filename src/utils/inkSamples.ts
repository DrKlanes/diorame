// The samples Ink is made from. Its wobble goes by point and is as deep as the stroke is thick, but the hand leaves a sample every
// 3 units whatever the thickness: in a thick stroke drawn slowly each point jumped farther than the next one was, the outline
// crossed itself all along and the fill left holes («islas»). So samples too close for the thickness are passed over.
import type { InkStretch } from './strokeGenerators';

type P = { x: number; y: number };

/** The least there is between two samples, against Ink's step. A stroke with «Suavizado» has nearly all of them farther apart. */
const LEAST = 0.45;
/** With fewer than these left, it is a scribble no bigger than its thickness: it stays as the hand made it. */
const FEW = 4;

export const inkGap = (step: number): number => LEAST * step;
export const isApart = (a: P, b: P, gap: number): boolean => Math.hypot(b.x - a.x, b.y - a.y) >= gap;

/** From the first on, each one at least `gap` from the one before, and always the last. The same points if none is passed over. */
export function inkSamples(points: P[], gap: number, stretch?: InkStretch): P[] {
	const last = points[points.length - 1], out = [points[0]];
	for (let i = 1; i < points.length - 1; i++) if (isApart(out[out.length - 1], points[i], gap)) out.push(points[i]);
	if (out.length > 1 && !isApart(out[out.length - 1], last, gap)) out.pop();
	out.push(last);
	// A stretch of a longer stroke has more of them before.
	return out.length < FEW && !stretch?.first ? points : out;
}
