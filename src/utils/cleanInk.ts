// «Tinta limpia» (docs/suavizado-pincel.md): the thick and thin of Ink with a clean edge, without its wobble. A line mode of its
// own, so it is the same with «Suavizado» on or off, and on a layer that was drawn in another mode.
import { evenLine } from './evenLine';
import { keptFor } from './keptLines';
import { inkCentreLine, inkOutline, inkSeedFor, inkSegment, type InkStretch } from './strokeGenerators';

type P = { x: number; y: number };

/** A corner that turns more than this is given a round tip: `TIP_POINTS` on an arc this small against the step of the line. */
const TIP_FROM = 50 * Math.PI / 180, TIP_POINTS = 9, TIP_SHARE = 0.1;
/** How far out of a corner its inner edge goes, against the step: enough for both sides of the corner to overlap. */
const PIVOT_SHARE = 0.25;

/** Just under Ink's step, so that Ink puts nothing between. */
export const cleanStep = (thickness: number): number => 0.95 * inkSegment(thickness);

/** As in Ink, with its even steps for numbers. `from`: the length of the stroke at the second of the points (utils/evenLine.ts). */
export type CleanStretch = InkStretch & {
	from?: number;
	/** Written: the length up to each of the points given. */
	lengths: ArrayLike<number>;
};

type Corner = { point: P; out: number; turn: number; height: number };

/** A corner: the way out of it, how much it turns, from -π to π, and how far it stands out. */
function cornerAt(before: P, point: P, after: P): Corner {
	const into = Math.atan2(point.y - before.y, point.x - before.x), turned = Math.atan2(after.y - point.y, after.x - point.x) - into;
	const turn = turned - 2 * Math.PI * Math.round(turned / (2 * Math.PI)), out = into + turn / 2 - Math.sign(turn) * Math.PI / 2;
	return { point, out, turn, height: (point.x - (before.x + after.x) / 2) * Math.cos(out) + (point.y - (before.y + after.y) / 2) * Math.sin(out) };
}

const away = (p: P, angle: number, d: number): P => ({ x: p.x + d * Math.cos(angle), y: p.y + d * Math.sin(angle) });

/**
 * Ink's centre line on even steps, or the hand's own would show on the edge, and with round corners. The outline is the line moved
 * along its normal, which in a sharp turn jumps from one side to the other: the brush would end cut straight. On an arc too
 * small to be seen, the normal goes round the tip. `turns`: see inkOutline.
 */
function cleanSpine(points: readonly P[], thickness: number, start?: number) {
	const step = cleanStep(thickness), { line, arc, first } = evenLine(points, step, start), corners = new Map<number, Corner>();
	for (let i = 1; i < points.length - 1; i++) {
		const node = Math.round(arc[i] / step) - first;
		if (node < 1 || node > line.length - 2) continue;
		// Judged two steps to each side: next to the corner the line may not have turned yet.
		const corner = cornerAt(line[Math.max(0, node - 2)], points[i], line[Math.min(line.length - 1, node + 2)]);
		if (Math.abs(corner.turn) < TIP_FROM) continue;
		// Of the points around one corner, the corner is the one that stands out the most.
		const near = [node - 2, node - 1, node, node + 1, node + 2].filter(n => corners.has(n));
		if (near.some(n => corners.get(n)!.height >= corner.height)) continue;
		for (const n of near) corners.delete(n);
		corners.set(node, corner);
	}
	const rounded = line.flatMap((p, i): { x: number; y: number; node?: number; at?: { side: number; pivot: P } }[] => {
		const corner = corners.get(i);
		if (!corner) return [{ ...p, node: first + i }];
		const { point, out, turn } = corner, centre = away(point, out, -TIP_SHARE * step);
		const at = { side: Math.sign(turn), pivot: away(point, out, PIVOT_SHARE * step) };
		return Array.from({ length: TIP_POINTS }, (_, k) => ({ ...away(centre, out + turn * (k / (TIP_POINTS - 1) - 0.5), TIP_SHARE * step), at }));
	});
	// Ink puts a point between two where a corner has moved them apart: those are of no corner.
	const from: number[] = [], spine = inkCentreLine(rounded, thickness, from);
	return { spine, turns: from.map(i => rounded[i]?.at), nodes: from.map(i => rounded[i]?.node ?? -1), lengths: arc };
}

/** `inkSeed`, `mirrored` and `isPulled`: as in generateInkStroke. */
export function cleanInkStroke(points: P[], thickness: number, inkSeed: number = inkSeedFor(points), mirrored?: boolean, stretch?: CleanStretch, isPulled?: boolean): P[] {
	if (points.length < 2) return points;
	if (mirrored) {
		const flipX = (p: P) => ({ x: -p.x, y: p.y });
		const flipped = isPulled ? keptFor(points, 'flip', () => points.map(flipX)) : points.map(flipX);
		return cleanInkStroke(flipped, thickness, inkSeed, false, undefined, isPulled).map(flipX);
	}
	const made = () => cleanSpine(points, thickness, stretch?.from);
	const { spine, turns, nodes, lengths } = isPulled ? keptFor(points, `clean ${inkSegment(thickness)}`, made) : made();
	if (stretch) stretch.lengths = lengths;
	return inkOutline(spine, thickness, inkSeed, turns, stretch, i => nodes[i]);
}
