// The SVG reader (utils/svgRead): files written the way Illustrator, Figma, Affinity and Inkscape write them
// (tests/fixtures/svg, made by hand), and small ones for each rule. What is checked is the ink: whether a point of the
// drawing is painted, and with which colour, with the same curve and the same fill rule the canvas uses.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DRAWING_WEIGHT, SHAPE_WEIGHT } from '../src/constants/svgImport';
import { openSvg } from '../src/utils/svgRead/svgOpen';
import { readSvg, type SvgBlob, type SvgOptions, type SvgOutcome } from '../src/utils/svgRead';

const SIDE = 600;
const options = { side: SIDE, budget: DRAWING_WEIGHT, most: 10 };
const fixture = (name: string) => fs.readFileSync(path.join(__dirname, 'fixtures', 'svg', name + '.svg'), 'utf8');
const read = (text: string, over: Partial<SvgOptions> = {}) => readSvg(text, { ...options, ...over });
const ok = (out: SvgOutcome) => { if (out.kind !== 'ok') throw new Error('not read: ' + out.kind); return out; };
const svg = (inner: string, attrs = 'viewBox="0 0 100 100"') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ${attrs}>${inner}</svg>`;

/** The line drawSmoothLine fills, sampled. */
function painted(xy: Float64Array): [number, number][] {
	const n = xy.length / 2, at = (i: number): [number, number] => [xy[i * 2], xy[i * 2 + 1]];
	const out = [at(0)];
	for (let i = 1; i < n - 1; i++) {
		const a = out[out.length - 1], c = at(i), d = at(i + 1), b = [(c[0] + d[0]) / 2, (c[1] + d[1]) / 2];
		for (let k = 1; k <= 6; k++) { const t = k / 6, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
	}
	return [...out, at(n - 1)];
}
function winding(line: [number, number][], x: number, y: number): number {
	let w = 0;
	line.forEach(([ax, ay], i) => {
		const [bx, by] = line[(i + 1) % line.length];
		if ((ay <= y) !== (by <= y) && ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) * (by > ay ? 1 : -1) > 0) w += by > ay ? 1 : -1;
	});
	return w;
}
/** The colour seen at a point of the page (0–100), or null: the drawing is centred, and `page` says what it spans there. */
function look(out: SvgOutcome, page: [x: number, y: number, long: number]) {
	const blobs = ok(out).layers.flat().map(b => ({ color: b.color, line: painted(b.xy) }));
	return (x: number, y: number): string | null => {
		const px = (x - page[0]) * SIDE / page[2], py = (y - page[1]) * SIDE / page[2];
		for (let i = blobs.length - 1; i >= 0; i--) if (winding(blobs[i].line, px, py)) return blobs[i].color;
		return null;
	};
}
/** For drawings that fill the page from 0 to 100. */
const WHOLE: [number, number, number] = [50, 50, 100];
const FRAME = '<path d="M0 0h1v1h-1zM99 99h1v1h-1z" fill="#ffffff"/>';
const colours = (blobs: readonly SvgBlob[]) => [...new Set(blobs.map(b => b.color))];

describe('svg · holes and fill rules', () => {
	const RINGS = 'M10 10h80v80h-80zM30 30h40v40h-40z';
	it('nonzero: two rings the same way round are solid; the inner one the other way round is a hole', () => {
		expect(look(read(svg(FRAME + `<path d="${RINGS}" fill="#ff0000"/>`)), WHOLE)(50, 50)).toBe('#ff0000');
		const hole = look(read(svg(FRAME + '<path d="M10 10h80v80h-80zM30 30v40h40v-40z" fill="#ff0000"/>')), WHOLE);
		expect([hole(50, 50), hole(20, 50), hole(50, 20), hole(80, 80)]).toEqual([null, '#ff0000', '#ff0000', '#ff0000']);
	});
	it('evenodd: the same rings leave a hole, as an attribute, in CSS or inherited', () => {
		for (const inner of [
			`<path d="${RINGS}" fill="#ff0000" fill-rule="evenodd"/>`,
			`<style>.a{fill-rule:evenodd;fill:red}</style><path class="a" d="${RINGS}"/>`,
			`<g style="fill-rule:evenodd" fill="rgb(255,0,0)"><path d="${RINGS}"/></g>`,
		]) {
			const at = look(read(svg(FRAME + inner)), WHOLE);
			expect([at(50, 50), at(20, 50)]).toEqual([null, '#ff0000']);
		}
	});
	it('through a hole, the shape behind is seen', () => {
		const at = look(read(svg(FRAME + `<rect x="5" y="5" width="90" height="90" fill="#0000ff"/><path d="${RINGS}" fill="#ff0000" fill-rule="evenodd"/>`)), WHOLE);
		expect([at(50, 50), at(20, 50), at(7, 7)]).toEqual(['#0000ff', '#ff0000', '#0000ff']);
	});
	it('an island in a hole is a shape again, and a shape with holes is one single Blob', () => {
		const out = ok(read(svg(FRAME + '<path d="M10 10h80v80h-80zM20 20h60v60h-60zM40 40h20v20h-20z" fill="#ff0000" fill-rule="evenodd"/>')));
		const at = look(out, WHOLE);
		expect([at(15, 50), at(30, 50), at(50, 50)]).toEqual(['#ff0000', null, '#ff0000']);
		const four = ok(read(svg('<path d="M0 0h100v100h-100zM10 10h30v30h-30zM60 10h30v30h-30zM10 60h30v30h-30zM60 60h30v30h-30z" fill-rule="evenodd"/>')));
		expect(four.layers.flat()).toHaveLength(1);
		const seen = look(four, WHOLE);
		expect([seen(25, 25), seen(75, 25), seen(25, 75), seen(75, 75), seen(50, 50), seen(5, 95)]).toEqual([null, null, null, null, '#000000', '#000000']);
	});
	it('no erasers and no groups: an import cannot rub out what was on the layer', () => {
		for (const blob of ok(read(fixture('reglas'))).layers.flat()) expect(Object.keys(blob).filter(k => k !== 'curves').sort()).toEqual(['color', 'kin', 'xy']);
	});
});

describe('svg · strokes, clips and transforms', () => {
	it('a stroke comes in as its outline: width, square ends, a ring that stays hollow', () => {
		const at = look(read(svg(FRAME + '<path d="M20 20H80" stroke="#00ff00" stroke-width="10"/><circle cx="50" cy="65" r="20" fill="none" stroke="#0000ff" stroke-width="6"/>')), WHOLE);
		expect([at(50, 16), at(50, 24), at(50, 13), at(17, 20), at(50, 65), at(50, 45), at(50, 86)]).toEqual(['#00ff00', '#00ff00', null, null, null, '#0000ff', '#0000ff']);
	});
	it('fill and stroke of one element are two Blobs of the same kin, the stroke on top', () => {
		const [fill, stroke] = ok(read(svg('<rect x="10" y="10" width="80" height="80" fill="#ff0000" stroke="#000" stroke-width="4"/>'))).layers[0];
		expect([fill.color, stroke.color, fill.kin === stroke.kin]).toEqual(['#ff0000', '#000000', true]);
	});
	it('a move with nothing after it leaves no ink, and a line of no length does with round ends', () => {
		const at = look(read(svg(FRAME + '<path d="M20 20H80M50 50M50 80h0" fill="none" stroke="#ff0000" stroke-width="8" stroke-linecap="round"/>')), WHOLE);
		expect([at(50, 20), at(50, 50), at(50, 80)]).toEqual(['#ff0000', null, '#ff0000']);
	});
	it('nested transforms, rotation included', () => {
		const at = look(read(svg(FRAME + '<g transform="translate(50 50)"><g transform="rotate(90)"><g transform="scale(2 1)"><rect x="5" y="-5" width="15" height="10" fill="#ff0000"/></g></g></g>')), WHOLE);
		expect([at(50, 65), at(50, 85), at(65, 50), at(50, 55)]).toEqual(['#ff0000', '#ff0000', null, null]);
	});
	it('a clip path cuts, and what falls outside the page is left out', () => {
		const at = look(read(svg(FRAME + '<clipPath id="c"><circle cx="50" cy="50" r="20"/></clipPath><rect width="100" height="100" fill="#ff0000" clip-path="url(#c)"/>')), WHOLE);
		expect([at(50, 50), at(35, 50), at(20, 20)]).toEqual(['#ff0000', '#ff0000', null]);
		expect(ok(read(svg('<rect x="10" y="10" width="50" height="50"/><rect x="300" y="10" width="50" height="50" fill="red"/>'))).layers.flat()).toHaveLength(1);
	});
	it('it is as large as asked for, whatever its units, and centred', () => {
		for (const text of [svg('<rect x="1" y="2" width="4" height="2"/>', 'viewBox="0 0 8 8"'), svg('<rect x="100" y="900" width="4000" height="2000"/>', 'width="210mm" height="297mm" viewBox="0 0 8000 8000"')]) {
			const xy = [...ok(read(text)).layers[0][0].xy], xs = xy.filter((_, i) => i % 2 === 0), ys = xy.filter((_, i) => i % 2);
			for (const [v, want] of [[Math.min(...xs), -300], [Math.max(...xs), 300], [Math.min(...ys), -150], [Math.max(...ys), 150]]) expect(v).toBeCloseTo(want, 0);
		}
	});
});

describe('svg · the layers', () => {
	const box = (x: number, id = '') => `<rect id="${id}" x="${x}" y="0" width="5" height="5"/>`;
	const layers = (inner: string, over = {}) => ok(read(svg(inner), over)).layers.map(l => l.length);
	it('no groups: all on one layer', () => { expect(layers(box(0) + box(10) + box(20))).toEqual([3]); });
	it('each main group is a layer', () => { expect(layers(`<g>${box(0)}${box(10)}</g><g>${box(20)}</g>`)).toEqual([2, 1]); });
	it('a group that only wraps others does not count, however many there are', () => {
		expect(layers(`<g><g><g>${box(0)}${box(10)}</g><g>${box(20)}</g></g></g>`)).toEqual([2, 1]);
		expect(layers(`<g><g>${box(0)}</g><g>${box(10)}</g></g><g>${box(20)}</g>`)).toEqual([1, 1, 1]);
	});
	it('loose shapes between groups keep their place, on a layer of their own', () => {
		expect(layers(`${box(0)}${box(6)}<g>${box(12)}</g>${box(20)}<g>${box(30)}</g>`)).toEqual([2, 1, 1, 1]);
	});
	it('when that is one layer too many, they go with the group below', () => {
		expect(layers(`<g>${box(0)}</g>${box(6)}<g>${box(12)}</g>${box(20)}`, { most: 2 })).toEqual([2, 2]);
	});
	it('more groups than layers: nothing comes in, and it says how many there are', () => {
		const many = Array.from({ length: 12 }, (_, i) => `<g>${box(i * 6)}</g>`).join('');
		expect(read(svg(many))).toEqual({ kind: 'tooMany', count: 12 });
		// Asked for on one layer, it comes in whole, painted in the same order.
		const colours = Array.from({ length: 12 }, (_, i) => `#0000${(i * 20).toString(16).padStart(2, '0')}`);
		const one = ok(read(svg(colours.map((c, i) => `<g><g fill="${c}">${box(i * 6)}</g>${i === 5 ? '' : box(i * 6)}</g>`).join('')), { oneLayer: true }));
		expect(one.layers).toHaveLength(1);
		expect(one.layers[0].map(b => b.color)).toEqual(colours.flatMap((c, i) => (i === 5 ? [c] : [c, '#000000'])));
		// Not offered when it does not fit there either: that is told as too much detail.
		expect(read(svg(many), { budget: 100 })).toEqual({ kind: 'tooHeavy' });
		expect(read(svg(many), { budget: 100, oneLayer: true })).toEqual({ kind: 'tooHeavy' });
		// The three layers of the app it was made with, full of groups, are still three.
		expect(layers(`<g>${many}</g><g>${box(0)}</g><g>${box(9)}</g>`)).toEqual([12, 1, 1]);
	});
	it('a hidden group and an empty one are not layers', () => {
		expect(layers(`<g display="none">${box(0)}</g><g/><g style="visibility:hidden">${box(0)}</g><g>${box(10)}</g><g>${box(20)}</g>`)).toEqual([1, 1]);
	});
});

describe('svg · the files of each app', () => {
	it('Illustrator: its CSS, its <switch>, its own data and its entities', () => {
		const out = ok(read(fixture('illustrator')));
		expect(out.layers.map(colours)).toEqual([['#1d3557'], ['#e63946', '#457b9d'], ['#a8dadc', '#2a9d8f', '#f1a208']]);
		expect(out.lost).toEqual({});
		const at = look(out, [200, 120, 380]);
		expect([at(80, 120), at(40, 120), at(200, 105), at(170, 180), at(320, 90), at(265, 65)]).toEqual(['#1d3557', '#e63946', '#1d3557', '#457b9d', '#a8dadc', '#1d3557']);
	});
	it('Figma: frames as clips, masks of one solid shape, and what it cannot bring told', () => {
		const out = ok(read(fixture('figma')));
		expect(out.layers).toHaveLength(3);
		expect(out.lost).toEqual({ gradients: true, transparency: true, effects: true });
		const at = look(out, [200, 120, 366]);
		// The corner of the pill is cut by its mask, and the ring is hollow.
		expect([at(212, 107), at(225, 85), at(80, 120), at(50, 120)]).toEqual([null, '#06d6a0', '#ffd166', '#ef476f']);
	});
	it('Affinity: a group with a transform around each object, evenodd by default, a dotted line', () => {
		const out = ok(read(fixture('affinity')));
		expect(out.layers.map(colours)).toEqual([['#3a86ff', '#ff006e'], [expect.any(String), '#000000', '#fb5607']]);
		expect(out.layers[1].filter(b => b.color === '#fb5607')).toHaveLength(3);
		expect(out.lost).toEqual({ gradients: true });
	});
	it('Inkscape: hidden layers out, a swatch is a plain colour, a <use> of another shape', () => {
		const out = ok(read(fixture('inkscape')));
		expect(out.layers).toHaveLength(2);
		expect(out.layers[0]).toHaveLength(2);
		expect(colours(out.layers.flat())).toEqual(['#004e89', '#ff6b35', '#1a659e', '#efefd0']);
		expect(out.lost).toEqual({});
	});
	it('symbols and <use>, one inside another', () => {
		const out = ok(read(fixture('simbolos')));
		expect(out.layers.flat().filter(b => b.color === '#ffca3a')).toHaveLength(3);
		expect(out.lost).toEqual({});
	});
});

describe('svg · a file is someone else\'s', () => {
	it('nothing it asks for outside is followed, loops end, entities that blow up stay unread', () => {
		const out = ok(read(fixture('hostil')));
		expect(colours(out.layers.flat())).toEqual(['#ff0000', '#0000ff']);
		expect(out.lost).toEqual({ images: true });
	});
	it('a <use> that repeats itself by the million gives up instead of filling the memory', () => {
		const levels = Array.from({ length: 12 }, (_, i) => `<g id="l${i + 1}">${`<use href="#l${i}"/>`.repeat(10)}</g>`).join('');
		expect(read(svg(`<defs><rect id="l0" width="5" height="5"/>${levels}</defs><use href="#l12"/>`)).kind).toBe('tooHeavy');
	});
	it('text that is not an SVG, or that ends halfway, is «read»; nothing is brought in', () => {
		for (const text of ['', 'hola', '<html><body/></html>', '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h5"', '{"shapes":[]}']) expect(['read', 'empty']).toContain(read(text).kind);
		expect(read('<html><body/></html>').kind).toBe('read');
	});
	it('numbers that are not numbers leave a shape out, never a point without a place', () => {
		const out = ok(read(svg('<rect width="1e999" height="5"/><path d="M0 0L1e400 5 9 9z"/><rect x="nan" y="10" width="50" height="50"/><g transform="scale(0)"><rect width="5" height="5"/></g><circle r="-4"/>')));
		for (const b of out.layers.flat()) expect([...b.xy].every(Number.isFinite)).toBe(true);
	});
});

describe('svg · what is told, and what does not fit', () => {
	it('live text: told, alone or with shapes', () => {
		expect(ok(read(fixture('texto-sin-trazar'))).lost).toEqual({ text: true, images: true });
		expect(read(svg('<text x="5" y="50">Hola</text>'))).toEqual({ kind: 'empty', lost: { text: true } });
	});
	it('a see-through shape takes the colour it has over what lies under it', () => {
		const out = ok(read(svg(FRAME + '<rect width="100" height="100" fill="#ffffff"/><rect x="10" y="10" width="50" height="50" fill="#ff0000"/><rect x="20" y="20" width="20" height="20" opacity=".5"/>')));
		expect(out.layers.flat().at(-1)!.color).toBe('#800000');
		expect(out.lost).toEqual({ transparency: true });
	});
	it('over the limit it gets coarser, and when that is not enough nothing comes in', () => {
		const flower = Array.from({ length: 200 }, (_, i) => { const a = i / 200 * 2 * Math.PI, r = i % 2 ? 40 : 46; return `${i ? 'S' : 'M'}${i ? `${50 + 48 * Math.cos(a - 0.01)} ${50 + 48 * Math.sin(a - 0.01)} ` : ''}${50 + r * Math.cos(a)} ${50 + r * Math.sin(a)}`; }).join('') + 'z';
		const weight = (out: SvgOutcome) => ok(out).layers.flat().reduce((sum, b) => sum + b.xy.length / 2 + SHAPE_WEIGHT, 0);
		const fine = weight(read(svg(`<path d="${flower}"/>`)));
		const tight = Math.round(fine * 0.8);
		expect(weight(read(svg(`<path d="${flower}"/>`), { budget: tight }))).toBeLessThanOrEqual(tight);
		expect(read(svg(`<path d="${flower}"/>`), { budget: 60 })).toEqual({ kind: 'tooHeavy' });
	});
});

describe('svg · the bytes', () => {
	const bytes = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
	it('.svgz, UTF-16 and Latin-1 are read like any other', async () => {
		const { gzipSync } = await import('node:zlib');
		const text = '<?xml version="1.0" encoding="iso-8859-1"?>' + svg('<style>.señal{fill:#ff0000}</style><rect class="señal" width="50" height="50"/>');
		for (const file of [Buffer.from(text, 'latin1'), gzipSync(Buffer.from(text, 'latin1')), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text.replace('iso-8859-1', 'utf-16'), 'utf16le')])]) {
			expect(colours(ok(await openSvg(bytes(file), options)).layers.flat())).toEqual(['#ff0000']);
		}
	});
	it('a .svgz that opens into more than the limit is not unzipped to the end', async () => {
		const { gzipSync } = await import('node:zlib');
		const bomb = bytes(gzipSync(Buffer.alloc(100_000, 32)));
		expect(await openSvg(bomb, options, 60_000)).toEqual({ kind: 'tooHeavy' });
		expect((await openSvg(bomb, options, 200_000)).kind).toBe('read');
	});
});
