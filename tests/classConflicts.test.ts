// Two classes for the same property on one element (v3.36.2). `cn` used to run tailwind-merge in the app, 26 KB that
// dropped the first of the two; now it only joins, and the stylesheet would decide: it turned the purple «Exportar» grey.
// The library stays here, as the judge: what a button of the app ends up with must have nothing for it to drop.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { twMerge } from 'tailwind-merge';
import { describe, expect, it } from 'vitest';
import { DiButton } from '../src/design-system/DiButton';
import { DiSlider } from '../src/design-system/DiSlider';
import { readSource, sourceFiles } from './helpers/i18nScan';

const SRC = join(__dirname, '..', 'src');
const files = sourceFiles(SRC).map(file => ({ file, text: readSource(SRC, file) }));

const classesOf = (html: string) => [...html.matchAll(/class="([^"]*)"/g)].map(m => m[1].replace(/&gt;/g, '>').replace(/&#x27;/g, "'").replace(/&amp;/g, '&'));
const dropped = (classes: string) => { const kept = new Set(twMerge(classes).split(' ')); return classes.split(' ').filter(c => !kept.has(c)); };

/** The values a prop can take where it is written: a string, a constant of the same file, or the two sides of a `?:`. */
function valuesOf(tag: string, prop: string, text: string): string[] {
	const written = new RegExp(`\\b${prop}=(?:"([^"]*)"|\\{([^}]*)\\})`).exec(tag);
	if (!written) return [''];
	if (written[1] !== undefined) return [written[1]];
	const sides = /\?([^:]*):(.*)/.exec(written[2]);
	return (sides ? [sides[1], sides[2]] : [written[2]]).map(side => {
		const name = side.trim();
		const value = /^(['"])(.*)\1$/.exec(name)?.[2] ?? new RegExp(`const ${name} = "([^"]*)"`).exec(text)?.[1];
		if (value === undefined) throw new Error(`cannot read ${prop} in ${tag}: write it as a string, or teach this test`);
		return value;
	});
}

const buttons = files.flatMap(({ file, text }) => [...text.matchAll(/<DiButton\b[\s\S]*?\sclassName=(?:"[^"]*"|\{[^}]*\})/g)].flatMap(([tag]) => {
	const [variants, sizes, names] = ['variant', 'size', 'className'].map(prop => valuesOf(tag, prop, text));
	return names.map((className, i) => ({ file, variant: variants[i] ?? variants[0], size: sizes[i] ?? sizes[0], className }));
}));

describe('no class of the app needs another to be dropped', () => {
	it('the judge works: this is the clash that turned the button grey', () => {
		expect(dropped('bg-secondary px-4 bg-[#9a0ff9]')).toEqual(['bg-secondary']);
	});

	it('every DiButton of the app', () => {
		const used = files.reduce((n, { text }) => n + (text.match(/<DiButton\b/g)?.length ?? 0), 0);
		expect(new Set(buttons.map(b => b.file)).size).toBeGreaterThan(2);
		expect(buttons.length).toBeGreaterThanOrEqual(used);
		for (const { file, ...props } of buttons) {
			const html = renderToStaticMarkup(createElement(DiButton, { ...props, children: 'x' } as Parameters<typeof DiButton>[0]));
			expect({ file, dropped: dropped(classesOf(html)[0]) }).toEqual({ file, dropped: [] });
		}
	});

	it('the slider, enabled and disabled', () => {
		for (const disabled of [false, true]) {
			const html = renderToStaticMarkup(createElement(DiSlider, { label: 'a', formattedValue: '1', value: 1, min: 0, max: 2, step: 1, disabled, onChange: () => {} }));
			expect(classesOf(html).flatMap(dropped)).toEqual([]);
		}
	});

	it('nothing else puts classes together: a new user of `cn` or of the plain buttons is looked at here first', () => {
		const using = (what: RegExp) => files.filter(({ text }) => what.test(text)).map(({ file }) => file.replace(/\\/g, '/')).sort();
		expect(using(/\bcn\(/)).toEqual(['components/strata/StrataCanvas.tsx', 'components/ui/button.tsx', 'components/ui/enhanced-tooltip.tsx', 'components/ui/ripple-button.tsx', 'components/ui/utils.ts', 'design-system/DiSlider.tsx']);
		expect(using(/ui\/(ripple-)?button'/)).toEqual(['design-system/DiButton.tsx']);
		// The canvas' box takes one cursor class more: it must not come with one of its own.
		const box = /ref=\{containerRef\} className=\{cn\("([^"]*)"/.exec(readFileSync(join(SRC, 'components/strata/StrataCanvas.tsx'), 'utf8'))![1];
		expect(dropped(`${box} cursor-crosshair`)).toEqual([]);
	});
});
