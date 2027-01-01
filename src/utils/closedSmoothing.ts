// The Suavizado of Blob: the outline as what it is, a closed shape (docs/suavizado-pincel.md).
//
// The hand hardly ever ends where it began: it stops short, goes past or crosses its own start. Smoothed as an open line, both
// ends stay nailed and the seam is a peak or two horns. Here the ends are brought together first, and then every point is
// smoothed with its two neighbours, those of the seam like any other: away from it the outline is the one it always was.
import type { Point } from '../types/strataTypes';

type P = { x: number; y: number };

/** What the hand goes past its own start, at most: this much of the outline, and never more than these CSS px of the screen. */
const PAST_SHARE = 0.25;
const PAST_PX = 40;
/** Nor more than this many times what is left between its two ends: a hand that closed well did not go past, and began at a tip that stays. */
const PAST_GAP = 1.5;
/** A gap wider than this much of the outline was left open on purpose: it is closed straight. */
const WIDE_SHARE = 0.15;
/** The direction the hand has at a point is that of this many CSS px. */
const HEADING_PX = 9;
/** A step between the two ends is spread over this many times itself, on each side. */
const SPREAD = 8;
/** One sample out of three, then the corners cut three times: Blob's smoothing, the same as ever. */
const KEEP_EVERY = 3;
const CUTS = 3;

const far = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y);
const turn = (ax: number, ay: number, bx: number, by: number) => Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
/** What a line turns if it comes along `u`, jumps (cx, cy) and goes on along `v`. Two points on top of each other have no direction between them. */
const turnsOver = (u: P, cx: number, cy: number, v: P, pxPerWorld: number) =>
	Math.hypot(cx, cy) * pxPerWorld < 1 ? turn(u.x, u.y, v.x, v.y) : turn(u.x, u.y, cx, cy) + turn(cx, cy, v.x, v.y);
/** 1 up to `full`, 0 from twice that on. */
const fade = (v: number, full: number) => Math.min(1, Math.max(0, 2 - v / full));

/**
 * Where the outline closes best: the samples to start and to end at. The best seam is the one that turns least, counting as
 * a turn what it leaves out and the gap it jumps, so a corner somebody began at stays, and a tail that crosses the start goes.
 */
function seam(points: readonly Point[], along: readonly number[], pxPerWorld: number) {
	const last = points.length - 1, length = along[last], past = Math.min(PAST_SHARE * length, PAST_PX / pxPerWorld), window = Math.min(HEADING_PX / pxPerWorld, length / 6);
	const before = (j: number) => { let k = j; while (k > 0 && along[j] - along[k] < window) k--; return { x: points[j].x - points[k].x, y: points[j].y - points[k].y }; };
	const beyond = (i: number) => { let k = i; while (k < last && along[k] - along[i] < window) k++; return { x: points[k].x - points[i].x, y: points[k].y - points[i].y }; };
	const heads: P[] = [], tails: P[] = [];
	const spare = Math.min(past, PAST_GAP * far(points[0], points[last]));
	for (let i = 0; i < last && along[i] <= spare; i++) heads.push(beyond(i));
	for (let j = last; j > 0 && length - along[j] <= spare; j--) tails.push(before(j));
	let best = { start: 0, end: last, from: tails[0], to: heads[0] }, least = Infinity;
	tails.forEach((u, t) => heads.forEach((v, i) => {
		const j = last - t, out = along[i] + length - along[j], cx = points[i].x - points[j].x, cy = points[i].y - points[j].y, gap = Math.hypot(cx, cy);
		const cost = turnsOver(u, cx, cy, v, pxPerWorld) + (out + 0.5 * gap) / past;
		if (out <= spare && cost < least) { least = cost; best = { start: i, end: j, from: u, to: v }; }
	}));
	return best;
}

/**
 * The hand came back beside its own start: a step between two lines that go the same way. Both ends move half of it, each
 * less the farther from the seam, and the step is spread over so much of the outline that it does not show. A corner has none.
 */
function meet(points: readonly Point[], along: readonly number[], start: number, end: number, from: P, to: P, length: number): readonly P[] {
	const u = Math.hypot(from.x, from.y) || 1, v = Math.hypot(to.x, to.y) || 1, hx = from.x / u + to.x / v, hy = from.y / u + to.y / v, h = Math.hypot(hx, hy) || 1;
	const gx = points[start].x - points[end].x, gy = points[start].y - points[end].y;
	const room = 0.2 * length, most = 2 * room / SPREAD;
	const step = Math.max(-most, Math.min(most, (hx * gy - hy * gx) / h)) * fade(turn(from.x, from.y, to.x, to.y), Math.PI / 4) * fade(Math.hypot(gx, gy), WIDE_SHARE * length);
	const reach = Math.min(SPREAD * Math.abs(step), room);
	if (!reach) return points;
	const half = (d: number) => { const t = Math.max(0, 1 - Math.abs(d) / reach); return step / 2 * t * t * (3 - 2 * t); };
	return points.map((p, i) => {
		const by = half(along[end] - along[i]) - half(along[i] - along[start]);
		return by ? { x: p.x - hy / h * by, y: p.y + hx / h * by } : p;
	});
}

/** From the end to the start, at the pace of the hand: a small gap goes on with the curve, a wide one is closed straight, as it is filled. */
function bridge(a: P, b: P, from: P, to: P, turns: number, length: number, pace: number): P[] {
	const gap = far(a, b), steps = Math.round(gap / pace), wide = WIDE_SHARE * length;
	const curve = fade(gap, wide) * fade(turns, Math.PI / 2);
	const pull = (d: P, chord: number, axis: 'x' | 'y') => chord + (d[axis] * gap / (Math.hypot(d.x, d.y) || 1) - chord) * curve;
	const at = (axis: 'x' | 'y', t: number) => {
		const chord = b[axis] - a[axis], m0 = pull(from, chord, axis), m1 = pull(to, chord, axis);
		return a[axis] + t * m0 + t * t * (3 * chord - 2 * m0 - m1) + t * t * t * (m0 + m1 - 2 * chord);
	};
	return Array.from({ length: Math.max(0, steps - 1) }, (_, k) => ({ x: at('x', (k + 1) / steps), y: at('y', (k + 1) / steps) }));
}

/** The points between the two ends of a line, about a stride from each other. */
function evenly(line: readonly P[], stride: number): P[] {
	let length = 0;
	for (let i = 1; i < line.length; i++) length += far(line[i - 1], line[i]);
	const parts = Math.round(length / stride), out: P[] = [];
	for (let i = 1, gone = 0; i < line.length && out.length < parts - 1; i++) {
		const a = line[i - 1], b = line[i], step = far(a, b);
		for (let at = (out.length + 1) * length / parts; at <= gone + step && out.length < parts - 1; at = (out.length + 1) * length / parts) {
			const t = step ? (at - gone) / step : 0;
			out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
		}
		gone += step;
	}
	return out;
}

/** A recognized shape has its corners twice (utils/quickShape.ts), for who paints it: here, each point once. */
export const onceEach = <T extends P>(points: readonly T[]): T[] => points.filter((p, i) => !i || p.x !== points[i - 1].x || p.y !== points[i - 1].y);

/** `pxPerWorld`: CSS px of the screen in one unit of the layer. From four points on. */
export function smoothOutline(drawn: readonly Point[], pxPerWorld: number): P[] {
	const once = onceEach(drawn), hand = once.length < 4 ? drawn : once, along = [0];
	for (let i = 1; i < hand.length; i++) along.push(along[i - 1] + far(hand[i - 1], hand[i]));
	const length = along[hand.length - 1], every = Math.max(1, Math.min(KEEP_EVERY, Math.floor(hand.length / 5)));
	const { start, end, from, to } = seam(hand, along, pxPerWorld), points = meet(hand, along, start, end, from, to, length);
	const turns = turnsOver(from, points[start].x - points[end].x, points[start].y - points[end].y, to, pxPerWorld);
	const pace = length / (points.length - 1), stride = every * pace;
	const first = Math.ceil(start / every) * every;
	let last = first + Math.floor((end - first) / every) * every;
	// Two kept points nearly together would be a corner nobody drew.
	if (along[end] - along[last] + far(points[end], points[start]) + along[first] - along[start] < 0.5 * stride && last - first > 2 * every) last -= every;
	const kept: P[] = [];
	for (let i = first; i <= last; i += every) kept.push(points[i]);
	kept.push(...evenly([...points.slice(last, end + 1), ...bridge(points[end], points[start], from, to, turns, length, pace), ...points.slice(start, first + 1)], stride));

	let ring = kept.map(({ x, y }) => ({ x, y }));
	for (let cut = 0; cut < CUTS; cut++) {
		ring = ring.flatMap((p, i) => {
			const next = ring[(i + 1) % ring.length];
			return [{ x: 0.75 * p.x + 0.25 * next.x, y: 0.75 * p.y + 0.25 * next.y }, { x: 0.25 * p.x + 0.75 * next.x, y: 0.25 * p.y + 0.75 * next.y }];
		});
	}
	return ring;
}
