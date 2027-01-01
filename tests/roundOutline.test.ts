// The outline of Uniforme for the Eraser: filled, it has to be what the canvas strokes with round tips and joins. That is, every
// place nearer to the line than half its thickness, and no other; without a hole where the line folds.
import { describe, expect, it } from 'vitest';
import { roundOutline } from '../src/utils/roundOutline';

type P = { x: number; y: number };

/** The curve drawn through the points (drawSmoothLine), in short straight steps. */
function curve(points: P[], steps = 12): P[] {
	const out = [points[0]];
	let from = points[0];
	for (let i = 1; i < points.length - 1; i++) {
		const c = points[i], to = { x: (c.x + points[i + 1].x) / 2, y: (c.y + points[i + 1].y) / 2 };
		for (let k = 1; k <= steps; k++) { const t = k / steps, u = 1 - t; out.push({ x: u * u * from.x + 2 * u * t * c.x + t * t * to.x, y: u * u * from.y + 2 * u * t * c.y + t * t * to.y }); }
		from = to;
	}
	out.push(points[points.length - 1]);
	return out;
}
const toLine = (p: P, line: P[]) => {
	let least = Math.hypot(p.x - line[0].x, p.y - line[0].y);
	for (let i = 1; i < line.length; i++) {
		const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, d = dx * dx + dy * dy, t = d ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / d)) : 0;
		least = Math.min(least, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy));
	}
	return least;
};
/** Times the outline goes around a point: filled where it is not 0. */
const turnsAround = (p: P, ring: P[]) => {
	let n = 0;
	for (let i = 0; i < ring.length; i++) {
		const a = ring[i], b = ring[(i + 1) % ring.length], side = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
		if (a.y <= p.y) { if (b.y > p.y && side > 0) n++; } else if (b.y <= p.y && side < 0) n--;
	}
	return n;
};
/** How far off the edge the outline is wrong, at most, looking at a grid of points: 0 when what it fills is right everywhere. */
function wrongBy(points: P[], thickness: number, each = Math.max(thickness / 13, 1.1)): number {
	const fine = points.length < 15 ? 40 : 8, line = curve(points, fine), ring = curve(roundOutline(points, thickness), fine), r = thickness / 2, xs = points.map(p => p.x), ys = points.map(p => p.y);
	let most = 0;
	for (let x = Math.min(...xs) - r - 2; x < Math.max(...xs) + r + 2; x += each) for (let y = Math.min(...ys) - r - 2; y < Math.max(...ys) + r + 2; y += each) {
		const p = { x: x + .013, y: y + .017 }, off = toLine(p, line) - r;
		if ((off < 0) !== (turnsAround(p, ring) !== 0)) most = Math.max(most, Math.abs(off));
	}
	return most;
}

const wave = Array.from({ length: 60 }, (_, i) => ({ x: i * 5, y: 40 * Math.sin(i / 7) }));
const zigzag = Array.from({ length: 7 }, (_, i) => ({ x: i * 14, y: i % 2 ? 90 : 0 }));
/** The same, with the points as near as the Pincel leaves them. */
const dense = (points: P[], step: number) => points.slice(1).flatMap((b, i) => { const a = points[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step); return Array.from({ length: n }, (_, k) => ({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })); }).concat(points[points.length - 1]);
const spiral = Array.from({ length: 90 }, (_, i) => ({ x: (4 + i / 6) * Math.cos(i / 4), y: (4 + i / 6) * Math.sin(i / 4) }));
const LINES: Record<string, P[]> = {
	wave, zigzag, spiral,
	'dense zigzag': dense(zigzag, 5), 'there and back': [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 0, y: 0 }], 'there and back, dense': dense([{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 10, y: 0 }], 5),
	'two points': [{ x: 0, y: 0 }, { x: 80, y: 30 }], hook: dense([{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 6 }, { x: 50, y: 6 }], 4), 'a corner': [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 90 }],
	loop: Array.from({ length: 80 }, (_, i) => ({ x: i * 1.5 + 30 * Math.sin(i / 8), y: 30 * Math.cos(i / 8) })),
};

describe('the outline of a line with round tips', () => {
	it.each(Object.keys(LINES))('%s: what it fills is what the line covers', name => {
		for (const thickness of [3, 12, 25, 70]) expect(wrongBy(LINES[name], thickness), `${name} ${thickness}`).toBeLessThan(Math.max(0.25, 0.014 * thickness));
	});

	it('a hand that shakes, turns and comes back, a hundred times', () => {
		let seed = 7;
		const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
		let worst = 0;
		for (let n = 0; n < 100; n++) {
			let x = 0, y = 0, way = chance() * 6;
			const points = Array.from({ length: 4 + Math.floor(chance() * 24) }, () => { way += (chance() - .5) * (chance() < .2 ? 6 : 1); const d = 3 + chance() * 12; x += Math.cos(way) * d; y += Math.sin(way) * d; return { x, y }; });
			const thickness = 4 + chance() * 60;
			worst = Math.max(worst, wrongBy(points, thickness, thickness / 9) / thickness);
		}
		expect(worst).toBeLessThan(0.02);
	// Nothing but sums: 2.5 s in the CI, and over the 5 s of any test on a day its machine is slow.
	}, 30_000);

	it('a tap is a disc, and one point more in the line is not a hundred more in the outline', () => {
		for (const tap of [[{ x: 5, y: 5 }], [{ x: 5, y: 5 }, { x: 5.1, y: 5.1 }]]) expect(wrongBy(tap, 40)).toBeLessThan(0.3);
		expect(roundOutline(wave, 25).length).toBeLessThan(2 * wave.length + 30);
	});
});
