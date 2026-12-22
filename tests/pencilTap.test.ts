// The Pencil's double tap (src/utils/pencilTap.ts): the tool it leads to for each of the two system settings Diorame answers.
import { describe, expect, it } from 'vitest';
import { toolAfterPencilTap } from '../src/utils/pencilTap';

describe('the Pencil double tap', () => {
	it('«eraser»: to the eraser from any tool, and from the eraser back to the tool before it', () => {
		expect(toolAfterPencilTap('eraser', 'blob', null)).toBe('eraser');
		expect(toolAfterPencilTap('eraser', 'brush', 'blob')).toBe('eraser');
		expect(toolAfterPencilTap('eraser', 'text', 'move')).toBe('eraser');
		expect(toolAfterPencilTap('eraser', 'eraser', 'brush')).toBe('brush');
		expect(toolAfterPencilTap('eraser', 'eraser', 'move')).toBe('move');
	});

	it('«eraser» from the eraser with no tool before it goes to the first drawing tool', () => {
		expect(toolAfterPencilTap('eraser', 'eraser', null)).toBe('blob');
		expect(toolAfterPencilTap('eraser', 'eraser', 'eraser')).toBe('blob');
	});

	it('«previous»: the tool used before this one, or nothing when there is none', () => {
		expect(toolAfterPencilTap('previous', 'brush', 'eraser')).toBe('eraser');
		expect(toolAfterPencilTap('previous', 'eraser', 'blob')).toBe('blob');
		expect(toolAfterPencilTap('previous', 'brush', null)).toBeNull();
		expect(toolAfterPencilTap('previous', 'brush', 'brush')).toBeNull();
	});
});
