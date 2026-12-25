import { curveThrough } from './strokeGenerators';

type P = { x: number; y: number };

export type EvenLine = {
	line: P[];
	/** Where along the points given each one of the line is. 2.5: half way from the third to the fourth. */
	at: number[];
	/** The length up to each of the points given. */
	arc: Float64Array;
	length: number;
	/** The number of the first one of the line, counting from the start of the stroke. */
	first: number;
	/** The last step, the only one that is not `step`: from half of one to one and a half. */
	last: number;
};

/**
 * The curve through the points, with a point every `step` counted from the start: those already placed stay where they are as a stroke grows.
 * `from`: the points are a stretch of a longer stroke, which has this length at the second one; the first only gives the curve its way in.
 */
export function evenLine(points: readonly P[], step: number, from?: number): EvenLine {
	const where: number[] = [], curve = curveThrough([...points], step, where), tail = points[points.length - 1];
	const line: P[] = [], at: number[] = [], arc = new Float64Array(points.length);
	const first = from === undefined ? 0 : Math.ceil(from / step);
	let length = from ?? 0;
	if (from !== undefined) arc[1] = from;
	for (let i = from === undefined ? 1 : where.indexOf(1) + 1; i < curve.length; i++) {
		const a = curve[i - 1], b = curve[i], d = Math.hypot(b.x - a.x, b.y - a.y), end = length + d;
		for (let s = (first + line.length) * step; s < end; s = (first + line.length) * step) {
			const t = d > 0 ? Math.max(0, s - length) / d : 0;
			line.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
			at.push(where[i - 1] + (where[i] - where[i - 1]) * t);
		}
		length = end;
		if (Number.isInteger(where[i])) arc[where[i]] = length;
	}
	if (length - (first + line.length - 1) * step < step / 2 && line.length > 1) { line.pop(); at.pop(); }
	const last = length - (first + line.length - 1) * step;
	line.push({ x: tail.x, y: tail.y });
	at.push(points.length - 1);
	return { line, at, arc, length, first, last };
}
