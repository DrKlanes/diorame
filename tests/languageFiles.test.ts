// Each language in a file of its own (i18n/dictionary.ts, v3.36.2), and what used to read both at once.
import { describe, expect, it } from 'vitest';
import { dictionaries, translate } from '../src/i18n/dictionary';
import { en } from '../src/i18n/dictionaries/en';
import { es } from '../src/i18n/dictionaries/es';
import { DISCARD_NAMES } from '../src/utils/galleryFolder';
import { pieces } from '../src/utils/lazyPiece';

describe('languages', () => {
	it('each one arrives on its own, whole', async () => {
		await dictionaries.es.ask();
		expect(dictionaries.es.now()).toBe(es);
		expect(dictionaries.en.now()).toBeNull();
		expect(translate('es', 'common.close')).toBe(es['common.close']);
		await dictionaries.en.ask();
		expect(translate('en', 'common.close')).toBe(en['common.close']);
	});

	it('both are among what is loaded after the editor: switching works without a connection', () => {
		expect(pieces).toEqual(expect.arrayContaining([dictionaries.en, dictionaries.es]));
	});

	it('the gallery skips the discard folder of both languages, whichever is loaded', () => {
		expect([...DISCARD_NAMES].sort()).toEqual([en['gallery.discardFolder'], es['gallery.discardFolder']].sort());
	});
});
