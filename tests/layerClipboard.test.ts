// Telling what was copied in Diorame when it comes back from the clipboard (utils/layerClipboard.ts): a picture encoded again,
// two copies with the same SVG, and a disk with no room to spare.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CopiedLayer } from '../src/utils/layerClipboard';

const slot = new Map<IDBValidKey, unknown>();
vi.mock('idb-keyval', () => ({
	createStore: () => null,
	get: async (key: IDBValidKey) => slot.get(key),
	set: async (key: IDBValidKey, value: unknown) => { slot.set(key, value); },
	del: async (key: IDBValidKey) => { slot.delete(key); },
}));
const { copiedLayer, markOf, rememberLayer, sameMark } = await import('../src/utils/layerClipboard');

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

describe('the copy that is kept', () => {
	const copy = (at: number, svg: string, renderMode: CopiedLayer['renderMode'] = 'flat'): CopiedLayer =>
		({ v: 1, at, as: { svg }, shapes: [], images: {}, renderMode, gradParams: { angle: 90, intensity: .2, gradType: 'solid' } });
	afterEach(() => { slot.clear(); vi.unstubAllGlobals(); });

	it('is the last one of two with the same SVG, whichever tab it was copied in', async () => {
		rememberLayer(copy(1, '<svg/>'));
		await vi.waitFor(() => expect(slot.size).toBe(1));
		slot.set('copied', copy(2, '<svg/>', 'grad')); // another tab
		expect((await copiedLayer({ svg: '<svg/>' }))?.renderMode).toBe('grad');
		rememberLayer(copy(3, '<svg/>'));
		expect((await copiedLayer({ svg: '<svg/>' }))?.renderMode).toBe('flat');
		expect(await copiedLayer({ svg: '<svg></svg>' })).toBeNull();
	});
	it('leaves the disk alone when little is left, and is still pasted in this tab', async () => {
		slot.set('copied', copy(1, 'old'));
		vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 1e9, usage: .9e9 }) } });
		rememberLayer(copy(2, 'new'));
		await vi.waitFor(() => expect(slot.size).toBe(0));
		expect((await copiedLayer({ svg: 'new' }))?.at).toBe(2);
	});
});
