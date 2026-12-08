// Export counter (v3.28.8): the Ko-fi line rides on the success toast of the 5th and the 25th export, and never again.
import { describe, it, expect } from 'vitest';
import { countExport, EXPORT_COUNT_KEY, KOFI_MILESTONES } from '../src/utils/exportMilestone';

function memoryStorage(initial?: string) {
	const m = new Map<string, string>();
	if (initial !== undefined) m.set(EXPORT_COUNT_KEY, initial);
	return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m };
}

describe('export milestones', () => {
	it('only the 5th and the 25th export are milestones, across 200 exports', () => {
		const s = memoryStorage();
		const hits: number[] = [];
		for (let i = 1; i <= 200; i++) {
			const m = countExport(s);
			if (m) { expect(m).toBe(i); hits.push(i); }
		}
		expect(hits).toEqual([5, 25]);
		expect(KOFI_MILESTONES).toEqual([5, 25]);
		expect(s.m.get(EXPORT_COUNT_KEY)).toBe('200');
	});

	it('continues from the stored count', () => {
		expect(countExport(memoryStorage('4'))).toBe(5);
		expect(countExport(memoryStorage('24'))).toBe(25);
		expect(countExport(memoryStorage('5'))).toBeNull();
	});

	it('a damaged value starts again from zero', () => {
		const s = memoryStorage('abc');
		expect(countExport(s)).toBeNull();
		expect(s.m.get(EXPORT_COUNT_KEY)).toBe('1');
	});

	it('blocked storage never shows a milestone and never throws', () => {
		expect(countExport(null)).toBeNull();
		const throwing = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
		expect(countExport(throwing)).toBeNull();
	});
});
