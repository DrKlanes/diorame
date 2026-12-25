/// <reference types="node" />
// A tooltip is a name, not a manual: five words at most, one sentence, no «—» or «·» (CLAUDE.md, «Tooltips»).
// Every dictionary key a tooltip reads is found in the source, so a new button is covered without listing it here.
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { en } from '../src/i18n/dictionaries/en';
import { es } from '../src/i18n/dictionaries/es';
import { sourceFiles, readSource } from './helpers/i18nScan';

const MAX_WORDS = 5;
const MAX_CHARS = 36;
const TOOLTIP_LINE = /tooltip|OffReason|\breason=|lineMode\.title|'espacio\.open'/i;
const KEY = /[`'"]([a-z]+(?:\.(?:\$\{[^}]+\}|[\w-])+)+)[`'"]/g;

function tooltipKeys(): string[] {
	const all = Object.keys(es);
	const found = new Set<string>();
	const src = join(__dirname, '..', 'src');
	for (const file of sourceFiles(src)) {
		if (file.includes('dictionaries')) continue;
		for (const line of readSource(src, file).split('\n')) {
			if (!TOOLTIP_LINE.test(line)) continue;
			for (const [, key] of line.matchAll(KEY)) {
				const pattern = new RegExp(`^${key.replace(/\$\{[^}]+\}/g, '[^.]+').replace(/\./g, '\\.')}$`);
				all.filter(k => pattern.test(k)).forEach(k => found.add(k));
			}
		}
	}
	// The first-run card of the layers is a card to read, not the help of a button.
	return [...found].filter(k => !k.startsWith('layers.discoveryTooltip.'));
}

describe('tooltips', () => {
	const keys = tooltipKeys();

	it('el rastreo los encuentra', () => {
		expect(keys.length).toBeGreaterThan(60);
		expect(keys).toContain('bottombar.draw.mod.quickShape');
		expect(keys).toContain('fx.superRiso.inks.own.tooltip');
	});

	it.each([['es', es], ['en', en]] as const)('%s: cortos, de una sola frase', (_, dictionary) => {
		const long = keys.filter(k => {
			const text = (dictionary as Record<string, string>)[k];
			const words = text.split(/\s+/).filter(w => !/^\{.*\}$/.test(w) && w !== 'px');
			return words.length > MAX_WORDS || text.length > MAX_CHARS || /[—·\n]|\. /.test(text);
		});
		expect(long.map(k => `${k}: ${(dictionary as Record<string, string>)[k]}`)).toEqual([]);
	});
});
