// «Bajo la línea»: where in its layer goes a shape that is clipped to what there is and lies under the lines. It is one of Dentro; only
// its place in the order is its own, so the .dior, the painters and the exports know nothing of it.
//
// Its place: over the highest fill it touches, and right before the first line over that fill. The lines it does not touch make no
// difference, whichever side of them it is on.
import type { Shape } from '../../../types/strataTypes';
import { outlineOf } from './outline';

/** What it touches: the highest fill, and the last of those painted with Detrás. */
export type Touch = { fill?: string; behind?: string };

export const isStroke = (s: Shape): boolean => !!s.originalPoints && !s.isEraser;

/**
 * The lines of a layer: the strokes of the Pincel but for those that colour. Those painted with Detrás do, and those painted with this
 * same way: known because they lie before a line that is older, or because they are in `colours`.
 */
export function linesOf(shapes: readonly Shape[], colours: ReadonlySet<string>): Set<Shape> {
	const lines = new Set<Shape>();
	let oldest = Infinity;
	for (let i = shapes.length - 1; i >= 0; i--) {
		const s = shapes[i];
		if (!isStroke(s) || s.isDrawBehind || (s.isDrawInside && (colours.has(s.id) || oldest < (s.t ?? 0)))) continue;
		lines.add(s);
		oldest = Math.min(oldest, s.t ?? 0);
	}
	return lines;
}

/** The layer from the bottom up, as it is seen: what is painted with Detrás goes under all there was. */
export function stackOf(shapes: readonly Shape[], depth = 0): Shape[] {
	const stack: Shape[] = [];
	for (let i = 0; i < shapes.length;) {
		const id = shapes[i].group?.[depth];
		let end = i + 1;
		if (id !== undefined) while (end < shapes.length && shapes[end].group?.[depth] === id) end++;
		if (id !== undefined) stack.push(...stackOf(shapes.slice(i, end), depth + 1));
		else if (shapes[i].isDrawBehind && !shapes[i].isEraser) stack.unshift(shapes[i]);
		else stack.push(shapes[i]);
		i = end;
	}
	return stack;
}

const isWithin = (s: Shape | undefined, path: readonly string[]) => !!s && path.every((id, d) => s.group?.[d] === id);
const isAt = (s: Shape, path: readonly string[]) => (s.group?.length ?? 0) === path.length;

function meet(a: Shape, b: Shape): boolean {
	if (a.type === 'text' || b.type === 'text') return true;
	const p = outlineOf(a.points), q = outlineOf(b.points), more = ((a.brushThickness ?? 0) + (b.brushThickness ?? 0)) / 2 + 1;
	return p.minX - more <= q.maxX && p.maxX + more >= q.minX && p.minY - more <= q.maxY && p.maxY + more >= q.minY;
}

/**
 * A shape of Detrás taken to the bottom of its level, where it is seen, for something to go between it and the lines drawn before it.
 * What an eraser or something of Dentro did before it came, it did to what there was then: if they meet, that goes in a group of its
 * own, like those of a merged layer, and not a pixel changes.
 */
function sink(shapes: Shape[], it: Shape): Shape[] {
	const at = shapes.indexOf(it), path = it.group ?? [], acts = (s: Shape) => isAt(s, path) && (s.isEraser || (s.isDrawInside && !s.isDrawBehind)) && meet(s, it);
	let bottom = at;
	while (bottom > 0 && isWithin(shapes[bottom - 1], path)) bottom--;
	let from = bottom;
	while (from < at && shapes[from].isDrawBehind && !shapes[from].isEraser && isAt(shapes[from], path)) from++;
	if (from === at) return shapes;
	let end = at;
	while (end > from && !acts(shapes[end - 1])) end--;
	if (end === from) return [...shapes.slice(0, from), it, ...shapes.slice(from, at), ...shapes.slice(at + 1)];
	const id = `g${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
	const apart = shapes.slice(bottom, end).map(s => ({ ...s, group: [...path, id, ...(s.group ?? []).slice(path.length)] }));
	return [...shapes.slice(0, bottom), it, ...apart, ...shapes.slice(end, at), ...shapes.slice(at + 1)];
}

/** All of Detrás that came up to one of them, which is over those that came after. */
function sunk(shapes: Shape[], last: string): Shape[] {
	const at = shapes.findIndex(s => s.id === last), path = shapes[at]?.group ?? [];
	return shapes.filter((s, i) => i <= at && s.isDrawBehind && !s.isEraser && isAt(s, path) && isWithin(s, path)).reduce(sink, shapes);
}

/** The shapes of a layer with one more, in its place. In a merged layer it goes into the group of what it touches. */
export function putUnder(layer: Shape[], added: Shape, { fill, behind }: Touch, colours: ReadonlySet<string>): Shape[] {
	const shapes = behind ? sunk(layer, behind) : layer, lines = linesOf(shapes, colours);
	let i = shapes.findIndex(s => s.id === fill);
	const path = shapes[i]?.group ?? [];
	for (i++; i < shapes.length && isWithin(shapes[i], path);) {
		const id = shapes[i].group?.[path.length];
		let end = i + 1;
		if (id !== undefined) while (end < shapes.length && shapes[end].group?.[path.length] === id) end++;
		if (shapes.slice(i, end).some(s => lines.has(s))) break;
		i = end;
	}
	return [...shapes.slice(0, i), path.length ? { ...added, group: [...path] } : added, ...shapes.slice(i)];
}
