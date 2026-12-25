import type { BrushMode, Point, Shape } from '../types/strataTypes';
import { isTap } from './brushTap';
import { generateStrokeForMode, generateTaperedStroke } from './strokeGenerators';

type P = { x: number; y: number };

// Fluido gives its thickness out by sample, and none to the two ends. With two samples nothing is left, with three little
// more, and a stroke shorter than it is wide comes out as a sliver ACROSS its own direction. Those have their outline here.

/** Samples under which a stroke has no body, however long it is: a flick. */
const FEW = 4;
/** Steps along the outline, closer together towards the ends. */
const STEPS = 16;

const far = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y);
export const lengthOf = (spine: readonly P[]) => spine.reduce((sum, p, i) => (i ? sum + far(spine[i - 1], p) : 0), 0);
const half = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const way = (a: P, b: P): P => { const d = far(a, b) || 1; return { x: (b.x - a.x) / d, y: (b.y - a.y) / d }; };

/** A stroke of Fluido too short, or told by too few samples, for `generateTaperedStroke`. A tap is not one: it is a dot (brushTap.ts). */
export const isSmallStroke = (spine: Point[], thickness: number): boolean =>
	spine.length > 1 && !isTap(spine) && (spine.length < FEW || lengthOf(spine) < thickness);

/** The point half way along. */
function middle(spine: readonly P[], length: number): P {
	let left = length / 2;
	for (let i = 1; i < spine.length; i++) {
		const a = spine[i - 1], b = spine[i], d = far(a, b);
		if (d >= left && d > 0) return { x: a.x + (b.x - a.x) * left / d, y: a.y + (b.y - a.y) * left / d };
		left -= d;
	}
	return spine[spine.length - 1];
}

/**
 * The outline of a small stroke: pointed at both ends, as wide as the line in the middle, and never shorter than it is wide, so
 * that it grows into the outline of every other stroke. It has an ODD number of points (the first is there again at the end) and
 * those of `generateTaperedStroke` an even one: that is how `brushOutline` knows a small stroke drawn before this existed.
 */
export function smallStroke(spine: readonly P[], thickness: number): P[] {
	const start = spine[0];
	let end = spine[spine.length - 1], length = lengthOf(spine), mid = middle(spine, length);
	// There and back: the way to the farthest point.
	if (far(start, end) < length / 2) {
		end = spine.reduce((best, p) => (far(start, p) > far(start, best) ? p : best), start);
		length = far(start, end);
		mid = half(start, end);
	}
	// One curve from end to end through the middle: at this size the steps between samples are jolts, not a shape. It bends no
	// more than the width lets it: tighter, the inner edge would pinch, or cross itself and leave a hole.
	const chord = half(start, end), rise = far(chord, mid), most = 0.1 * far(start, end) ** 2 / thickness, k = 2 * Math.min(1, most / (rise || 1));
	const bend = { x: chord.x + k * (mid.x - chord.x), y: chord.y + k * (mid.y - chord.y) };
	const extra = Math.max(0, thickness - length) / 2, whole = length + 2 * extra;
	const left: P[] = [], right: P[] = [];
	for (let i = 0; i <= STEPS; i++) {
		const t = (1 - Math.cos(Math.PI * i / STEPS)) / 2, at = t * whole - extra;
		const u = Math.min(1, Math.max(0, at / length)), v = 1 - u, over = at - u * length;
		const a = { x: v * start.x + u * bend.x, y: v * start.y + u * bend.y }, b = { x: v * bend.x + u * end.x, y: v * bend.y + u * end.y };
		const along = way(a, b), w = thickness / 2 * Math.sin(t * Math.PI);
		const x = v * a.x + u * b.x + over * along.x, y = v * a.y + u * b.y + over * along.y;
		left.push({ x: x - along.y * w, y: y + along.x * w });
		right.push({ x: x + along.y * w, y: y - along.x * w });
	}
	return [...left, ...right.reverse(), left[0]];
}

/** The outline of a brush stroke, drawn now or made again. `was`: the stroke as it is, when its layer takes another thickness or mode. */
export function brushOutline(mode: BrushMode, spine: Point[], thickness: number, was?: Shape, inkSeed?: number, inkWobble = was?.inkWobble): P[] {
	const isOld = was?.brushMode === 'tapered' && was.points.length % 2 === 0 && isSmallStroke(spine, was.brushThickness ?? thickness);
	return mode === 'tapered' && !isOld && isSmallStroke(spine, thickness)
		? smallStroke(spine, thickness)
		: generateStrokeForMode(mode, spine, thickness, inkSeed, was?.inkMirrored, inkWobble);
}

/**
 * What a stroke of Fluido shows under the pen while it is short: the outline it would leave, and how much of the round-ended line
 * of the longer ones, from none to all when it is twice as long as wide. Null from there on: the line alone.
 */
export function fluidWhileShort(spine: Point[], thickness: number): { outline: P[]; line: number } | null {
	if (spine.length < 2) return null;
	if (isSmallStroke(spine, thickness)) return { outline: smallStroke(spine, thickness), line: 0 };
	const line = lengthOf(spine) / thickness - 1;
	return line < 1 ? { outline: generateTaperedStroke(spine, thickness), line } : null;
}
