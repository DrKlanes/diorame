// The islands of Ink (utils/inkSamples.ts): a thick stroke, drawn slowly, is one solid piece of ink, and what was right stays.
import { Clipper, FillRule } from 'clipper2-ts';
import { describe, expect, it } from 'vitest';
import { inkGap, inkSamples } from '../src/utils/inkSamples';
import { generateInkStroke, inkSegment } from '../src/utils/strokeGenerators';
import { smoothSpine } from '../src/utils/strokeSmoothing';
import { hand, type XY } from './helpers/hand';

type P = { x: number; y: number };
const LINE: XY[] = [[0, 0], [420, 60], [800, 20]];
const slow = (seed: number, points = LINE) => hand(points, { speed: 90, seed });
const spaced = (points: P[], thickness: number) => inkSamples(points, inkGap(inkSegment(thickness)));

/** The share of a stroke that is holes, as the canvas fills it. */
const holes = (outline: P[]): number => {
	const areas = Clipper.union([outline.map(p => ({ x: Math.round(p.x * 100), y: Math.round(p.y * 100) }))], [], FillRule.NonZero).map(path => Clipper.area(path));
	const hole = -areas.reduce((sum, a) => sum + Math.min(0, a), 0);
	return hole / areas.reduce((sum, a) => sum + Math.max(0, a), 0);
};

/** What a nick of the edge can leave. */
const MOST = 0.001;

describe('Ink has no islands', () => {
	it.each([30, 45, 55, 70])('thickness %i, drawn slowly', thickness => {
		for (const seed of [1, 2, 3, 4, 5, 6]) expect(holes(generateInkStroke(slow(seed), thickness))).toBeLessThan(MOST);
	});

	it('nor when a thin stroke, with «Suavizado» or without, is made thick', () => {
		for (const reachPx of [0, 18]) {
			const line = smoothSpine(slow(1), 'ink', 10, { pxPerWorld: 1, reachPx });
			expect(holes(generateInkStroke(line, 70))).toBeLessThan(MOST);
		}
	});
});

describe('what was right stays', () => {
	it('up to a thickness of 33 no sample of the hand is passed over', () => {
		for (const thickness of [1, 5, 14, 20, 25, 33]) for (const seed of [1, 2, 3]) {
			const points = slow(seed);
			expect(spaced(points, thickness)).toEqual(points);
		}
		expect(spaced(slow(1), 70).length).toBeLessThan(slow(1).length / 2);
	});

	it('with «Suavizado», which puts points of its own between, hardly any', () => {
		for (const [thickness, share] of [[4, 1], [14, 1], [20, 0.9], [33, 0.9]]) {
			const line = smoothSpine(slow(1), 'ink', thickness, { pxPerWorld: 1, reachPx: 18 });
			expect(spaced(line, thickness).length / line.length).toBeGreaterThanOrEqual(share);
		}
	});

	it('a stroke begins and ends where it did', () => {
		const points = slow(2), some = spaced(points, 70);
		expect(some[0]).toBe(points[0]);
		expect(some[some.length - 1]).toBe(points[points.length - 1]);
	});

	it('a scribble no bigger than its thickness is left as it was, also if it ends where it began', () => {
		const dot = Array.from({ length: 30 }, (_, i) => ({ x: 3 * Math.cos(i * 2 * Math.PI / 29), y: 3 * Math.sin(i * 2 * Math.PI / 29) }));
		expect(spaced(dot, 70)).toBe(dot);
	});
});
