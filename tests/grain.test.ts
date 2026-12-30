import { describe, expect, it } from 'vitest';
import { COLUMN, columnGrainAt, grainAt, grainReach } from '../src/components/strata/newui/grain';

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
	it('is thickest at its foot, and gone 64 px up, whatever its height', () => {
		expect(columnGrainAt(0)).toBeCloseTo(.42);
		expect(columnGrainAt(32)).toBeCloseTo(.42 * .5 ** 1.7);
		expect(columnGrainAt(COLUMN.reach)).toBe(0);
		expect(columnGrainAt(100)).toBe(0);
	});
});
