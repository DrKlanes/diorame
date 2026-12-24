// Telling a picture copied in Diorame when it comes back from the clipboard, encoded again (utils/layerClipboard.ts).
import { describe, expect, it } from 'vitest';
import { markOf, sameMark } from '../src/utils/layerClipboard';

const W = 300, H = 200;
/** A disc of ink with a soft edge on nothing. */
const disc = (cx: number, noise = 0) => {
	const data = new Uint8ClampedArray(W * H * 4);
	for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
		const i = (y * W + x) * 4, a = Math.max(0, Math.min(1, (60 - Math.hypot(x - cx, y - 100)) / 8));
		const off = noise ? ((x * 7 + y * 13) % (2 * noise + 1)) - noise : 0;
		data.set(a ? [200 + off, 60 + off, 50 + off, a * 255] : noise ? [255, 255, 255, 0] : [0, 0, 0, 0], i);
	}
	return data;
};

describe('the mark of a copied picture', () => {
	const mark = markOf(disc(150), W, H);
	it('is the same with the little differences of being encoded again, and with any colour under what is transparent', () => {
		expect(sameMark(mark, markOf(disc(150, 2), W, H))).toBe(true);
	});
	it('is another for the same picture moved a few pixels, for another size and for nothing', () => {
		expect(sameMark(mark, markOf(disc(156), W, H))).toBe(false);
		expect(sameMark(mark, markOf(disc(150), H, W))).toBe(false);
		expect(sameMark(mark, markOf(new Uint8ClampedArray(W * H * 4), W, H))).toBe(false);
	});
});
