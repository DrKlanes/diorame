// An imported shape with holes, back as a compound path (canvas/holePaths.ts): the line that goes into each hole and comes
// back is taken out, and what is left is the outline and its holes, painting the same.
import { describe, expect, it } from 'vitest';
import { loopsOf, outlinePathData } from '../src/components/strata/canvas/holePaths';
import { readSvg } from '../src/utils/svgRead';
import { DRAWING_WEIGHT } from '../src/constants/svgImport';
import type { Point } from '../src/types/strataTypes';

const points = (d: string, move = (p: Point) => p): Point[] => {
	const out = readSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill-rule="evenodd" d="${d}"/></svg>`, { side: 600, budget: DRAWING_WEIGHT, most: 10 });
	if (out.kind !== 'ok') throw new Error(out.kind);
	const { xy } = out.layers[0][0];
	return Array.from({ length: xy.length / 2 }, (_, i) => move({ x: xy[i * 2], y: xy[i * 2 + 1] }));
};
const FRAME = 'M0 0h100v100h-100z', HOLES = ['M10 10h30v30h-30z', 'M60 10h30v30h-30z', 'M35 75a15 15 0 1 0 30 0a15 15 0 1 0 -30 0z'];
const area = (line: Point[]) => line.reduce((sum, p, i) => { const q = line[(i + 1) % line.length]; return sum + (p.x * q.y - q.x * p.y) / 2; }, 0);

describe('holePaths', () => {
	it('a frame with holes comes apart into the frame and its holes, the frame first', () => {
		for (let holes = 1; holes <= 3; holes++) {
			const loops = loopsOf(points(FRAME + HOLES.slice(0, holes).join('')));
			expect(loops).toHaveLength(1 + holes);
			expect(Math.abs(area(loops[0]))).toBeCloseTo(360_000, -1);
			// The holes go the other way round: nonzero leaves them empty.
			for (const hole of loops.slice(1)) expect(Math.sign(area(hole))).toBe(-Math.sign(area(loops[0])));
		}
	});
	it('moved, turned and stretched as the Move tool does, it still comes apart', () => {
		const turned = points(FRAME + HOLES.join(''), p => ({ x: (p.x * Math.cos(0.4) - p.y * Math.sin(0.4)) * 1.7 + 13.37, y: (p.x * Math.sin(0.4) + p.y * Math.cos(0.4)) * 0.6 - 4.2 }));
		expect(loopsOf(turned)).toHaveLength(4);
	});
	it('straight sides are lines, a circle has curves, and each hole closes on its own', () => {
		expect(outlinePathData(points(FRAME + HOLES[0]))).toMatch(/^M\S+( L\S+){3,5} Z M\S+( L\S+){3,5} Z$/);
		const d = outlinePathData(points(FRAME + HOLES[0] + HOLES[2]))!;
		expect(d.match(/M/g)).toHaveLength(3);
		expect(d.match(/Z/g)).toHaveLength(3);
		expect(d).toContain('Q');
	});
	it('a shape without holes is not touched: a line drawn by hand, a rectangle with its exact corners', () => {
		const hand = Array.from({ length: 60 }, (_, i) => ({ x: 100 * Math.cos(i / 9), y: 80 * Math.sin(i / 9) }));
		expect(outlinePathData(hand)).toBeNull();
		const [a, b, c, d] = [[0, 0], [80, 0], [80, 50], [0, 50]].map(([x, y]) => ({ x, y }));
		expect(outlinePathData([a, b, b, c, c, d, d, a])).toBeNull();
		expect(outlinePathData(points(FRAME))).toBeNull();
	});
});
