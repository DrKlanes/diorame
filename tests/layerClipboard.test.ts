// Telling what was copied in Diorame when it comes back from the clipboard (utils/layerClipboard.ts): a picture encoded again,
// two copies with the same SVG, and a disk with no room to spare.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Copied, CopiedLayer } from '../src/utils/layerClipboard';

const slot = new Map<IDBValidKey, unknown>();
vi.mock('idb-keyval', () => ({
	createStore: () => null,
	get: async (key: IDBValidKey) => slot.get(key),
	set: async (key: IDBValidKey, value: unknown) => { slot.set(key, value); },
	del: async (key: IDBValidKey) => { slot.delete(key); },
}));
const { copiedHere, markOf, rememberCopied, sameMark } = await import('../src/utils/layerClipboard');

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
	/** Two layers, the one in front with that mode. */
	const copy = (at: number, svg: string, renderMode: CopiedLayer['renderMode'] = 'flat', images: Copied['images'] = {}): Copied => ({
		v: 2, at, as: { svg }, images, centre: { x: 0, y: 0 },
		layers: (['flat', renderMode] as const).map((mode, i) => ({ index: i, position: i, shapes: [], renderMode: mode, gradParams: { angle: 90, intensity: .2, gradType: 'solid' } })),
	});
	const front = (copied: Copied | null) => copied?.layers[1].renderMode;
	afterEach(() => { slot.clear(); vi.unstubAllGlobals(); });

	it('is the last one of two with the same SVG, whichever tab it was copied in', async () => {
		rememberCopied(copy(1, '<svg/>'));
		await vi.waitFor(() => expect(slot.size).toBe(1));
		slot.set('copied', copy(2, '<svg/>', 'grad')); // another tab
		expect(front(await copiedHere({ svg: '<svg/>' }))).toBe('grad');
		rememberCopied(copy(3, '<svg/>'));
		expect(front(await copiedHere({ svg: '<svg/>' }))).toBe('flat');
		expect(await copiedHere({ svg: '<svg></svg>' })).toBeNull();
	});
	it('leaves the disk alone when little is left, and is still pasted in this tab', async () => {
		slot.set('copied', copy(1, 'old'));
		vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 1e9, usage: .9e9 }) } });
		rememberCopied(copy(2, 'new'));
		await vi.waitFor(() => expect(slot.size).toBe(0));
		expect((await copiedHere({ svg: 'new' }))?.at).toBe(2);
	});
	it('counts the pictures of a whole drawing: with them the room left would be the autosave\'s', async () => {
		slot.set('copied', copy(1, 'old'));
		vi.stubGlobal('navigator', { storage: { estimate: async () => ({ quota: 1e9, usage: 1e9 - 210 * 1024 * 1024 }) } });
		rememberCopied(copy(2, 'light'));
		await vi.waitFor(() => expect((slot.get('copied') as Copied).at).toBe(2));
		rememberCopied(copy(3, 'heavy', 'flat', { a: { src: 'x'.repeat(11 * 1024 * 1024), w: 1, h: 1 } }));
		await vi.waitFor(() => expect(slot.size).toBe(0));
		expect((await copiedHere({ svg: 'heavy' }))?.at).toBe(3);
	});
	it('of an earlier version is not taken for one of these', async () => {
		slot.set('copied', { v: 1, at: 9, as: { svg: 'v3.39.0' }, shapes: [], images: {}, renderMode: 'flat' });
		expect(await copiedHere({ svg: 'v3.39.0' })).toBeNull();
	});
});
