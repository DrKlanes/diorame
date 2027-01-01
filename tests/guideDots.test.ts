// The guide of the new interface: where its dots go from near and from afar, and how much they are seen.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { drawCompositionGuide } from '../src/components/strata/canvas/drawCompositionGuide';
import { DRAWN } from '../src/components/strata/newui/drawn';
import { setDrawnLook } from '../src/components/strata/canvas/drawnLook';

const W = 1000, H = 800;
type Dot = { x: number; y: number; r: number; fill: string };

/** A canvas that only takes note of the circles that are filled, and of what is stamped on it. */
function sheet() {
	const dots: Dot[] = [], stamps: number[] = [], ops: string[] = [];
	let path: Omit<Dot, 'fill'>[] = [];
	const ctx = {
		canvas: { width: W, height: H }, fillStyle: '', globalCompositeOperation: 'source-over', globalAlpha: 1,
		save() {}, restore() {}, setTransform() {}, clearRect() {}, moveTo() {}, setLineDash() {},
		beginPath() { path = []; },
		arc(x: number, y: number, r: number) { path.push({ x, y, r }); },
		fill() { dots.push(...path.map(p => ({ ...p, fill: ctx.fillStyle }))); ops.push(ctx.globalCompositeOperation); },
		drawImage(_: unknown, x: number) { stamps.push(x); ops.push(ctx.globalCompositeOperation); },
	};
	return { ctx, dots, stamps, ops };
}
const column = sheet(), page: { nu?: string } = {};

beforeAll(() => {
	vi.stubGlobal('document', { documentElement: { dataset: page }, createElement: () => ({ width: 0, height: 0, getContext: () => column.ctx }) });
	setDrawnLook(DRAWN);
});
afterAll(() => vi.unstubAllGlobals());

/** On dark paper there is one pass; on light paper, another one over it. */
function guideAt(zoom: number, panX = 0, panY = 0, paper = 'dark') {
	page.nu = paper;
	column.dots.length = 0;
	const on = sheet();
	drawCompositionGuide(on.ctx as unknown as CanvasRenderingContext2D, W, H, zoom, panX, panY);
	const centre = { x: W / 2 + panX, y: H / 2 + panY }, half = 3;
	return { ...on, centre, ys: column.dots.map(d => d.y), xs: on.stamps.map(x => x + half), column: column.dots.slice() };
}

describe('the dots of the guide', () => {
	it.each([[4, 200], [1, 50], [.8, 40], [.79, 79], [.4, 40], [.39, 78], [.1, 40]])('at a zoom of %f they are %f px apart, counted from the centre', (zoom, apart) => {
		const { xs, ys, centre } = guideAt(zoom, 37, -21);
		for (const [places, at] of [[xs, centre.x], [ys, centre.y]] as const) {
			expect(places.length).toBeGreaterThan(2);
			for (const p of places) expect(Math.abs((p - at) / apart - Math.round((p - at) / apart))).toBeLessThan(1e-6);
			expect(Math.min(...places.slice(1).map((p, i) => p - places[i]))).toBeCloseTo(apart, 6);
		}
	});

	it('they are as large from near as from afar, faint, and with nothing around them', () => {
		for (const zoom of [.2, 1, 6]) {
			const { dots, column, ops, centre } = guideAt(zoom);
			const [{ fill }] = column, seen = (of: string) => Number(/^rgb\(255 255 255 \/ ([\d.]+)\)$/.exec(of)?.[1]);
			expect(new Set(column.map(d => `${d.r} ${d.fill}`))).toEqual(new Set([`1 ${fill}`]));
			// Its number is to be changed by eye (GUIDE_OPACITY): fainter than today's, whatever it is.
			expect(seen(fill)).toBeGreaterThan(0);
			expect(seen(fill)).toBeLessThan(.4);
			const large = dots.filter(d => d.r !== 1);
			expect(large).toEqual([{ ...centre, r: 2, fill: large[0].fill }]);
			expect(seen(large[0].fill)).toBeGreaterThan(seen(fill));
			// The one of the centre is alone in its place.
			expect(dots.filter(d => Math.hypot(d.x - centre.x, d.y - centre.y) < 5)).toHaveLength(1);
			expect(new Set(ops)).toEqual(new Set(['exclusion']));
		}
	});

	it('on light paper, a second pass in the same places, that only makes lighter what is darker than a grey in the middle', () => {
		const once = guideAt(1), twice = guideAt(1, 0, 0, 'light'), n = once.dots.length, m = once.column.length;
		expect(twice.ops).toEqual([...once.ops, ...once.ops.map(() => 'lighten')]);
		expect(twice.dots.slice(0, n)).toEqual(once.dots);
		expect(twice.column.slice(0, m)).toEqual(once.column);
		const where = (dots: Dot[]) => dots.map(({ x, y, r }) => ({ x, y, r }));
		expect(where(twice.dots.slice(n))).toEqual(where(once.dots));
		expect(where(twice.column.slice(m))).toEqual(where(once.column));
		// A number to be changed by eye (GUIDE_OVER_DARK): over the black, and never as light as what the guide leaves on the empty paper.
		const [fill] = new Set([...twice.dots.slice(n), ...twice.column.slice(m)].map(d => d.fill)), grey = parseInt(fill.slice(1, 3), 16);
		expect(fill).toMatch(/^#(..)\1\1$/);
		expect(grey).toBeGreaterThan(64);
		expect(grey).toBeLessThan(170);
	});
});
