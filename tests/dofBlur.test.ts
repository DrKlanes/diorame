// DoF blur clamped to the picture's edges (v3.30.4, canvas/dofBlur.ts): the margin it pads with. Pixels: measured in the
// browser (REFERENCE.md Appendix C, 3.30.4), not here.
import { describe, it, expect } from 'vitest';
import { clampMargin } from '../src/components/strata/canvas/dofBlur';

describe('clampMargin', () => {
	it('native blur: 2σ, rounded up', () => {
		expect(clampMargin(10)).toBe(20);
		expect(clampMargin(12.3)).toBe(25);
	});
	it('mip chain: a multiple of its coarsest cell, never less than 2σ', () => {
		for (const r of [0.6, 3, 10, 24, 30, 60]) {
			const m = clampMargin(r, true);
			const cell = 2 ** (Math.floor(Math.log2(Math.max(1, r / 0.68))) + 2);
			expect(m % cell).toBe(0);
			expect(m).toBeGreaterThanOrEqual(Math.ceil(2 * r));
		}
	});
});
