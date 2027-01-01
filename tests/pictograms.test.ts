// The pictograms of the new interface come out of their generator (docs/pictogramas.md), and nobody draws one by hand in a component.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error A tool of plain JavaScript, with no types.
import { OUT, OUT_VIEWER, VIEWER, cocer } from '../tools/pictogramas/cocer.mjs';

const NEWUI = 'src/components/strata/newui';
/** What is drawn in a component and is not a pictogram: marks, levels and shapes that change with a value. */
const NOT_PICTOGRAMS: Record<string, number> = {
	'cinema/EffectRow.tsx': 2,    // the mark on top of a column
	'cinema/Level.tsx': 1,        // the arrows of what is dragged
	'help/demosBars.tsx': 1,      // the help's little scenes: the corners of a frame
	'help/demosCinema.tsx': 1,    // the same corners, around the camera
	'help/demosInk.tsx': 1,       // the drop of ink that is carried
	'help/demosTools.tsx': 1,     // the axis that a text is lined up with
	'ink.tsx': 4,                 // the paper under a transparent ink, and the pale one of its signs
	'inkShape.ts': 2,             // the ink of the illustrated tools
	'recolor/Carried.tsx': 2,     // the drop of ink that is carried, and its shine
	'viewer/wordmark.ts': 1,      // the name of Diorame, written
};

describe('the pictograms', () => {
	it('are the ones the generator bakes: change fuentes.json and run node tools/pictogramas/cocer.mjs', () => {
		expect(readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n')).toBe(cocer());
		expect(readFileSync(OUT_VIEWER, 'utf8').replace(/\r\n/g, '\n')).toBe(cocer(VIEWER));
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
