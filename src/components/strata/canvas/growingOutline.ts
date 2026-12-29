// The outline of a stroke of Ink or «Tinta limpia» that is being drawn: only the stretch that is not painted yet, exactly as it
// comes out within the whole (canvas/growingStroke.ts). And the edges of a stretch, traced as ScreenRun.traceSmooth traces the whole.
import { cleanInkStroke, cleanStep, type CleanStretch } from '../../../utils/cleanInk';
import { inkGap, isApart } from '../../../utils/inkSamples';
import { generateInkStroke, inkSegment } from '../../../utils/strokeGenerators';
import type { Mirror } from '../../../utils/symmetryAxis';

type P = { x: number; y: number };

/** Points of the line, on the side they go. */
export function acrossOf(points: readonly P[], mirror: Mirror | null): P[] {
	if (!mirror) return points.map(p => ({ x: p.x, y: p.y }));
	const { xx, xy, x0, yy, y0 } = mirror;
	return points.map(p => ({ x: xx * p.x + xy * p.y + x0, y: xy * p.x + yy * p.y + y0 }));
}

/** Points of the outline made again before the stretch: what is missing before them no longer reaches it. */
export const LEAD = 24;
/** Points next to the last settled one of the line that can still move. */
const UNSETTLED = 8;

export type Stretch = {
	/** One side forward, from `cap` on, the round end, and the other side back. */
	outline: P[];
	/** Points of each round end, the first ones and those in the middle. */
	cap: number;
	/** Points of each side. */
	size: number;
	/** Of them, the first that is not painted, and the last that will not move (less than `from` if there is none). */
	from: number;
	settled: number;
};

export class GrowingOutline {
	/** Up to where it is painted: the number of a point and the length of the stroke up to it. */
	private painted: { node: number; arc: number } | null = null;
	/** The settled points of the line the outline goes through: in Ink, not those it passes over (utils/inkSamples.ts). */
	private readonly through = [0];
	/** For each of them, how much of the stroke comes before it: points in Ink, length in «Tinta limpia». */
	private readonly marks = [0];
	/** Up to which point of the line they are known. */
	private known = 1;
	private made: { nodes: number[]; arcs: number[] } = { nodes: [], arcs: [] };

	/** `mirror`: for the other side of the symmetry. */
	constructor(private readonly isClean: boolean, private readonly thickness: number, private readonly seed: number, private readonly mirror: Mirror | null) {}

	/** `line`: the whole line; `settled`: how many of its points will not change. */
	next(line: readonly P[], settled: number): Stretch {
		const { through, marks, painted, thickness, isClean } = this, unit = isClean ? cleanStep(thickness) : 1;
		const near = painted ? (painted.node - LEAD) * unit : 0;
		let a = marks.length - 1;
		while (a > 0 && marks[a] > near) a--;
		// «Tinta limpia» also takes the point before, for the curve to come in as it does.
		const start = a < 2 ? 0 : isClean ? a - 1 : through[a], points = acrossOf(start ? line.slice(start) : line, this.mirror);
		const stretch: CleanStretch = { first: start && !isClean ? marks[a] : 0, from: start && isClean ? marks[a] : undefined, known: start ? painted : null, nodes: [], arcs: [], lengths: [] };
		const outline = isClean ? cleanInkStroke(points, thickness, this.seed, false, stretch) : generateInkStroke(points, thickness, this.seed, false, stretch);
		const step = inkSegment(thickness), gap = inkGap(step);
		for (; this.known < settled - 1; this.known++) {
			const i = this.known, before = line[through[through.length - 1]];
			if (isClean) marks.push(stretch.lengths[i - start]);
			else if (isApart(before, line[i], gap)) marks.push(marks[marks.length - 1] + Math.max(1, Math.ceil(Math.hypot(line[i].x - before.x, line[i].y - before.y) / step)));
			else continue;
			through.push(i);
		}
		this.made = stretch;
		const { nodes } = stretch, sure = marks.length - (isClean ? 1 : 3), last = settled > 2 && sure >= 0 ? marks[sure] / unit - UNSETTLED : -1;
		let end = nodes.length - 1;
		while (end >= 0 && (nodes[end] < 0 || nodes[end] > last)) end--;
		return { outline, cap: (outline.length - 2 * nodes.length) / 2, size: nodes.length, from: painted ? nodes.indexOf(painted.node) : 0, settled: end };
	}

	/** The last stretch is painted up to one of its points. */
	paintedTo(i: number): void {
		this.painted = { node: this.made.nodes[i], arc: this.made.arcs[i] };
	}
}

type Path = Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'lineTo' | 'quadraticCurveTo'>;

/** From half way to the point `from` to half way past the point `to`. */
function smooth(ctx: Path, xy: Float64Array, from: number, to: number): void {
	for (let i = 2 * from; i <= 2 * to; i += 2) ctx.quadraticCurveTo(xy[i], xy[i + 1], (xy[i] + xy[i + 2]) / 2, (xy[i + 1] + xy[i + 3]) / 2);
}
const half = (xy: Float64Array, i: number): [number, number] => [(xy[2 * i] + xy[2 * i + 2]) / 2, (xy[2 * i + 1] + xy[2 * i + 3]) / 2];

/** The outline between two points of its sides, cut straight across. 0 is the start of the stroke; null, its end. */
export function traceStretch(ctx: Path, xy: Float64Array, n: number, cap: number, from: number, to: number | null): void {
	const left = (i: number) => cap + i, right = (i: number) => n - 1 - i;
	ctx.beginPath();
	if (from > 0) {
		ctx.moveTo(...half(xy, left(from) - 1));
		if (to === null) smooth(ctx, xy, left(from), right(from));
		else {
			smooth(ctx, xy, left(from), left(to));
			ctx.lineTo(...half(xy, right(to) - 1));
			smooth(ctx, xy, right(to), right(from));
		}
		return;
	}
	if (to === null) ctx.moveTo(xy[0], xy[1]);
	else {
		ctx.moveTo(...half(xy, right(to) - 1));
		smooth(ctx, xy, right(to), n - 2);
		ctx.lineTo(xy[2 * n - 2], xy[2 * n - 1]);
		ctx.lineTo(xy[0], xy[1]);
	}
	smooth(ctx, xy, 1, to === null ? n - 2 : left(to));
	if (to === null) ctx.lineTo(xy[2 * n - 2], xy[2 * n - 1]);
}

/** A line between two of its points, to be stroked. 0 is its start; null, its end. */
export function traceLine(ctx: Path, xy: Float64Array, n: number, from: number, to: number | null): void {
	ctx.beginPath();
	if (from > 0) ctx.moveTo(...half(xy, from - 1));
	else ctx.moveTo(xy[0], xy[1]);
	smooth(ctx, xy, Math.max(1, from), to ?? n - 2);
	if (to === null) ctx.lineTo(xy[2 * n - 2], xy[2 * n - 1]);
}
