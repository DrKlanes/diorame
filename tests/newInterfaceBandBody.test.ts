// The outline of the row of the effects of the new CINEMA (newui/cinema/bandBody.ts): not one corner in it, at any height of the columns.
import { describe, expect, it } from 'vitest';
import { bandBody } from '../src/components/strata/newui/cinema/bandBody';

const TALL = 56, RADIUS = 23, JOIN = 9;
const body = (pitch: number, tops: number[]) =>
	bandBody({ wide: pitch * tops.length + 36, tall: TALL, corner: 16 }, tops.map((top, i) => ({ x: 18 + pitch * (i + .5), top })), RADIUS, JOIN);

type Piece = { starts: number; ends: number; long: number; radius: number; head: number };
/** Each stretch of the path with the direction it starts and ends in, and for a circle how high its middle is. */
function pieces(d: string): Piece[] {
	const out: Piece[] = [];
	let x = 0, y = 0;
	for (const [, kind, rest] of d.matchAll(/([MLAZ])([^MLAZ]*)/g)) {
		const v = rest.trim().split(/\s+/).map(Number), [toX, toY] = v.slice(-2);
		const dx = toX - x, dy = toY - y, long = Math.hypot(dx, dy);
		if (kind === 'L' && long > .1) { const a = Math.atan2(dy, dx); out.push({ starts: a, ends: a, long, radius: 0, head: 0 }); }
		if (kind === 'A' && long > .1) {
			const r = v[0], turn = (v[4] ? 1 : -1) * Math.asin(Math.min(1, long / 2 / r)), a = Math.atan2(dy, dx), deep = Math.sqrt(Math.max(0, r * r - long * long / 4)) * (v[4] ? 1 : -1);
			out.push({ starts: a - turn, ends: a + turn, long, radius: r, head: -((y + toY) / 2 + dx / long * deep) });
		}
		if (kind !== 'Z') { x = toX; y = toY; }
	}
	return out;
}
const bend = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));

describe('the outline of the row of the effects', () => {
	it('goes from each stretch into the next with no corner, however the columns are', () => {
		let seed = 7;
		const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647;
		for (let k = 0; k < 600; k++) {
			const pitch = 36 + roll() * 10, tops = Array.from({ length: 13 }, () => (roll() < .4 ? 0 : 50 + roll() * roll() * 110)), d = body(pitch, tops);
			expect(d).not.toMatch(/NaN|Infinity/);
			const all = pieces(d).filter(p => p.long > .5);
			// Two decimals of a px, over a stretch as short as half of one.
			for (let i = 1; i < all.length; i++) expect(bend(all[i - 1].ends, all[i].starts), `${tops} at ${pitch}: ${d}`).toBeLessThan(.06);
		}
	});

	it('has a head that is a whole circle around its column, also when it is low', () => {
		for (const top of [60, 66, 75, 90, 130]) {
			const heads = pieces(body(46, [0, 0, top, 0, 0])).filter(p => p.radius === RADIUS);
			expect(heads.length).toBeGreaterThan(0);
			for (const h of heads) expect(h.head).toBeCloseTo(top - RADIUS, 0);
		}
	});

	it('is only the band when nothing is on', () => {
		expect(pieces(body(46, [0, 0, 0])).map(p => p.radius)).toEqual([16, 0, 16, 0, 16, 0, 16]);
	});
});
