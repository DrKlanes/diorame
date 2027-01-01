// What Diorame prints on the table: crop marks in two inks a little out of register, one mark per layer, the register cross
// with its purple dot and the symbol as a stamp (Diorame's motion system: the screen is a press sheet).
// Flat opaque shapes, not pictures: sharp up close, and the drawing's shadow falls on them without fighting.
// In the new interface, its ink with a rim of paper: seen on a light table and on a dark one. Same size, same place.
import { NEW_INTERFACE } from '../../../utils/newInterface';
import type { Layout } from './tableLayout';

/** `Rosa` goes under the other two: today's second pass; the paper, in the new interface. */
export type Ink = 'Rosa' | 'Azul' | 'Acento';
export const INKS: Record<Ink, readonly [number, number, number]> = NEW_INTERFACE ? { Rosa: [247, 245, 240], Azul: [27, 27, 26], Acento: [27, 27, 26] } : { Rosa: [230, 111, 177], Azul: [66, 97, 161], Acento: [154, 15, 248] };
/** Height over the table, m: the drawing's shadow lies above all of them (see LOW in usdz.ts). */
export const RISE: Record<Ink, number> = { Rosa: 0.0002, Azul: 0.0004, Acento: 0.0006 };
/** A convex outline on the table, [x, z] in m, counterclockwise seen from above. */
export type Patch = { ink: Ink; at: [number, number][] };
/** `front` stays put, `back` moves with the furthest layer (its z is measured from that layer), `tick` goes with each layer. */
export type Marks = { front: Patch[]; back: Patch[]; tick: Patch[]; stamp: { x: number; z: number; w: number; h: number; turn: number }; half: number; margin: number };

const bar = (ink: Ink, x: number, z: number, w: number, d: number): Patch => ({ ink, at: [[x - w / 2, z + d / 2], [x + w / 2, z + d / 2], [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]] });
const disc = (ink: Ink, x: number, z: number, r: number): Patch => ({ ink, at: Array.from({ length: 20 }, (_, i): [number, number] => [x + Math.cos(i * Math.PI / 10) * r, z - Math.sin(i * Math.PI / 10) * r]) });
const ring = (ink: Ink, x: number, z: number, r: number, t: number): Patch[] => Array.from({ length: 28 }, (_, i) => {
	const p = (k: number, q: number): [number, number] => [x + Math.cos(k * Math.PI / 14) * q, z - Math.sin(k * Math.PI / 14) * q];
	return { ink, at: [p(i, r - t / 2), p(i, r + t / 2), p(i + 1, r + t / 2), p(i + 1, r - t / 2)] };
});
/** How tall the stamp is for its width, and where its middle goes: the new one is round, and what it has over grows towards whoever looks. */
const STAMP = NEW_INTERFACE ? { tall: 1, z: 0.0778 } : { tall: 0.638, z: 0.055 };
/** How far the paper shows around a line `t` wide. */
const rimOf = (t: number) => t * 0.6;
const onPaper = (bars: Patch[], t: number): Patch[] => [...bars.map((p): Patch => {
	const [x, z] = [0, 1].map(a => p.at.reduce((sum, q) => sum + q[a], 0) / p.at.length);
	return { ink: 'Rosa', at: p.at.map(([px, pz]) => [px + Math.sign(px - x) * rimOf(t), pz + Math.sign(pz - z) * rimOf(t)]) };
}), ...bars];
/** The same patches printed twice, the pink a little off, as two passes of a press. */
const twice = (patches: Patch[], t: number, off = t * 0.9): Patch[] => NEW_INTERFACE ? onPaper(patches, t) : [...patches.map(p => ({ ink: 'Rosa' as const, at: p.at.map(([x, z]): [number, number] => [x + off, z + off * 0.7]) })), ...patches];

export function target(x: number, z: number, r: number, t: number): Patch[] {
	const cross = [bar('Azul', x, z, r * 3.4, t), bar('Azul', x, z, t, r * 3.4)], around = ring('Azul', x, z, r, t);
	return [...(NEW_INTERFACE ? [disc('Rosa', x, z, r + t / 2 + rimOf(t)), ...onPaper(cross, t), ...around] : twice([...around, ...cross], t)), disc('Acento', x, z, r * 0.34)];
}

export function marksOf(l: Layout): Marks {
	const side = Math.max(l.width, l.height), m = side * 0.02, t = side * 0.004, len = side * 0.05, gap = side * 0.018, X = Math.min(l.width / 2, Math.max(l.foot, side * 0.25)) + m;
	const front = Math.max(...l.planes.map(p => p.z)) + m;
	const corner = (sx: number, z: number, sz: number): Patch[] => [bar('Azul', sx * (X + gap + len / 2), z, len, t), bar('Azul', sx * X, z + sz * (gap + len / 2), t, len)];
	const w = side * 0.126, ticks = [-1, 1].map(s => bar('Azul', s * (X + gap + len * 0.2), 0, len * 0.4, t * 0.7));
	return {
		front: [...twice([...corner(-1, front, 1), ...corner(1, front, 1)], t), ...target(X - side * 0.045, front + side * 0.045, side * 0.014, t * 0.8)],
		back: twice([...corner(-1, -m, -1), ...corner(1, -m, -1)], t),
		tick: NEW_INTERFACE ? onPaper(ticks, t) : ticks,
		stamp: { x: -X + side * 0.02 + w / 2, z: front + side * STAMP.z, w, h: w * STAMP.tall, turn: 0.035 },
		half: X, margin: m,
	};
}

/** Where it is about to land (Android and headsets): the drawing's footprint, dotted every 5 cm of real table. */
export function landingOf(l: Layout): Patch[] {
	const k = marksOf(l), back = Math.min(...l.planes.map(p => p.z)), front = Math.max(...l.planes.map(p => p.z)), t = Math.max(l.width, l.height) * 0.0045, out: Patch[] = [];
	for (let x = -Math.floor(k.half / 0.05) * 0.05; x <= k.half; x += 0.05) for (let z = -Math.floor((k.margin - back) / 0.05) * 0.05; z <= front + k.margin; z += 0.05)
		if (Math.hypot(x, z) > 0.03) out.push(...(NEW_INTERFACE ? [disc('Rosa', x, z, t * 0.6 + rimOf(t))] : []), disc('Azul', x, z, t * 0.6));
	const shift = (p: Patch): Patch => ({ ...p, at: p.at.map(([x, z]): [number, number] => [x, z + back]) });
	return [...out, ...k.front.slice(0, 8), ...k.back.map(shift), ...target(0, 0, 0.014, t)];
}
