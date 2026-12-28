// The new DRAW interface: the geometry that a hand notices. What it looks like and what it does, in e2e/newInterface.spec.ts.
import { describe, expect, it } from 'vitest';
import { makeFan, PLACES } from '../src/components/strata/newui/fan';
import { follow } from '../src/components/strata/newui/reach';
import { arc, pitch } from '../src/components/strata/newui/ring';

const RIM = 56, screen = { width: 1180, height: 820 };
const point = (deg: number, r: number) => ({ x: Math.cos(deg * Math.PI / 180) * r, y: Math.sin(deg * Math.PI / 180) * r });

describe('the hand of the gradient', () => {
	// 46 px from the edges is the middle of the loaded colour; 32, its far side after what it takes to become a drag.
	for (const fromEdge of [46, 32, 18]) it(`reaches every direction at full intensity from ${fromEdge} px of the corner, on the screen`, () => {
		for (let deg = 0; deg < 360; deg += 15) {
			let hand = point(deg + 180, RIM), pen = { x: screen.width - fromEdge, y: screen.height - fromEdge }, left = 400;
			// What it is read as: in steps of 15° and of 5 %.
			const there = () => { const off = ((Math.atan2(hand.y, hand.x) * 180 / Math.PI - deg) % 360 + 540) % 360 - 180; return Math.abs(off) < 7 && Math.hypot(hand.x, hand.y) > RIM - 1; };
			const want = point(deg, RIM + 1);
			while (!there() && left--) {
				const dx = want.x - hand.x, dy = want.y - hand.y, d = Math.hypot(dx, dy) || 1;
				const next = { x: Math.min(screen.width - 10, pen.x + dx / d / 2), y: Math.min(screen.height - 10, pen.y + dy / d / 2) };
				hand = follow(hand, pen, next, screen, RIM);
				pen = next;
			}
			expect(there(), `${deg}°`).toBe(true);
		}
	});

	it('does not move until the Pencil does', () => {
		const hand = point(200, 30), pen = { x: 1134, y: 774 };
		expect(follow(hand, pen, pen, screen, RIM)).toEqual(hand);
	});
});

describe('the options around a tool', () => {
	it('keep the same gap with any number of them, folded and open', () => {
		for (const [open, size] of [[true, 19], [false, 16.5]] as const) for (let n = 2; n <= 9; n++) {
			const { r, half } = arc(n, open);
			expect(2 * r * Math.sin(half / (n - 1))).toBeCloseTo(pitch(size), 6);
			expect(half).toBeLessThanOrEqual(1.551);
		}
	});
});

describe('the twenty-four colours', () => {
	const fan = (open: number) => {
		const it = makeFan(() => {});
		for (const d of it.dots) d.open.x = open;
		it.layOut();
		return it.dots;
	};
	it('measure the same in the three rows, with the same gap along each', () => {
		for (const [open, least] of [[0, 6.25], [1, 10.97]]) {
			const dots = fan(open), gaps = dots.slice(1).flatMap((d, i) => (d.row === dots[i].row ? [Math.hypot(d.x - dots[i].x, d.y - dots[i].y) - d.r - dots[i].r] : []));
			expect(new Set(dots.map(d => d.r)).size).toBe(1);
			expect(dots[0].r).toBeGreaterThanOrEqual(least);
			expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(.01);
			for (const a of dots) for (const b of dots) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r).toBeGreaterThan(3);
		}
	});
	it('are all there, once, in both palettes', () => {
		for (const places of Object.values(PLACES)) expect([...places].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i));
	});
});
