// Where the axis of the symmetry is on the screen, where its handles go, and what a hand does to it. Pure numbers.
import type { SymmetryAxis } from '../../../../utils/symmetryAxis';
import { clamp } from '../springs';

export type Spot = { x: number; y: number };
export type Room = { left: number; top: number; right: number; bottom: number };
/** The centre of the canvas on the screen, and px per unit of the drawing. */
export type View = { x: number; y: number; zoom: number };

/** From the middle handle to each of the two that turn it, at most. */
const ARM = 96;
/** What the axis catches on holds it this close, and lets go little by little up to here: px, and radians. */
const CATCH = { px: [7, 20], turn: [.045, .13] } as const;

const normal = (angle: number): Spot => ({ x: Math.cos(angle), y: Math.sin(angle) });

/** What is left of the screen for the handles: clear of its edges, the top bar, the strip of layers, the tools and the palette. */
export function roomOf(width: number, height: number, top: number, side: number): Room {
	const left = 76, right = Math.max(left + 90, width - side), low = top + 26;
	return { left, top: low, right, bottom: Math.max(low + 70, height - 176) };
}
const less = (r: Room, by: number): Room => ({ left: r.left + by, top: r.top + by, right: r.right - by, bottom: r.bottom - by });
const inside = (r: Room, p: Spot, slack = .5) => p.x >= r.left - slack && p.x <= r.right + slack && p.y >= r.top - slack && p.y <= r.bottom + slack;
const held = (r: Room, p: Spot): Spot => ({ x: clamp(p.x, r.left, r.right), y: clamp(p.y, r.top, r.bottom) });

/** The point of the axis nearest to another. */
export function onAxis(view: View, { angle, offset }: SymmetryAxis, p: Spot): Spot {
	const n = normal(angle), d = offset * view.zoom - (p.x - view.x) * n.x - (p.y - view.y) * n.y;
	return { x: p.x + d * n.x, y: p.y + d * n.y };
}

/** The stretch of the axis that crosses a room, or null. Its first end is the upper one; when it lies down, the left one. */
export function stretch(view: View, axis: SymmetryAxis, r: Room): [Spot, Spot] | null {
	const n = normal(axis.angle), p = onAxis(view, axis, { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 });
	let from = -Infinity, to = Infinity;
	for (const [at, by, a, b] of [[p.x, -n.y, r.left, r.right], [p.y, n.x, r.top, r.bottom]]) {
		if (Math.abs(by) < 1e-9) { if (at < a || at > b) return null; continue; }
		const s = (a - at) / by, t = (b - at) / by;
		from = Math.max(from, Math.min(s, t));
		to = Math.min(to, Math.max(s, t));
	}
	if (from > to) return null;
	const ends = [from, to].map(t => ({ x: p.x - n.y * t, y: p.y + n.x * t }));
	const isUp = Math.abs(n.x) > Math.SQRT1_2 - 1e-9;
	return (isUp ? ends[0].y <= ends[1].y : ends[0].x <= ends[1].x) ? [ends[0], ends[1]] : [ends[1], ends[0]];
}

/** The one handle at rest: at an end of the axis or, with the axis out of sight, at the edge it is beyond. */
export function gripAt(view: View, axis: SymmetryAxis, room: Room): Spot {
	return stretch(view, axis, room)?.[0] ?? held(room, onAxis(view, axis, { x: (room.left + room.right) / 2, y: (room.top + room.bottom) / 2 }));
}

export type Handles = { middle: Spot; turns: [Spot, Spot]; /** Where the middle one may go: the others fit around it. */ inner: Room };

/** `pivot`: where the hand left the middle one, in units of the drawing. If not, the centre of the canvas while it is on the axis. */
export function handlesAt(view: View, axis: SymmetryAxis, room: Room, pivot: Spot | null): Handles {
	const arm = Math.min(ARM, Math.min(room.right - room.left, room.bottom - room.top) / 2 - 4), inner = less(room, arm), n = normal(axis.angle);
	const kept = pivot && { x: view.x + pivot.x * view.zoom, y: view.y + pivot.y * view.zoom }, near = onAxis(view, axis, view), across = stretch(view, axis, inner);
	const middle = kept && inside(inner, kept) ? kept : inside(inner, near) ? near
		: across ? { x: (across[0].x + across[1].x) / 2, y: (across[0].y + across[1].y) / 2 } : gripAt(view, axis, inner);
	const turn = (by: number): Spot => ({ x: middle.x + n.y * by, y: middle.y - n.x * by });
	return { middle, turns: [turn(arm), turn(-arm)], inner };
}

/** Where «Al centro» goes: beside the middle handle, on the side with more room. `w`, `h`: its size. */
export function besideAt(middle: Spot, angle: number, room: Room, w: number, h: number): Spot {
	const n = normal(angle), far = 34 + Math.abs(n.x) * w / 2 + Math.abs(n.y) * h / 2;
	const [a, b] = [far, -far].map(d => ({ x: middle.x + n.x * d, y: middle.y + n.y * d }));
	return inside(room, a) ? a : b;
}

/** Nothing within its reach, and from there on it catches up with the hand without a jump. */
export function magnet(v: number, [hold, until]: readonly [number, number]): number {
	const d = Math.abs(v);
	return d <= hold ? 0 : d < until ? Math.sign(v) * (d - hold) * until / (until - hold) : v;
}

type Moved = { axis: SymmetryAxis; pivot: Spot; caught: boolean };

/** The axis taken by the middle handle to a point of the screen. It catches on the centre of the canvas. */
export function moveTo(view: View, angle: number, to: Spot, inner: Room): Moved {
	const p = held(inner, to), n = normal(angle), d = (p.x - view.x) * n.x + (p.y - view.y) * n.y, off = magnet(d, CATCH.px);
	return {
		axis: { angle, offset: off / view.zoom }, caught: !off,
		pivot: { x: (p.x + (off - d) * n.x - view.x) / view.zoom, y: (p.y + (off - d) * n.y - view.y) / view.zoom },
	};
}

/** The axis turned around the middle handle. It catches upright and lying down. */
export function turnTo(view: View, wanted: number, middle: Spot, catches = true): Moved {
	const half = Math.PI / 2;
	let angle = wanted - Math.PI * Math.round(wanted / Math.PI);
	const flat = Math.abs(angle) > half / 2 ? Math.sign(angle) * half : 0;
	if (catches) angle = flat + magnet(angle - flat, CATCH.turn);
	const caught = angle === flat;
	if (angle <= -half) angle += Math.PI;
	const n = normal(angle), pivot = { x: (middle.x - view.x) / view.zoom, y: (middle.y - view.y) / view.zoom }, offset = pivot.x * n.x + pivot.y * n.y;
	// Around the centre of the canvas, it stays exactly on it.
	return { axis: { angle, offset: Math.abs(offset * view.zoom) < .05 ? 0 : offset }, caught, pivot };
}
