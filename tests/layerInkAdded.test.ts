// A layer with erasers is painted to know whether it still shows ink. A stroke added to one that does cannot change the answer.
import { describe, expect, it, vi } from 'vitest';
import type { Shape } from '../src/types/strataTypes';
import { createInkScan } from '../src/utils/layerInk';

const shape = (id: string, isEraser = false): Shape => ({ id, color: '#000000', zIndex: 0, isEraser, points: [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }] });
const base = [shape('a'), shape('hole', true)];

describe('createInkScan, stroke after stroke', () => {
	it('paints the layer once, and not again for the strokes added over ink', () => {
		const paint = vi.fn(() => true), scan = createInkScan(paint);
		let shapes = base;
		expect(scan(shapes)).toBe(true);
		for (const id of ['b', 'c', 'd']) {
			shapes = [...shapes, shape(id)];
			expect(scan(shapes)).toBe(true);
		}
		expect(paint).toHaveBeenCalledTimes(1);
	});

	it('paints it again for an eraser, a shape replaced and an undo', () => {
		const paint = vi.fn(() => true), scan = createInkScan(paint);
		scan(base);
		scan([...base, shape('b'), shape('hole 2', true)]);
		expect(paint).toHaveBeenCalledTimes(2);
		scan([{ ...base[0] }, base[1], shape('b')]);
		expect(paint).toHaveBeenCalledTimes(3);
		scan(base);
		expect(paint).toHaveBeenCalledTimes(4);
	});

	it('paints it again after a layer that showed nothing', () => {
		const paint = vi.fn((shapes: Shape[]) => shapes.length > 2), scan = createInkScan(paint);
		expect(scan(base)).toBe(false);
		expect(scan([...base, shape('b')])).toBe(true);
		expect(paint).toHaveBeenCalledTimes(2);
	});
});
