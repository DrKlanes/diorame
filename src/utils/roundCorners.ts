type P = { x: number; y: number };

const DEG = Math.PI / 180;
/** Of the shortest side, the most a corner takes: some of it is always left straight. */
const SHARE = 0.4;

/**
 * The Suavizado of a rectangle of the Pincel (utils/quickShape.ts): its corners become arcs, as far as that radius. As many points as there were,
 * for the grain of Ink, which goes point by point. Each one is taken by where it is, not by its turn: an outline that runs on over its own start
 * still meets it. An ellipse and a straight line have no corner, and come out as they were.
 */
export function roundCorners<T extends P>(points: readonly T[], radius: number): T[] {
	const turn = points.map((p, i) => {
		const a = points[i - 1], b = points[i + 1];
		return a && b ? Math.abs(Math.atan2((p.x - a.x) * (b.y - p.y) - (p.y - a.y) * (b.x - p.x), (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y))) : 0;
	});
	// A right angle between two straight sides: the tip of a thin ellipse told by few points turns as much, but so do those next to it.
	const isRight = (i: number) => Math.abs(turn[i] - 90 * DEG) < DEG, isSide = (i: number) => turn[i] < DEG || isRight(i);
	const way = (c: P, to: P) => { const d = Math.hypot(to.x - c.x, to.y - c.y); return { x: (to.x - c.x) / d, y: (to.y - c.y) / d }; };
	const corners = points.flatMap((c, i) => (isRight(i) && isSide(i - 1) && isSide(i + 1) ? [{ c, back: way(c, points[i - 1]), on: way(c, points[i + 1]) }] : []));
	let r = radius;
	for (const { c } of corners) for (const { c: d } of corners) if (c !== d) r = Math.min(r, SHARE * Math.hypot(c.x - d.x, c.y - d.y));
	return points.map(p => {
		const at = corners.find(({ c }) => Math.hypot(p.x - c.x, p.y - c.y) < r);
		if (!at) return p;
		const { c, back, on } = at, past = (p.x - c.x) * (on.x - back.x) + (p.y - c.y) * (on.y - back.y), a = (past / r + 1) * 45 * DEG, u = 1 - Math.sin(a), v = 1 - Math.cos(a);
		return { ...p, x: c.x + r * (u * back.x + v * on.x), y: c.y + r * (u * back.y + v * on.y) };
	});
}
