// The crop marks of the table (table/tableMarks.ts): today's two inks with the new interface off; with it on, ink over a rim of
// paper, in the same place.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Patch } from '../src/components/strata/table/tableMarks';
import type { Layout } from '../src/components/strata/table/tableLayout';

const layout = { width: 0.4, height: 0.3, foot: 0.15, planes: [{ z: 0 }, { z: -0.05 }, { z: -0.1 }] } as unknown as Layout;
const load = async (on: boolean) => {
	vi.resetModules();
	vi.doMock('../src/utils/newInterface', () => ({ NEW_INTERFACE: on }));
	const m = await import('../src/components/strata/table/tableMarks');
	const { PAINT } = await import('../src/components/strata/table/usdzParts');
	return { INKS: m.INKS, PAINT, marks: m.marksOf(layout), landing: m.landingOf(layout) };
};
const box = (p: Patch) => [0, 1].flatMap(a => { const v = p.at.map(q => q[a]); return [Math.min(...v), Math.max(...v)]; });
const dark = (patches: Patch[]) => patches.filter(p => p.ink !== 'Rosa');

afterEach(() => { vi.doUnmock('../src/utils/newInterface'); vi.resetModules(); });

describe('the marks of the table', () => {
	it('off: its three inks, the pink a little off', async () => {
		const { INKS, marks } = await load(false);
		expect(INKS).toEqual({ Rosa: [230, 111, 177], Azul: [66, 97, 161], Acento: [154, 15, 248] });
		const [pink, blue] = [box(marks.back[0]), box(marks.back[4])];
		expect(pink[1] - pink[0]).toBeCloseTo(blue[1] - blue[0], 9);
		expect(pink[0]).toBeGreaterThan(blue[0]);
		expect(marks.tick.map(p => p.ink)).toEqual(['Azul', 'Azul']);
	});

	it('on: the same ink in the same place, and the paper shows around every line', async () => {
		const old = await load(false), now = await load(true);
		expect(now.INKS.Azul).toEqual(now.INKS.Acento);
		const places = (patches: Patch[]) => dark(patches).map(p => JSON.stringify(p.at)).sort();
		for (const part of ['front', 'back', 'tick'] as const) expect(places(now.marks[part])).toEqual(places(old.marks[part]));
		expect(places(now.landing)).toEqual(places(old.landing));
		const paper = now.landing.filter(p => p.ink === 'Rosa').map(box);
		for (const p of dark(now.landing)) {
			const [x0, x1, z0, z1] = box(p);
			expect(paper.some(b => b[0] < x0 && b[1] > x1 && b[2] < z0 && b[3] > z1)).toBe(true);
		}
	});

	it('the stamp: today\'s place and width, round, and it touches nothing else of what is printed', async () => {
		const old = (await load(false)).marks.stamp, { stamp, front, tick } = (await load(true)).marks;
		expect([stamp.x, stamp.w, stamp.turn, stamp.h]).toEqual([old.x, old.w, old.turn, old.w]);
		// As far from the drawing as the old one: what it has over grows towards whoever looks.
		expect(stamp.z - stamp.h / 2).toBeCloseTo(old.z - old.h / 2, 4);
		for (const p of [...front, ...tick]) for (const [x, z] of p.at) expect(Math.hypot(x - stamp.x, z - stamp.z)).toBeGreaterThan(stamp.w / 2);
	});

	it('the chosen one of the control that spreads the layers: purple, or the ink', async () => {
		const old = await load(false), now = await load(true);
		expect([old.PAINT.Elegido, old.PAINT.Fondo, old.PAINT.Canto]).toEqual([[154, 15, 249], [241, 228, 255], [212, 212, 212]]);
		expect(Object.keys(now.PAINT)).toEqual(Object.keys(old.PAINT));
		for (const rgb of Object.values(now.PAINT)) expect(Math.max(...rgb) - Math.min(...rgb)).toBeLessThan(10);
	});
});
