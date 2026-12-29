import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fit, frame } from '../src/components/strata/newui/home/frame';
import { SHAPES } from '../src/components/strata/newui/home/Home';

/** Width and height of a WebP, from its header. */
function sizeOf(file: string): [number, number] {
	const b = readFileSync(file), kind = b.toString('latin1', 12, 16);
	if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
	if (kind === 'VP8L') { const bits = b.readUInt32LE(21); return [1 + (bits & 0x3fff), 1 + (bits >>> 14 & 0x3fff)]; }
	return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

describe('the frame of the welcome and the gallery', () => {
	it('knows the shape of every video before it arrives', () => {
		SHAPES.forEach((shape, i) => {
			const [w, h] = sizeOf(`public/welcome-posters/${i + 1}.webp`);
			expect(Math.abs(w / h - shape), `video ${i + 1}: ${w}×${h}`).toBeLessThan(.01);
		});
	});

	it('leaves room for the whole of each', () => {
		for (const shape of SHAPES) {
			const { w, h } = fit(shape, 332, 403);
			expect(w <= 332 && h <= 403 && (w === 332 || h === 403)).toBe(true);
			expect(Math.abs(w / h - shape)).toBeLessThan(.01);
		}
	});

	it('stays inside its own box', () => {
		for (const [w, h, r] of [[332, 249, 18], [240, 180, 12], [126, 95, 9]]) {
			const n = frame(w, h, r).match(/-?[\d.]+/g)!.map(Number);
			n.forEach((v, i) => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(i % 2 ? h : w); });
		}
	});
});
