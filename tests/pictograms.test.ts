// The pictograms of the new interface come out of their generator (docs/pictogramas.md), and nobody draws one by hand in a component.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error A tool of plain JavaScript, with no types.
import { OUT, cocer } from '../tools/pictogramas/cocer.mjs';

const NEWUI = 'src/components/strata/newui';
/** What is drawn in a component and is not a pictogram: marks, levels and shapes that change with a value. */
const NOT_PICTOGRAMS: Record<string, number> = {
	'Owl.tsx': 3,                 // the little owl, a closed drawing
	'Tools.tsx': 2,               // the illustrated tools
	'cinema/EffectRow.tsx': 2,    // the mark on top of a column
	'cinema/Level.tsx': 1,        // the arrows of what is dragged
	'ink.tsx': 2,                 // the paper under a transparent ink
	'recolor/Carried.tsx': 2,     // the drop of ink that is carried, and its shine
};

describe('the pictograms', () => {
	it('are the ones the generator bakes: change fuentes.json and run node tools/pictogramas/cocer.mjs', () => {
		expect(readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n')).toBe(cocer());
	});

	it('are not drawn by hand in a component', () => {
		const drawn: Record<string, number> = {};
		for (const file of readdirSync(NEWUI, { recursive: true, encoding: 'utf8' })) {
			if (!/\.tsx?$/.test(file)) continue;
			const paths = readFileSync(join(NEWUI, file), 'utf8').match(/["'`][Mm]-?[\d.]+[ ,-][^"'`$]*["'`]/g);
			if (paths) drawn[file.replace(/\\/g, '/')] = paths.length;
		}
		expect(drawn).toEqual(NOT_PICTOGRAMS);
	});
});
