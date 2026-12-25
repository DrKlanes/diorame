// What trembles together in the Wiggle of CINEMA after importing an SVG: every separate piece on its own, and what would
// come apart (the edges of a hole, a stroke and its fill, a dot and its «i») as one.
import { describe, expect, it } from 'vitest';
import { shapeWiggle } from '../src/components/strata/canvas/shapeWiggle';
import { DRAWING_WEIGHT } from '../src/constants/svgImport';
import { svgShapes } from '../src/utils/svgImport';
import { readSvg } from '../src/utils/svgRead';

// One compound path, as Illustrator writes a logo. The boxes of V and A overlap, their ink does not.
const V = 'M0 0H10L20 40L30 0H40L25 50H15z', A = 'M35 50L50 0H60L75 50H65L55 10L45 50z';
const O = 'M90 10h30v40h-30zM100 20v20h10v-20z', I = 'M140 20h8v30h-8zM140 4h8v8h-8z';

const read = (path: string, budget = DRAWING_WEIGHT) => {
	const out = readSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60">${path}</svg>`, { side: 600, budget, most: 10 });
	if (out.kind !== 'ok') throw new Error(out.kind);
	return svgShapes(out.layers, 0, 0).flat();
};
/** Where each shape is taken in twelve frames. */
const moves = (path: string) => read(path).map(s => Array.from({ length: 12 }, (_, frame) => {
	const at = { x: 0, y: 0 };
	shapeWiggle(s.id, frame, 0.5, 1, false, 1, at);
	return `${at.x} ${at.y}`;
}).join());
const different = (path: string) => new Set(moves(path)).size;

describe('wiggle of an imported SVG', () => {
	it('each letter of one compound path has its own movement, whatever its fill rule', () => {
		for (const rule of ['nonzero', 'evenodd']) {
			const path = `<path fill-rule="${rule}" d="${V}${A}${O}${I}"/>`;
			// V, A, the O in one shape with its hole, the stem and the dot.
			expect([rule, moves(path).length, different(path)]).toEqual([rule, 5, 4]);
		}
	});
	it('an «i» goes with its dot; a line of small print over a letter does not', () => {
		expect(different(`<path d="${I}"/>`)).toBe(1);
		expect(different(`<path d="M100 20h40v30h-40zM102 8h6v8h-6zM111 8h6v8h-6zM120 8h6v8h-6zM129 8h6v8h-6z"/>`)).toBe(5);
	});
	it('the inside of an «o» never leaves it: outlined with no fill, both edges move together; a stroke, with its fill', () => {
		const line = 'stroke="#000" stroke-width="2"';
		expect([moves(`<path fill="none" ${line} d="${O}"/>`).length, different(`<path fill="none" ${line} d="${O}"/>`)]).toEqual([2, 1]);
		expect([moves(`<path fill="red" ${line} d="${V}${O}"/>`).length, different(`<path fill="red" ${line} d="${V}${O}"/>`)]).toEqual([5, 2]);
	});
	it('45 pieces in a row, 45 movements, on ids with the shape of any other', () => {
		const row = (n: number) => `<path d="${Array.from({ length: n }, (_, i) => `M${i * 4} 0h2v20h-2z`).join('')}"/>`;
		expect(different(row(45))).toBe(45);
		for (const s of read(row(45))) expect(s.id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
	});
	it('a texture that would not fit piece by piece still comes in', () => {
		const dots = `<path d="${Array.from({ length: 400 }, (_, i) => { const x = (i % 20) * 8 + (Math.floor(i / 20) % 2) * 4 + 2, y = Math.floor(i / 20) * 2.8 + 3; return `M${x} ${y}l3 -2l3 2l-3 2z`; }).join('')}"/>`;
		expect(read(dots)).toHaveLength(400);
		expect(read(dots, 6000)).toHaveLength(1);
	});
});
