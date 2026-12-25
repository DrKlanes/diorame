import { describe, expect, it } from 'vitest';
import { paintedBox } from '../src/utils/paintedBox';
import { seededRandom } from '../src/utils/seededRandom';

// The box of a layer's ink (getLayerBoundingBox): every pixel read, against the search from the edges.
const everyPixel = (data: Uint8ClampedArray, w: number, h: number) => {
	let minX = w, minY = h, maxX = -1, maxY = -1;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 0) {
		minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
	}
	return maxX < 0 ? null : { minX, minY, maxX, maxY };
};

const picture = (w: number, h: number, dots: [number, number, number][]) => {
	const data = new Uint8ClampedArray(w * h * 4);
	for (const [x, y, alpha] of dots) data[(y * w + x) * 4 + 3] = alpha;
	return data;
};

describe('the box of the painted pixels', () => {
	it('is null when nothing is painted', () => {
		expect(paintedBox(picture(7, 5, []), 7, 5)).toBeNull();
		expect(paintedBox(picture(1, 1, []), 1, 1)).toBeNull();
	});

	it('counts the faintest pixel, in a corner and alone', () => {
		for (const [x, y] of [[0, 0], [6, 0], [0, 4], [6, 4], [3, 2]] as const) {
			expect(paintedBox(picture(7, 5, [[x, y, 1]]), 7, 5)).toEqual({ minX: x, minY: y, maxX: x, maxY: y });
		}
	});

	it('is the one of reading every pixel, in five hundred scattered pictures', () => {
		const random = seededRandom(7);
		for (let n = 0; n < 500; n++) {
			const w = 1 + Math.floor(random() * 24), h = 1 + Math.floor(random() * 24);
			const dots = Array.from({ length: Math.floor(random() * 12) }, (): [number, number, number] => [Math.floor(random() * w), Math.floor(random() * h), 1 + Math.floor(random() * 255)]);
			const data = picture(w, h, dots);
			expect(paintedBox(data, w, h)).toEqual(everyPixel(data, w, h));
		}
	});

	it('does not read a painted surface pixel by pixel', () => {
		const w = 400, h = 300, data = picture(w, h, []);
		for (let y = 10; y < h - 10; y++) for (let x = 10; x < w - 10; x++) data[(y * w + x) * 4 + 3] = 255;
		let read = 0;
		const watched = new Proxy(data, { get: (d, key) => { read++; return d[key as unknown as number]; } });
		expect(paintedBox(watched, w, h)).toEqual({ minX: 10, minY: 10, maxX: w - 11, maxY: h - 11 });
		expect(read).toBeLessThan(w * h / 5);
	});
});
