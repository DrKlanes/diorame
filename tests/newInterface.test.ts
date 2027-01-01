// The new DRAW interface: the geometry that a hand notices. What it looks like and what it does, in e2e/newInterface.spec.ts.
import { describe, expect, it } from 'vitest';
import { goingFor } from '../src/components/strata/newui/approach';
import { BOX, CORE, FOLDED, makeFan, OPEN, PLACES, swatchPath, wobble } from '../src/components/strata/newui/fan';
import { follow } from '../src/components/strata/newui/reach';
import { arc, PITCH, SPLIT } from '../src/components/strata/newui/ring';
import { CHOSEN, inkAt, nearTools, outBy, sides, TOOLS, toolX } from '../src/components/strata/newui/toolbox';

const RIM = 56, screen = { width: 1180, height: 820 };
const point = (deg: number, r: number) => ({ x: Math.cos(deg * Math.PI / 180) * r, y: Math.sin(deg * Math.PI / 180) * r });

describe('the cut of the swatches', () => {
	it('is off a circle by 3 % at most, different in the twenty-four places, and leaves all of them the same area', () => {
		const N = 3600;
		for (let i = 1; i <= 24; i++) {
			let area = 0, most = 0;
			for (let k = 0; k < N; k++) { const r = wobble(k / N * 2 * Math.PI, i); area += r * r / 2 * (2 * Math.PI / N); most = Math.max(most, Math.abs(r - 1)); }
			expect(area).toBeCloseTo(Math.PI, 3);
			expect(most).toBeGreaterThan(.015);
			expect(most).toBeLessThan(.05);
		}
		expect(new Set(Array.from({ length: 24 }, (_, i) => swatchPath(i))).size).toBe(24);
	});
});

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
	it('keep the same gap with any number of them', () => {
		for (let n = 2; n <= 9; n++) {
			const { r, half } = arc(n);
			expect(2 * r * Math.sin(half / (n - 1))).toBeCloseTo(PITCH, 6);
			expect(half).toBeLessThanOrEqual(1.551);
		}
	});

	it('go in two groups with a gap between them and none inside; without a second group, as always', () => {
		for (let n = 3; n <= 9; n++) for (let first = 1; first < n; first++) {
			const { r, half, at } = arc(n, first), far = at.slice(1).map((a, i) => 2 * r * Math.sin((a - at[i]) / 2));
			far.forEach((d, i) => (i === first - 1 ? expect(d).toBeGreaterThan(PITCH + SPLIT - 1) : expect(d).toBeCloseTo(PITCH, 6)));
			expect(at[0]).toBeCloseTo(-half, 9);
			expect(at[n - 1]).toBeCloseTo(half, 9);
			expect(half).toBeLessThanOrEqual(1.551);
		}
		expect(arc(5, 5)).toEqual(arc(5));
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
	it('have the same air towards the core as towards the edge, and the ring of any of them touches nothing', () => {
		for (const [open, edge, ring] of [[0, FOLDED, 3], [1, OPEN, 4.15]]) {
			const dots = fan(open), far = dots.map(d => Math.hypot(BOX - d.x, BOX - d.y)), { r } = dots[0];
			const inner = Math.min(...far) - r - CORE[open], outer = edge - Math.max(...far) - r;
			expect(Math.abs(inner - outer)).toBeLessThan(.05);
			expect(inner).toBeGreaterThan(ring + 4);
			for (const d of dots) expect(Math.min(BOX - d.x, BOX - d.y) - r).toBeGreaterThan(ring + 3);
		}
	});
	it('are all there, once, in both palettes', () => {
		for (const places of Object.values(PLACES)) expect([...places].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i));
	});
});

describe('the tool in hand, at rest', () => {
	const rest = { open: false, away: false, locked: false, pointed: -1 }, tall = (chosen: number) => TOOLS.map((_, i) => inkAt(i, outBy(i, i === chosen, rest)));

	it('stands as tall whichever it is, clear of the tallest of the others, which do not move', () => {
		const put = TOOLS.map((_, i) => inkAt(i, outBy(i, false, rest)));
		TOOLS.forEach((_, chosen) => {
			const now = tall(chosen);
			expect(now[chosen]).toBeCloseTo(CHOSEN, 6);
			expect(now[chosen] - Math.max(...put)).toBeCloseTo(24, 6);
			expect(now.filter((_, i) => i !== chosen)).toEqual(put.filter((_, i) => i !== chosen));
		});
	});
	it('wakes the row when it is reached, and not from the dots over it; and it still rises when the row opens', () => {
		TOOLS.forEach((_, i) => {
			const out = inkAt(i, outBy(i, true, rest));
			expect(nearTools(toolX(i), out, i, false)).toBe(true);
			// The dots stand 9 px over it (ring.ts).
			expect(nearTools(toolX(i), out + 9, i, false)).toBe(false);
			expect(inkAt(i, outBy(i, true, { ...rest, open: true }))).toBeGreaterThan(out + 10);
		});
	});
	it('put away, none of them sinks: but for the Blob, they stand within 8 px', () => {
		const put = TOOLS.filter(d => d.tool !== 'blob').map(d => inkAt(TOOLS.indexOf(d), outBy(TOOLS.indexOf(d), false, rest)));
		expect(Math.max(...put) - Math.min(...put)).toBeLessThan(8);
		expect(Math.min(...put)).toBeGreaterThan(64);
	});
});

describe('the places of the row', () => {
	// From side to side of the ink of each drawing at rest, from its middle (assets/new-tools.webp).
	const INK = [[-29.5, 29], [-15.5, 15], [-29.5, 31], [-26, 26], [-22.5, 22.5]];
	it('the gap that is seen is alike between all of them, and the row stands in the middle', () => {
		const gaps = INK.slice(1).map(([left], i) => toolX(i + 1) + left - (toolX(i) + INK[i][1]));
		gaps.forEach(gap => { expect(gap).toBeGreaterThan(16); expect(gap).toBeLessThan(22.5); });
		expect(Math.abs(toolX(0) + INK[0][0] + toolX(4) + INK[4][1])).toBeLessThan(2);
	});
	it('what is touched goes on from one to the next, with its tool inside, and wakes the row from end to end', () => {
		TOOLS.forEach((_, i) => {
			const { left, right } = sides(i);
			expect(left).toBeLessThanOrEqual(toolX(i) + INK[i][0]);
			expect(right).toBeGreaterThanOrEqual(toolX(i) + INK[i][1]);
			if (i) expect(left).toBe(sides(i - 1).right);
			for (const x of [left + .5, right - .5]) expect(nearTools(x, 20, 0, false)).toBe(true);
		});
		expect(nearTools(sides(0).left - 1, 20, 0, false)).toBe(false);
		expect(nearTools(sides(4).right + 1, 20, 0, false)).toBe(false);
	});
});

describe('coming back after a stroke', () => {
	// The tools at rest, in the middle of the bottom edge.
	const tools = (x: number, y: number) => Math.abs(x - 590) < 175 && y > 712;
	const at = (x: number, y: number, ms: number) => ({ x, y, at: ms });

	it('is at once for a hand that comes down to the tools from the drawing', () => {
		const ends = [at(300, 200, 0), at(500, 300, 400)];
		expect(goingFor(tools, at(560, 690, 500), at(550, 640, 484), ends)).toBe(true);
		expect(goingFor(tools, at(560, 740, 500), null, ends)).toBe(true);
		expect(goingFor(tools, at(560, 640, 500), at(550, 590, 484), ends)).toBe(false);
	});
	it('is not for a hand that hatches along the bottom edge, whichever end of the stroke is there', () => {
		for (const ends of [[at(560, 690, 0), at(600, 500, 200)], [at(560, 500, 0), at(600, 690, 200)], [at(380, 780, 0), at(300, 700, 200)]]) {
			expect(goingFor(tools, at(560, 730, 300), at(560, 690, 284), ends)).toBe(false);
		}
	});
});
