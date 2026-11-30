// Pruning of the gallery's thumbnail cache (v3.27.0, utils/thumbCachePrune.ts), with fake dates: unused for more than
// 90 days goes; then, above 2000 entries, the least recently used go down to 2000.
import { describe, it, expect } from 'vitest';
import { thumbKeysToPrune, THUMB_CACHE_MAX_AGE_DAYS, THUMB_CACHE_MAX_ENTRIES } from '../src/utils/thumbCachePrune';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 30, 12);
const daysAgo = (d: number) => NOW - d * DAY;

describe('thumbKeysToPrune', () => {
	it('keeps the defaults the gallery was asked for', () => {
		expect(THUMB_CACHE_MAX_AGE_DAYS).toBe(90);
		expect(THUMB_CACHE_MAX_ENTRIES).toBe(2000);
	});

	it('drops what was not used for more than 90 days, keeps the rest', () => {
		const entries = [
			{ key: 'today', used: NOW },
			{ key: '89 days', used: daysAgo(89) },
			{ key: 'exactly 90', used: daysAgo(90) },
			{ key: '91 days', used: daysAgo(91) },
			{ key: 'a year', used: daysAgo(365) },
		];
		expect(thumbKeysToPrune(entries, NOW).sort()).toEqual(['91 days', 'a year']);
	});

	it('nothing to drop under both limits', () => {
		expect(thumbKeysToPrune([{ key: 'a', used: daysAgo(1) }, { key: 'b', used: daysAgo(2) }], NOW)).toEqual([]);
		expect(thumbKeysToPrune([], NOW)).toEqual([]);
	});

	it('above 2000, drops the least recently used down to 2000', () => {
		const entries = Array.from({ length: 2005 }, (_, i) => ({ key: `k${i}`, used: daysAgo(i % 80) - i }));
		const drop = thumbKeysToPrune(entries, NOW);
		expect(drop).toHaveLength(5);
		const keptOldest = Math.min(...entries.filter(e => !drop.includes(e.key)).map(e => e.used));
		const droppedNewest = Math.max(...entries.filter(e => drop.includes(e.key)).map(e => e.used));
		expect(droppedNewest).toBeLessThanOrEqual(keptOldest);
	});

	it('counts the 2000 after the old ones are gone', () => {
		const fresh = Array.from({ length: 2000 }, (_, i) => ({ key: `f${i}`, used: daysAgo(1) - i }));
		const stale = Array.from({ length: 300 }, (_, i) => ({ key: `s${i}`, used: daysAgo(100) - i }));
		const drop = thumbKeysToPrune([...fresh, ...stale], NOW);
		expect(drop).toHaveLength(300);
		expect(drop.every(k => k.startsWith('s'))).toBe(true);
	});

	it('takes its limits as parameters', () => {
		const entries = [{ key: 'a', used: daysAgo(3) }, { key: 'b', used: daysAgo(2) }, { key: 'c', used: daysAgo(1) }];
		expect(thumbKeysToPrune(entries, NOW, 90, 2)).toEqual(['a']);
		expect(thumbKeysToPrune(entries, NOW, 2, 10)).toEqual(['a']);
	});
});
