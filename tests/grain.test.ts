import { describe, expect, it } from 'vitest';
import { dots, grainAtHeight, MOST, PILE, PILING, RISING, seenAt, WIDE } from '../src/components/strata/newui/cinema/columnGrain';
import { grainAt, grainReach } from '../src/components/strata/newui/grain';

// The grain of the boxes rises from the bottom right corner, whatever their size (docs/pictogramas.md).
describe('the grain of a box', () => {
	it.each([[250, 340], [130, 40], [42, 156], [1040, 700]])('is thickest in the corner of %i × %i, and gone before the others', (w, h) => {
		const reach = grainReach(w, h);
		expect(grainAt(0, 0, reach)).toBeCloseTo(.3);
		expect(grainAt(reach / 4, 0, reach)).toBeLessThan(.3);
		expect(grainAt(reach / 4, 0, reach)).toBeGreaterThan(grainAt(reach / 2, 0, reach));
		expect(grainAt(w, h, reach)).toBe(0);
	});

	it('goes along a diagonal, 32° from the bottom', () => {
		const reach = grainReach(400, 300), along = 50, turn = Math.tan(32 * Math.PI / 180);
		expect(grainAt(along, 0, reach)).toBeCloseTo(grainAt(0, along * turn, reach));
	});
});

describe('the grain of a column of the effects', () => {
	const ALL = Array.from({ length: RISING + PILING }, (_, k) => k);
	/** How many dots there are, counting by how much each is seen. */
	const many = (room: number, pile = 0) => dots().reduce((n, d) => n + seenAt(d.k, room, pile), 0);

	it('has nothing at nothing, and more and more dots with the strength', () => {
		expect(many(0)).toBe(0);
		const at = [.1, .3, .5, .75, 1].map(v => many(v * MOST));
		expect(at[0]).toBeGreaterThan(5);
		at.slice(1).forEach((n, i) => expect(n).toBeGreaterThan(at[i] * 1.2));
	});

	it('is thickest at the foot, and never goes past the clean ink', () => {
		for (const room of [13, 40, 66, MOST]) {
			expect(grainAtHeight(0, room)).toBeGreaterThan(grainAtHeight(room / 2, room));
			expect(grainAtHeight(room, room)).toBe(0);
			for (const d of dots()) if (d.k < RISING && seenAt(d.k, room, 0) === 1) expect(d.up).toBeLessThanOrEqual(room);
		}
	});

	it('only adds: no dot that is there goes away as it grows, up or down', () => {
		for (const k of ALL) for (let v = 0; v < 1; v += .02) {
			expect(seenAt(k, (v + .02) * MOST, 0)).toBeGreaterThanOrEqual(seenAt(k, v * MOST, 0));
			expect(seenAt(k, 0, v + .02)).toBeGreaterThanOrEqual(seenAt(k, 0, v));
		}
	});

	it('under its nothing, piles up at the foot', () => {
		expect(many(0, .5)).toBeGreaterThan(5);
		expect(many(0, 1)).toBeGreaterThan(many(0, .5));
		for (const d of dots()) { expect(d.x).toBeLessThanOrEqual(WIDE); if (d.k >= RISING) expect(d.up).toBeLessThanOrEqual(PILE); }
	});
});
