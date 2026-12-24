// Outlines of an SVG as curves: the `d` of a path (arcs and quadratics turned into cubics) and the basic shapes.
import { numbersIn, type Matrix } from './matrix';

/** One subpath: `xy` starts at its first point; each `kinds` entry takes 1 more point (0, a line) or 3 (1, a cubic). */
export type Curve = { xy: number[]; kinds: number[]; closed: boolean };

const start = (x: number, y: number): Curve => ({ xy: [x, y], kinds: [], closed: false });
const line = (c: Curve, x: number, y: number) => { c.xy.push(x, y); c.kinds.push(0); };
const cubic = (c: Curve, x1: number, y1: number, x2: number, y2: number, x: number, y: number) => { c.xy.push(x1, y1, x2, y2, x, y); c.kinds.push(1); };

/** Elliptical arc to cubics of up to 90° each (SVG 1.1, F.6: endpoint to centre parameters). */
function arc(c: Curve, x0: number, y0: number, rx: number, ry: number, turn: number, large: boolean, sweep: boolean, x: number, y: number) {
	if (x0 === x && y0 === y) return;
	rx = Math.abs(rx); ry = Math.abs(ry);
	if (!rx || !ry) { line(c, x, y); return; }
	const phi = turn * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
	const dx = (x0 - x) / 2, dy = (y0 - y) / 2;
	const px = cos * dx + sin * dy, py = -sin * dx + cos * dy;
	const over = px * px / (rx * rx) + py * py / (ry * ry);
	if (over > 1) { rx *= Math.sqrt(over); ry *= Math.sqrt(over); }
	const den = rx * rx * py * py + ry * ry * px * px;
	const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
	const cxp = k * rx * py / ry, cyp = -k * ry * px / rx;
	const cx = cos * cxp - sin * cyp + (x0 + x) / 2, cy = sin * cxp + cos * cyp + (y0 + y) / 2;
	const a0 = Math.atan2((py - cyp) / ry, (px - cxp) / rx);
	let sweepBy = Math.atan2((-py - cyp) / ry, (-px - cxp) / rx) - a0;
	if (sweep && sweepBy < 0) sweepBy += Math.PI * 2;
	if (!sweep && sweepBy > 0) sweepBy -= Math.PI * 2;
	const n = Math.max(1, Math.ceil(Math.abs(sweepBy) / (Math.PI / 2) - 1e-9));
	const step = sweepBy / n, h = 4 / 3 * Math.tan(step / 4);
	const at = (u: number, v: number): [number, number] => [cx + rx * cos * u - ry * sin * v, cy + rx * sin * u + ry * cos * v];
	for (let i = 0; i < n; i++) {
		const a = a0 + i * step, b = a + step;
		const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
		const [x1, y1] = at(ca - h * sa, sa + h * ca), [x2, y2] = at(cb + h * sb, sb - h * cb);
		const [ex, ey] = i === n - 1 ? [x, y] : at(cb, sb);
		cubic(c, x1, y1, x2, y2, ex, ey);
	}
}

const TAKES: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** The numbers of a command; an arc's two flags may come glued («a1 1 0 01.5 2»). */
function argsOf(kind: string, text: string): number[] {
	if (kind !== 'a') return numbersIn(text);
	const out: number[] = [];
	const token = /\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/iy, flag = /\s*,?\s*([01])/y;
	for (let at = 0; ;) {
		const re = out.length % 7 === 3 || out.length % 7 === 4 ? flag : token;
		re.lastIndex = at;
		const m = re.exec(text);
		if (!m) return out;
		out.push(Number(m[1]));
		at = re.lastIndex;
	}
}

/** Reads a `d`. As browsers do, what comes before a mistake is kept and the rest is dropped. */
export function readPath(d: string): Curve[] {
	const out: Curve[] = [];
	let c: Curve | null = null;
	let x = 0, y = 0, sx = 0, sy = 0;
	// The control point that S and T mirror.
	let bx = 0, by = 0, before = '';
	for (const [, letter, text] of d.matchAll(/([a-z])([^a-df-z]*)/gi)) {
		const kind = letter.toLowerCase(), rel = letter === kind;
		const takes = TAKES[kind];
		if (takes === undefined || (!c && kind !== 'm')) return out;
		const v = argsOf(kind, text);
		if (kind === 'z') {
			c!.closed = true;
			x = sx; y = sy; before = 'z';
			continue;
		}
		if (v.length < takes) return out;
		for (let i = 0; i + takes <= v.length; i += takes) {
			const ox = rel ? x : 0, oy = rel ? y : 0;
			if (kind === 'm' && i === 0) {
				x = ox + v[0]; y = oy + v[1]; sx = x; sy = y;
				c = start(x, y);
				out.push(c);
				before = 'm';
				continue;
			}
			// After a Z the next command starts a new subpath at the same place.
			if (c!.closed) { c = start(x, y); out.push(c); }
			const p = c!;
			if (kind === 'm' || kind === 'l') { x = ox + v[i]; y = oy + v[i + 1]; line(p, x, y); }
			else if (kind === 'h') { x = ox + v[i]; line(p, x, y); }
			else if (kind === 'v') { y = oy + v[i]; line(p, x, y); }
			else if (kind === 'c' || kind === 's') {
				const smooth = kind === 's', j = smooth ? i - 2 : i;
				const mirror = before === 'c' || before === 's';
				const x1 = smooth ? (mirror ? 2 * x - bx : x) : ox + v[i], y1 = smooth ? (mirror ? 2 * y - by : y) : oy + v[i + 1];
				bx = ox + v[j + 2]; by = oy + v[j + 3];
				x = ox + v[j + 4]; y = oy + v[j + 5];
				cubic(p, x1, y1, bx, by, x, y);
			} else if (kind === 'q' || kind === 't') {
				const mirror = before === 'q' || before === 't';
				if (kind === 'q') { bx = ox + v[i]; by = oy + v[i + 1]; } else { bx = mirror ? 2 * x - bx : x; by = mirror ? 2 * y - by : y; }
				const j = kind === 'q' ? i + 2 : i;
				const ex = ox + v[j], ey = oy + v[j + 1];
				cubic(p, x + (bx - x) * 2 / 3, y + (by - y) * 2 / 3, ex + (bx - ex) * 2 / 3, ey + (by - ey) * 2 / 3, ex, ey);
				x = ex; y = ey;
			} else {
				const ex = ox + v[i + 5], ey = oy + v[i + 6];
				arc(p, x, y, v[i], v[i + 1], v[i + 2], v[i + 3] === 1, v[i + 4] === 1, ex, ey);
				x = ex; y = ey;
			}
			before = kind;
		}
	}
	return out;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): Curve[] {
	if (!(rx > 0 && ry > 0)) return [];
	const c = start(cx + rx, cy);
	for (const [x, y] of [[cx, cy + ry], [cx - rx, cy], [cx, cy - ry], [cx + rx, cy]]) {
		arc(c, c.xy[c.xy.length - 2], c.xy[c.xy.length - 1], rx, ry, 0, false, true, x, y);
	}
	c.closed = true;
	return [c];
}

export function rect(x: number, y: number, w: number, h: number, rx: number, ry: number): Curve[] {
	if (!(w > 0 && h > 0)) return [];
	rx = Math.min(Math.max(0, rx), w / 2); ry = Math.min(Math.max(0, ry), h / 2);
	const round = rx > 0 && ry > 0;
	if (!round) rx = ry = 0;
	const c = start(x + rx, y);
	const corner = (ex: number, ey: number) => { if (round) arc(c, c.xy[c.xy.length - 2], c.xy[c.xy.length - 1], rx, ry, 0, false, true, ex, ey); };
	line(c, x + w - rx, y); corner(x + w, y + ry);
	line(c, x + w, y + h - ry); corner(x + w - rx, y + h);
	line(c, x + rx, y + h); corner(x, y + h - ry);
	line(c, x, y + ry); corner(x + rx, y);
	c.closed = true;
	return [c];
}

export function polyline(points: string | undefined, closed: boolean): Curve[] {
	const v = numbersIn(points ?? '');
	if (v.length < 4) return [];
	const c = start(v[0], v[1]);
	for (let i = 2; i + 1 < v.length; i += 2) line(c, v[i], v[i + 1]);
	c.closed = closed;
	return [c];
}

export const segment = (x1: number, y1: number, x2: number, y2: number): Curve[] => {
	const c = start(x1, y1);
	line(c, x2, y2);
	return [c];
};

export function transformCurve(c: Curve, m: Matrix): Curve {
	const xy = new Array<number>(c.xy.length);
	for (let i = 0; i < xy.length; i += 2) {
		xy[i] = m[0] * c.xy[i] + m[2] * c.xy[i + 1] + m[4];
		xy[i + 1] = m[1] * c.xy[i] + m[3] * c.xy[i + 1] + m[5];
	}
	return { xy, kinds: c.kinds, closed: c.closed };
}

/** The curve as a polyline [x0, y0, x1, y1…] that never strays more than `tol`; repeated points left out. */
export function flatten(c: Curve, tol: number): number[] {
	const { xy, kinds } = c;
	const out = [xy[0], xy[1]];
	const add = (x: number, y: number) => {
		const n = out.length;
		if (Math.abs(x - out[n - 2]) > 1e-9 || Math.abs(y - out[n - 1]) > 1e-9) out.push(x, y);
	};
	let i = 2, x0 = xy[0], y0 = xy[1];
	for (const kind of kinds) {
		if (kind === 0) { add(xy[i], xy[i + 1]); i += 2; }
		else {
			const x1 = xy[i], y1 = xy[i + 1], x2 = xy[i + 2], y2 = xy[i + 3], x3 = xy[i + 4], y3 = xy[i + 5];
			// Wang's bound for a cubic cut at even steps.
			const bend = Math.max(Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2), Math.hypot(x1 - 2 * x2 + x3, y1 - 2 * y2 + y3));
			const n = Math.min(400, Math.max(1, Math.ceil(Math.sqrt(0.75 * bend / tol))));
			for (let k = 1; k < n; k++) {
				const t = k / n, u = 1 - t;
				const a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t;
				add(a * x0 + b * x1 + d * x2 + e * x3, a * y0 + b * y1 + d * y2 + e * y3);
			}
			add(x3, y3);
			i += 6;
		}
		x0 = xy[i - 2]; y0 = xy[i - 1];
	}
	// A closed outline does not repeat its first point at the end.
	const n = out.length;
	if (c.closed && n > 4 && Math.abs(out[n - 2] - out[0]) < 1e-9 && Math.abs(out[n - 1] - out[1]) < 1e-9) out.length = n - 2;
	return out;
}
