// The outline of the row of the effects: the band, with its round corners, and a round head over each column that is on. It is what a
// ball touches rolling over them from one end to the other, and where the ball does not reach, the ball itself: every bend is a piece of
// a circle that goes into the next one with no corner, however tall the heads are and however close to each other or to an end.

/** A round thing the ball rolls over: its middle and its radius. A head also has straight sides under its middle. */
type Round = { x: number; y: number; r: number; isHead: boolean };
export type Band = { wide: number; tall: number; corner: number };

/** `heads`: the middle and the top of each one, upwards from the bottom of the band. `join`: the radius of the ball. */
export function bandBody({ wide, tall, corner }: Band, heads: { x: number; top: number }[], radius: number, join: number): string {
	const rounds: Round[] = [
		{ x: corner, y: tall - corner, r: corner, isHead: false },
		...heads.filter(h => h.top > tall).map(h => ({ x: h.x, y: h.top - radius, r: radius, isHead: true })),
		{ x: wide - corner, y: tall - corner, r: corner, isHead: false },
	];
	/** How high the middle of the ball is over this round thing (-1: over the flat of the band). */
	const over = (i: number, x: number) => {
		if (i < 0) return x >= corner && x <= wide - corner ? tall + join : -Infinity;
		const o = rounds[i], away = x - o.x, reach = o.r + join;
		return Math.abs(away) > reach ? -Infinity : o.y + Math.sqrt(reach * reach - away * away);
	};
	const highest = (x: number) => { let best = -1; for (let i = 0; i < rounds.length; i++) if (over(i, x) > over(best, x)) best = i; return best; };

	// Everywhere the ball can go from one to another: where a side begins or ends, and where two of them are as high.
	const stops = [corner, wide - corner];
	rounds.forEach((a, i) => {
		const ra = a.r + join, rise = tall + join - a.y;
		if (a.isHead) stops.push(a.x - ra, a.x + ra);
		if (Math.abs(rise) < ra) { const d = Math.sqrt(ra * ra - rise * rise); stops.push(a.x - d, a.x + d); }
		for (const b of rounds.slice(i + 1)) {
			const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rb = b.r + join;
			if (!d || d > ra + rb || d < Math.abs(ra - rb)) continue;
			const along = (ra * ra - rb * rb + d * d) / (2 * d), aside = Math.sqrt(Math.max(0, ra * ra - along * along));
			stops.push(a.x + (along * dx - aside * dy) / d, a.x + (along * dx + aside * dy) / d);
		}
	});
	const xs = [-join, ...stops.filter(x => x > -join && x < wide + join).sort((a, b) => a - b), wide + join];

	const n = (v: number) => v.toFixed(2), at = (x: number, y: number) => `${n(x)} ${n(-y)}`;
	/** Where the ball, with its middle here, touches it. */
	const touch = (i: number, x: number, y: number): [number, number] => {
		if (i < 0) return [x, tall];
		const o = rounds[i];
		if (o.isHead && y < o.y) return [o.x + Math.sign(x - o.x) * o.r, y];
		const k = o.r / Math.hypot(x - o.x, y - o.y);
		return [o.x + (x - o.x) * k, o.y + (y - o.y) * k];
	};
	/** From where the pen is, along it, to there. The pen is under the middle of a head on its way up, and there is under it on the way down. */
	const along = (i: number, from: [number, number], to: [number, number]) => {
		if (i < 0) return `L${at(...to)}`;
		const o = rounds[i];
		const up = o.isHead && from[1] < o.y ? `L${at(o.x - o.r, o.y)}` : '', isDown = o.isHead && to[1] < o.y;
		return `${up}A${n(o.r)} ${n(o.r)} 0 0 1 ${isDown ? `${at(o.x + o.r, o.y)}L${at(...to)}` : at(...to)}`;
	};

	let d = `M${at(corner, 0)}A${corner} ${corner} 0 0 1 ${at(0, corner)}L${at(0, tall - corner)}`, pen: [number, number] = [0, tall - corner], now = 0;
	for (let k = 1; k < xs.length - 1; k++) {
		if (xs[k + 1] - xs[k] < 1e-6) continue;
		const next = highest((xs[k] + xs[k + 1]) / 2);
		if (next === now) continue;
		const x = xs[k], y = Math.min(over(now, x - 1e-7), over(next, x + 1e-7)), leaves = touch(now, x, y), lands = touch(next, x, y);
		d += `${along(now, pen, leaves)}A${n(join)} ${n(join)} 0 0 0 ${at(...lands)}`;
		pen = lands; now = next;
	}
	return `${d}${along(now, pen, [wide, tall - corner])}L${at(wide, corner)}A${corner} ${corner} 0 0 1 ${at(wide - corner, 0)}Z`;
}
