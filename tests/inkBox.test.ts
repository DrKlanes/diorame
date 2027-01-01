import { beforeEach, expect, it, vi } from 'vitest';
import type { Shape } from '../src/types/strataTypes';

// The box of a layer's ink for its thumbnail: after a stroke only the stroke is measured, and the answer is that of measuring it all.
const measured = vi.hoisted(() => vi.fn());
vi.mock('../src/components/strata/canvas/transformUtils', async original => ({ ...await original<object>(), getLayerBoundingBox: measured }));
const { inkBox } = await import('../src/hooks/useLayerThumbs');
const { boxOf } = await import('../src/components/strata/canvas/transformUtils');

const at = (x: number, more: Partial<Shape> = {}) => ({ id: `${x}`, type: 'stroke', color: '#000', zIndex: 0, points: [{ x, y: 0 }, { x: x + 10, y: 10 }], ...more }) as Shape;
beforeEach(() => { measured.mockReset().mockImplementation((shapes: Shape[]) => boxOf(Math.min(...shapes.map(s => s.points[0].x)), 0, Math.max(...shapes.map(s => s.points[1].x)), 10)); });
const sizes = () => measured.mock.calls.map(([shapes]) => shapes.length);

it('a stroke more: only it is measured', () => {
	const a = at(0), b = at(30), c = at(90), was = { shapes: [a, b], box: inkBox(undefined, [a, b]) };
	expect(inkBox(was, [a, b, c])).toEqual(boxOf(0, 0, 100, 10));
	expect(sizes()).toEqual([2, 1]);
});

it('drawn inside, it adds nothing; over a layer with nothing to be seen, it is all there is', () => {
	const a = at(0), inside = at(90, { isDrawInside: true });
	expect(inkBox({ shapes: [a], box: boxOf(0, 0, 10, 10) }, [a, inside])).toEqual(boxOf(0, 0, 10, 10));
	expect(sizes()).toEqual([]);
	expect(inkBox({ shapes: [a], box: null }, [a, at(40)])).toEqual(boxOf(40, 0, 50, 10));
});

it('an eraser, one less, or one changed: all of it', () => {
	const a = at(0), b = at(30), was = { shapes: [a, b], box: boxOf(0, 0, 40, 10) };
	for (const now of [[a, b, at(60, { isEraser: true })], [a], [at(5), b, at(60)]]) inkBox(was, now);
	expect(sizes()).toEqual([3, 1, 3]);
	expect(inkBox(was, was.shapes)).toBe(was.box);
});

it('of Dentro and in between («Bajo la línea»), nothing is measured, nor for a fill of Detrás taken to the bottom', () => {
	const a = at(0), b = at(30), hole = at(10, { isEraser: true }), inside = at(5, { isDrawInside: true }), was = { shapes: [a, b], box: boxOf(0, 0, 40, 10) };
	expect(inkBox(was, [a, inside, b])).toEqual(was.box);
	expect(inkBox(was, [b, inside, a])).toEqual(was.box);
	expect(inkBox({ ...was, shapes: [a, hole, b] }, [a, inside, hole, b])).toEqual(was.box);
	expect(sizes()).toEqual([]);
	// With an eraser the order counts: what it took may be there again.
	for (const now of [[b, inside, hole, a], [a, at(60), hole, b]]) inkBox({ ...was, shapes: [a, hole, b] }, now);
	expect(sizes()).toEqual([4, 4]);
});
