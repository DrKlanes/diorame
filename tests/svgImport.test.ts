// An SVG file up to its reader (utils/svgImport.ts): what is taken for an SVG, and a reader that cannot be loaded told
// apart from a file that cannot be read, as with the PSD (psdImport.test.ts). Node has no Worker: the main-thread path.
import { describe, expect, it } from 'vitest';
import { ALWAYS_FITS, DRAWING_WEIGHT, isSvgFile, SHAPE_WEIGHT, SVG_MAX_BYTES, weightOf } from '../src/constants/svgImport';
import { IMAGE_ACCEPT, isPictureFile } from '../src/constants/imageImport';
import { readSvgFile } from '../src/utils/svgImport';

const options = { side: 600, budget: DRAWING_WEIGHT, most: 10 };
const file = (text: string, name = 'logo.svg') => new File([text], name, { type: 'image/svg+xml' });
const GOOD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="5" height="5" fill="red"/></svg>';

describe('readSvgFile', () => {
	it('reads the file; one that is damaged is «read», and a reader that is gone is «unavailable»', async () => {
		expect((await readSvgFile(file(GOOD), options)).kind).toBe('ok');
		expect((await readSvgFile(file('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0'), options)).kind).toBe('read');
		const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/svgOpen-X.js'));
		expect(await readSvgFile(file(GOOD), options, gone)).toEqual({ kind: 'unavailable' });
	});
	it('a file too large does not reach the reader', async () => {
		const huge = file(GOOD);
		Object.defineProperty(huge, 'size', { value: SVG_MAX_BYTES + 1 });
		expect(await readSvgFile(huge, options, () => { throw new Error('asked for'); })).toEqual({ kind: 'tooHeavy' });
	});
});

describe('what counts as an SVG', () => {
	it('by its name or its type, and never as a picture', () => {
		for (const f of [file(GOOD), new File([], 'LOGO.SVGZ'), new File([], 'logo', { type: 'image/svg+xml' })]) expect([isSvgFile(f), isPictureFile(f)]).toEqual([true, false]);
		expect(isSvgFile(new File([], 'svg.png'))).toBe(false);
		for (const kind of ['.svg', '.svgz', 'image/svg+xml']) expect(IMAGE_ACCEPT.split(',')).toContain(kind);
	});
	it('the limit counts shapes and points, and always leaves room for a logo', () => {
		expect(weightOf([{ points: [1, 2, 3] }, { points: [] }])).toBe(3 + 2 * SHAPE_WEIGHT);
		expect(ALWAYS_FITS).toBeLessThan(DRAWING_WEIGHT);
	});
});
