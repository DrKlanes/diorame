// The outline of a line with round tips and joins: what the canvas strokes for Uniforme (canvas/renderPathShape.ts), as the points
// of a shape that is filled. It goes along one side of the line and comes back along the other.
//
// Line and outline are drawn with the same curve, a quadratic at each point between the middles of its two sides (drawSmoothLine).
// Moving those points to a side moves the curve with them, so where the line turns gently the outline has a point for each of its
// own. Where it turns more than its width lets it, the outside goes around in an arc; the inside would fold over itself and,
// filled, leave holes: there it is made of straight stretches that go through the line itself, and so it only ever adds.
type P = { x: number; y: number };
/** A piece of curve: the point it bends towards, where it ends, and how much it turns. */
type Bend = { by: P; to: P; turn: number };

/** The most a piece of the outline turns (rad). */
const TURN = 24 * Math.PI / 180;
/** A tip, in this many pieces. */
const TIP = 10;
/** Inside a turn wider than this, moving its point is no longer enough. */
const WIDE = 60 * Math.PI / 180;
/** How far from its place the curve can go (units of the drawing). */
const OFF = 0.05;

const far = (a: P, b: P) => Math.hypot(b.x - a.x, b.y - a.y);
const half = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const wayFrom = (a: P, b: P) => Math.atan2(b.y - a.y, b.x - a.x);
/** A point `d` away to the left of who walks towards `way`. */
const beside = (p: P, way: number, d: number): P => ({ x: p.x - Math.sin(way) * d, y: p.y + Math.cos(way) * d });
const corner = (at: P): Bend => ({ by: at, to: at, turn: 0 });
const straight = (from: P, to: P): Bend => ({ by: half(from, to), to, turn: 0 });

/** Around a circle, from an angle and `turn` further on. */
function arc(centre: P, r: number, from: number, turn: number, steps: number): Bend[] {
	const each = turn / steps, at = (a: number, d: number): P => ({ x: centre.x + Math.cos(a) * d, y: centre.y + Math.sin(a) * d });
	return Array.from({ length: steps }, (_, i) => ({ by: at(from + each * (i + .5), r / Math.cos(each / 2)), to: at(from + each * (i + 1), r), turn: Math.abs(each) }));
}

/** Where two lines meet, each given by a point and its way. */
function meet(p: P, a: number, q: P, b: number): P {
	const ux = Math.cos(a), uy = Math.sin(a), vx = Math.cos(b), vy = Math.sin(b), cross = ux * vy - uy * vx;
	if (Math.abs(cross) < 1e-4) return half(p, q);
	const t = ((q.x - p.x) * vy - (q.y - p.y) * vx) / cross;
	return { x: p.x + ux * t, y: p.y + uy * t };
}

/** The left side of the curve the line has at one of its points, from `start` to `end`. */
function bendsBeside(start: P, at: P, end: P, r: number): Bend[] {
	const into = wayFrom(start, at), turned = wayFrom(at, end) - into, turn = turned - 2 * Math.PI * Math.round(turned / (2 * Math.PI));
	const size = Math.abs(turn), before = far(start, at), after = far(at, end), steps = Math.max(1, Math.ceil(size / TURN)), last = beside(end, into + turn, r);
	if (turn > 0 && size <= WIDE && r * Math.tan(size / 2) <= Math.min(before, after)) return [{ by: beside(at, into + turn / 2, r / Math.cos(size / 2)), to: last, turn: size }];
	// The curve in pieces that turn the same.
	const spot = (t: number): P => { const u = 1 - t; return { x: u * u * start.x + 2 * u * t * at.x + t * t * end.x, y: u * u * start.y + 2 * u * t * at.y + t * t * end.y }; };
	const places = Array.from({ length: steps + 1 }, (_, i) => {
		if (i === 0 || i === steps) return i / steps;
		const a = before * Math.sin(size * i / steps), b = after * Math.sin(size * (1 - i / steps));
		return a / (a + b);
	}), on = places.map(spot);
	if (turn <= 0) {
		const way = (i: number) => into + turn * i / steps, out = (i: number) => beside(on[i], way(i), r);
		return Array.from({ length: steps }, (_, i) => ({ by: meet(out(i), way(i), out(i + 1), way(i + 1)), to: out(i + 1), turn: size / steps }));
	}
	// And here, short enough to be straight.
	const short = places.slice(1).flatMap((t, i) => { const n = Math.ceil(Math.sqrt(far(on[i], on[i + 1]) * size / steps / 8 / OFF)) || 1; return Array.from({ length: n }, (_, k) => spot(places[i] + (t - places[i]) * (k + 1) / n)); });
	const apart = [start, ...short].filter((p, i, all) => i === 0 || far(p, all[i - 1]) > 1e-6);
	return [
		corner(beside(start, into, r)), corner(start),
		...apart.slice(1).flatMap((p, i) => { const way = wayFrom(apart[i], p); return [corner(beside(apart[i], way, r)), corner(beside(p, way, r)), corner(p)]; }),
		corner(last),
	];
}

/** The left side of a line, from its first point to its last, and around its tip. `curves`: where each one starts, bends and ends. */
function side(first: P, curves: readonly (readonly [P, P, P])[], last: P, r: number): Bend[] {
	const starts = curves.length ? curves[0] : null, ends = curves.length ? curves[curves.length - 1] : null, bends: Bend[] = [];
	const begun = starts ? wayFrom(starts[0], starts[1]) : wayFrom(first, last), done = ends && far(ends[2], last) < 1e-6 ? wayFrom(ends[1], last) : wayFrom(ends ? ends[2] : first, last);
	if (starts && far(first, starts[0]) > 1e-6) bends.push(straight(beside(first, begun, r), beside(starts[0], begun, r)));
	for (const [start, at, end] of curves) bends.push(...bendsBeside(start, at, end, r));
	const from = ends ? bends[bends.length - 1].to : beside(first, begun, r);
	const to = beside(last, done, r);
	return [...bends, ...(far(from, to) > 1e-6 ? [straight(from, to)] : []), ...arc(last, r, done + Math.PI / 2, -Math.PI, TIP)];
}

/**
 * The points that draw those pieces. One ends half way to the point of the next: where two very different ones meet, that is not
 * where it had to end, and what is off by it is halved with the longer one, as many times as it takes.
 */
function pointsOf(from: P, bends: Bend[]): P[] {
	const out: P[] = [from], left = bends.slice().reverse();
	let start = from, was: Bend | null = null;
	const isOff = (a: number, b: number, turn: number) => Math.abs(a - b) / 2 * turn / 4 > OFF;
	/** One of them as two, that meet exactly half way between their points. */
	const cut = (at: P, { by, to, turn }: Bend): [Bend, Bend] => { const a = half(at, by), b = half(by, to); return [{ by: a, to: half(a, b), turn: turn / 2 }, { by: b, to, turn: turn / 2 }]; };
	while (left.length) {
		const bend = left.pop()!, next = left[left.length - 1], a = far(bend.by, bend.to), b = next ? far(bend.to, next.by) : 0;
		if (isOff(a, b, Math.max(bend.turn, next?.turn ?? 0))) {
			if (a > b) { const [one, two] = cut(start, bend); left.push(two, one); continue; }
			const [one, two] = cut(bend.to, left.pop()!);
			left.push(two, one, bend);
			continue;
		}
		out.push(bend.by);
		// A corner: twice the same point.
		if (!a && !bend.turn && was !== bend) out.push(bend.by);
		start = bend.to;
		was = bend;
	}
	out.push(from);
	return out;
}

/** The outline, to be drawn like that of any other shape. With a single point, or with all of them in one place, a disc. */
export function roundOutline(points: readonly P[], thickness: number): P[] {
	const r = thickness / 2, line = points.filter((p, i) => i === 0 || far(p, points[i - 1]) > 1e-6), first = line[0];
	if (line.length < 2) return pointsOf({ x: first.x + r, y: first.y }, arc(first, r, 0, 2 * Math.PI, 2 * TIP));
	const last = line[line.length - 1], curves = line.slice(1, -1).map((at, i): [P, P, P] => [i ? half(line[i], at) : first, at, half(at, line[i + 2])]);
	return pointsOf(beside(first, wayFrom(first, line[1]), r), [...side(first, curves, last, r), ...side(last, curves.map(([start, at, end]): [P, P, P] => [end, at, start]).reverse(), first, r)]);
}
