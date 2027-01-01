// The effects of CINEMA in their row: what a drag of a column gives, and that the row fits. What it does, in e2e/newInterfaceEffects.spec.ts.
import { describe, expect, it } from 'vitest';
import { EFFECTS, dragFrom, shareOf, valueAt } from '../src/components/strata/newui/cinema/effects';
import { rowIn } from '../src/components/strata/newui/cinema/columns';
import { isChosen, styleOf, techniqueOf, TECHNIQUES } from '../src/components/strata/newui/cinema/print';
import { DIAL } from '../src/components/strata/newui/gesture';
import { FINGER } from '../src/components/strata/newui/press';
import { applySuperRisoStyle, patchSuperRiso, SUPER_RISO_DEFAULTS } from '../src/constants/superRiso';

const find = (key: string) => EFFECTS.find(e => e.key === key)!;
const drag = (key: string, from: number | null, px: number) => valueAt(find(key), dragFrom(find(key), from) + px / DIAL.range.effect);

describe('the column of an effect', () => {
	it.each(EFFECTS.map(e => [e.key, e] as const))('%s: every value it can have comes back as itself, higher when it is more', (_, e) => {
		const values = Array.from({ length: Math.round((e.max - e.min) / e.step) + 1 }, (_, i) => Number((e.min + i * e.step).toFixed(2)));
		const shares = values.map(v => shareOf(e, v));
		expect([...new Set(shares)].sort((a, b) => a - b)).toEqual(shares);
		// The foot of the ones whose lowest is nothing is off.
		for (const v of values) if (shareOf(e, v) > 0 || e.middle) expect(valueAt(e, dragFrom(e, v)), String(v)).toBeCloseTo(v, 9);
		expect(valueAt(e, 9)).toBe(e.max);
	});

	it('from off it comes out from under the hand, and pulled all the way down it is off', () => {
		expect(drag('grain', null, 65)).toBe(.5);
		expect(drag('grain', .5, -65)).toBeNull();
		expect(drag('grain', .5, -64)).toBe(.01);
		expect(drag('grunge', null, DIAL.range.effect / 3)).toBe(0);
		expect(drag('grunge', 0, -DIAL.range.effect / 3)).toBeNull();
		expect([-60, 0, 60].map(d => drag('wiggle', .5, d))).toEqual([0, .5, 1]);
	});

	it('the lowest of the living ink and of the pixels is not nothing: it has its place, and under it is off', () => {
		for (const [key, min, steps] of [['livingInk', .5, 31], ['pixelArt', 2, 11]] as const) {
			const step = DIAL.range.effect / steps;
			expect(shareOf(find(key), min)).toBeGreaterThan(0);
			expect(drag(key, null, step)).toBe(min);
			expect(drag(key, min, -step)).toBeNull();
		}
	});

	it('the distortion goes both ways, stops on its nothing when it goes by, and is never off by dragging', () => {
		expect(drag('distortion', null, 0)).toBe(0);
		expect(drag('distortion', null, 300)).toBe(1);
		expect(drag('distortion', null, -300)).toBe(-1);
		const all = Array.from({ length: 300 }, (_, i) => drag('distortion', -1, i)!);
		expect([...all].sort((a, b) => a - b)).toEqual(all);
		expect(all.filter(v => v === 0).length).toBeGreaterThan(8);
	});
});

describe('the column of Super Riso', () => {
	it('is told apart from a strength moved by hand when what has changed is the technique or the style', () => {
		const sr = applySuperRisoStyle(SUPER_RISO_DEFAULTS, TECHNIQUES[0].styles[0]), other = applySuperRisoStyle(sr, TECHNIQUES[0].styles[1]);
		expect(isChosen(sr, other)).toBe(true);
		expect(isChosen(sr, { ...sr, technique: 'stencil' })).toBe(true);
		expect(isChosen(sr, patchSuperRiso(sr, TECHNIQUES[0].to(.03)))).toBe(false);
		expect(isChosen(sr, sr)).toBe(false);
	});
	it.each(TECHNIQUES.map(x => [x.id, x] as const))('%s: it is how badly that technique prints, and leaves the other two as they were', (_, x) => {
		const before = { ...SUPER_RISO_DEFAULTS, technique: x.id }, after = patchSuperRiso(before, x.to(.73));
		expect(techniqueOf(after)).toBe(x);
		expect(x.at(after)).toBe(.73);
		for (const other of TECHNIQUES) if (other !== x) expect(other.at(after)).toBe(other.at(before));
	});
	it('knows the style that is on, and that none is once a control has been changed', () => {
		for (const x of TECHNIQUES) x.styles.forEach((id, i) => {
			const sr = applySuperRisoStyle({ ...SUPER_RISO_DEFAULTS, technique: x.id }, id);
			expect(styleOf(sr)).toBe(i);
		});
	});
});

it('a tap and a drag never touch each other, with the pencil or with a finger', () => {
	expect(DIAL.drag).toBeGreaterThan(DIAL.tap);
	expect(DIAL.finger.drag).toBeGreaterThan(DIAL.finger.tap);
	expect(DIAL.finger.ms).toBeLessThanOrEqual(FINGER.longest);
});

it.each([1366, 1180, 1024, 820, 768])('at %i the row is whole, clear of the view column, that upright is over it, and of the corner of the cameras', width => {
	const { left, pitch, wide } = rowIn(width, EFFECTS.length);
	expect(left).toBeGreaterThanOrEqual(width <= 900 ? 10 : 62);
	expect(left + wide).toBeLessThanOrEqual(width - 215);
	expect(pitch).toBeGreaterThanOrEqual(36);
});
