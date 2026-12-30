import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { frame } from '../src/components/strata/newui/home/frame';
import { focusOf, pickVideo, seenOf, VIDEOS, widthOf } from '../src/components/strata/newui/home/videos';

/** Width and height of a WebP, from its header. */
function sizeOf(file: string): [number, number] {
	const b = readFileSync(file), kind = b.toString('latin1', 12, 16);
	if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
	if (kind === 'VP8L') { const bits = b.readUInt32LE(21); return [1 + (bits & 0x3fff), 1 + (bits >>> 14 & 0x3fff)]; }
	return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

describe('the frame of the welcome and the gallery', () => {
	it('knows the shape of every video before it arrives', () => {
		VIDEOS.forEach(({ shape }, i) => {
			const [w, h] = sizeOf(`public/welcome-posters/${i + 1}.webp`);
			expect(Math.abs(w / h - shape), `video ${i + 1}: ${w}×${h}`).toBeLessThan(.01);
		});
	});

	// The heights there are: with a drawing, for the first time, and with work to carry on with; a row more by touch.
	const HEIGHTS = [270, 314, 358];
	it('never shows less than two thirds of a video, nor cuts the words of one', () => {
		for (const h of HEIGHTS) for (let k = 0; k < 40; k++) {
			const n = pickVideo(h, () => k / 40), w = widthOf(n, h);
			expect(seenOf(n, h), `video ${n + 1} at ${h}`).toBeGreaterThanOrEqual(VIDEOS[n].least ?? .666);
			// Beside it there are 668 px to share, and the words need 296.
			expect(668 - w).toBeGreaterThanOrEqual(296);
			expect(focusOf(n)).toMatch(/^[\d.]+% [\d.]+%$/);
		}
	});

	it('leaves few out, and always has one', () => {
		for (const h of HEIGHTS) expect(new Set(Array.from({ length: 90 }, (_, k) => pickVideo(h, () => k / 90))).size).toBeGreaterThanOrEqual(7);
		expect(pickVideo(2000, () => .5)).toBeGreaterThanOrEqual(0);
	});

	it('stays inside its own box', () => {
		for (const [w, h, r] of [[332, 249, 18], [240, 180, 12], [126, 95, 9]]) {
			const n = frame(w, h, r).match(/-?[\d.]+/g)!.map(Number);
			n.forEach((v, i) => { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(i % 2 ? h : w); });
		}
	});
});
