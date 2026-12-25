// How a heavy drawing is shared out in its safety copy (utils/copyBlocks.ts): whatever is done to it, what is read back is the
// drawing, and little is written each time. The writing itself, cut short at every point: e2e/cutSave.spec.ts.
import { describe, expect, it } from 'vitest';
import { BLOCK_POINTS, forRecord, isLight, missing, type Block } from '../src/utils/copyBlocks';
import type { Shape } from '../src/types/strataTypes';
import { blob } from './helpers/fixtures';
import { seededRandom } from '../src/utils/seededRandom';

let made = 0;
const stroke = (points: number, layer = 0): Shape => ({ ...blob(`s${made++}`, layer), points: Array.from({ length: points }, (_, x) => ({ x, y: 0 })) });
const drawing = (n: number, points = 500) => Array.from({ length: n }, (_, i) => stroke(points, i % 3));
const weight = (shapes: readonly Shape[]) => shapes.reduce((a, s) => a + s.points.length + 10, 0);

/** A copy as autosave.ts keeps it: `disk` is what a reload would find. */
class Copy {
	disk = new Map<string, readonly Shape[]>();
	stored = new Set<Block>();
	record: { blocks: string[]; shapes: Shape[] } = { blocks: [], shapes: [] };
	putPoints = 0;
	private n = 0;
	private put(shapes: readonly Shape[]): Block {
		const block = { key: `b${this.n++}`, shapes };
		this.disk.set(block.key, shapes);
		this.putPoints += weight(shapes);
		return block;
	}
	ahead(shapes: readonly Shape[], most = Infinity): number {
		let slots = 0;
		for (; slots < most; slots++) {
			const [next] = missing(shapes, this.stored);
			if (!next) break;
			this.stored.add(this.put(next));
		}
		return slots;
	}
	write(shapes: readonly Shape[]) {
		const { blocks: parts, last } = forRecord(shapes, this.stored);
		const blocks = parts.map(p => (Array.isArray(p) ? this.put(p) : p));
		for (const b of this.stored) if (!blocks.includes(b)) this.disk.delete(b.key);
		this.stored = new Set(blocks);
		this.record = { blocks: blocks.map(b => b.key), shapes: last };
		this.putPoints += weight(last);
	}
	read(): unknown[] { return [...this.record.blocks.map(k => this.disk.get(k) ?? ['missing']).flat(), ...this.record.shapes]; }
}

describe('a heavy drawing in its safety copy', () => {
	it('a light one goes whole in its record, as ever', () => {
		const shapes = drawing(10), copy = new Copy();
		expect(isLight(shapes)).toBe(true);
		copy.write(shapes);
		expect(copy.record).toEqual({ blocks: [], shapes });
		expect(copy.ahead(shapes)).toBe(0);
	});

	it('a stroke more writes the last shapes and none of the others', () => {
		const shapes = drawing(600), copy = new Copy();
		copy.ahead(shapes);
		copy.write(shapes);
		for (let i = 0; i < 100; i++) {
			shapes.push(stroke(500));
			copy.putPoints = 0;
			copy.ahead(shapes);
			copy.write(shapes);
			expect(copy.putPoints).toBeLessThan(BLOCK_POINTS * 2);
			expect(copy.read()).toEqual(shapes);
		}
	});

	it('stored ahead, the write has nothing left but the last shapes; with nothing stored, it has it all', () => {
		const shapes = drawing(600), ahead = new Copy(), atOnce = new Copy();
		ahead.ahead(shapes);
		ahead.putPoints = 0;
		ahead.write(shapes);
		expect(ahead.putPoints).toBeLessThan(BLOCK_POINTS);
		atOnce.write(shapes);
		expect(atOnce.record.blocks).toEqual(ahead.record.blocks); // cut the same: Chrome loses a big one if the page is leaving
		expect(atOnce.read()).toEqual(shapes);
	});

	it('no block is much heavier than the measure, unless one shape is', () => {
		const shapes = [...drawing(200), stroke(90_000), ...drawing(200, 40)];
		for (const piece of missing(shapes, [])) if (!piece.some(s => s.points.length > 80_000)) expect(weight(piece)).toBeLessThan(BLOCK_POINTS + 511);
	});

	// Appended to, erased, recoloured, its layers moved, merged and deleted, undone; stored ahead in part, in full or not at all.
	it.each([1, 2, 3, 4, 5, 6, 7, 8])('through 300 changes of every kind, what is read back is the drawing (%i)', seed => {
		const random = seededRandom(seed), pick = (n: number) => Math.floor(random() * n), copy = new Copy();
		let shapes = drawing(120 + pick(200), 50 + pick(400));
		const past = [shapes];
		for (let k = 0; k < 300; k++) {
			const at = pick(shapes.length + 1), layer = pick(3), change = pick(10);
			if (change < 3) shapes = [...shapes, stroke(20 + pick(900), layer)];
			else if (change === 3) shapes = shapes.filter((_, i) => i !== at);
			else if (change === 4) shapes = shapes.map((s, i) => (i === at ? { ...s, color: '#123456' } : s));
			else if (change === 5) shapes = shapes.map(s => (s.zIndex === blob('', layer).zIndex ? { ...s } : s));
			else if (change === 6) shapes = [...shapes.slice(0, at), ...drawing(pick(12), 300), ...shapes.slice(at)];
			else if (change === 7) shapes = [...shapes.slice(at), ...shapes.slice(0, at)];
			else if (change === 8) shapes = past[pick(past.length)];
			else if (pick(6) === 0) shapes = shapes.slice(0, pick(30));
			past.push(shapes);
			copy.ahead(shapes, pick(3) === 0 ? pick(4) : Infinity);
			if (pick(3)) {
				copy.write(shapes);
				expect(copy.read()).toEqual(shapes);
				expect([...copy.disk.keys()].sort()).toEqual([...copy.record.blocks].sort());
				expect(copy.record.blocks.length).toBeLessThan(8 + 4 * weight(shapes) / BLOCK_POINTS);
			}
		}
	});
});
