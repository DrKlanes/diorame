// An imported Blob back as a clean SVG path. The importer writes a corner as the same point twice, and a shape with holes
// as one line that goes into each hole and comes back over its own steps (utils/svgRead/outline.ts). Here the way there
// and back is taken out, which leaves the outline and its holes as closed paths of their own: an «O» in Illustrator is a
// compound path, with nothing joining its two rings. Nothing that is painted changes: those steps cancel each other out.
import type { Point } from '../../../types/strataTypes';

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
/** Where the same point comes twice in a row: the corners, plus both ends. */
const cornersOf = (pts: readonly Point[]): number[] => {
	const at = [0];
	for (let i = 1; i < pts.length - 2; i++) if (same(pts[i], pts[i + 1])) { at.push(i); i++; }
	return at;
};

/** The closed lines the outline is made of; the first is the one that goes round everything. */
export function loopsOf(pts: readonly Point[]): Point[][] {
	const corners = cornersOf(pts);
	const loops: Point[][] = [];
	// What is left of the line so far, stretch by stretch (from one corner to the next, both included).
	const open: { key: string; points: Point[] }[] = [];
	const close = (from: number) => {
		const line = open.splice(from).flatMap(s => s.points);
		// A hole begins at a corner: twice, as it was in the whole line.
		if (line.length > 2) loops.push(from ? [line[0], ...line] : line);
	};
	corners.forEach((c, k) => {
		const from = k ? c + 1 : 0, to = corners[k + 1] ?? pts.length - 1;
		const points = pts.slice(from, to + 1);
		const steps = points.map(p => `${p.x},${p.y}`);
		const back = [...steps].reverse().join(' ');
		let there = open.length - 1;
		while (there >= 0 && open[there].key !== back) there--;
		if (there < 0 || steps[0] === steps[steps.length - 1]) { open.push({ key: steps.join(' '), points }); return; }
		close(there + 1);
		open.pop();
	});
	close(0);
	return loops.reverse();
}

const n = (v: number) => String(Math.round(v * 100) / 100);

/** One loop as path data: the curve drawSmoothLine paints, without the empty steps, and straight where it is straight. */
function loopPath(pts: readonly Point[]): string {
	let at = pts[0], d = `M${n(at.x)},${n(at.y)}`, way: Point | null = null;
	const line = (to: Point) => {
		const dx = to.x - at.x, dy = to.y - at.y, len = Math.hypot(dx, dy);
		if (len < 1e-6) return;
		// Straight on from the last one: the same line, longer.
		if (way && Math.abs(way.x * dy - way.y * dx) < 1e-3 * len && way.x * dx + way.y * dy > 0) d = d.slice(0, d.lastIndexOf(' L'));
		else way = { x: dx / len, y: dy / len };
		d += ` L${n(to.x)},${n(to.y)}`;
		at = to;
	};
	for (let i = 1; i < pts.length - 1; i++) {
		const c = pts[i], to = { x: (c.x + pts[i + 1].x) / 2, y: (c.y + pts[i + 1].y) / 2 };
		const bend = Math.abs((c.x - at.x) * (to.y - at.y) - (c.y - at.y) * (to.x - at.x));
		if (bend < 1e-3 * (Math.hypot(to.x - at.x, to.y - at.y) || 1)) { line(to); continue; }
		d += ` Q${n(c.x)},${n(c.y)} ${n(to.x)},${n(to.y)}`;
		at = to;
		way = null;
	}
	line(pts[pts.length - 1]);
	return d + ' Z';
}

/** Path data of an outline with holes, or null for any other shape: those are written as they always were. */
export function outlinePathData(pts: readonly Point[]): string | null {
	if (cornersOf(pts).length < 4) return null;
	const loops = loopsOf(pts);
	return loops.length > 1 ? loops.map(loopPath).join(' ') : null;
}
