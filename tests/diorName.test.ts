// The project name a file opens with (v3.27.0): its file name wins over the one saved inside it, without the
// extension and the date of a download (utils/projectMeta.ts, used by useSaveLoad's loader and the save dialog).
import { describe, it, expect } from 'vitest';
import { diorNameFromFile, projectFileStem } from '../src/utils/projectMeta';

describe('diorNameFromFile', () => {
	it.each([
		['Arbol grande.dior', 'Arbol grande'],
		['Arbol grande.DIOR', 'Arbol grande'],
		['Viejo.dior.json', 'Viejo'],
		['Viejo.json', 'Viejo'],
		['Paisaje (2026-11-30 21-05).dior', 'Paisaje'],
		['Paisaje (2026-11-30 21-05).dior.json', 'Paisaje'],
		['Paisaje (2).dior', 'Paisaje (2)'],
		['notas.dior.txt', 'notas.dior.txt'],
	])('%s → %s', (file, name) => {
		expect(diorNameFromFile(file)).toBe(name);
	});

	it('gives back the name a dated download was saved with', () => {
		const name = 'Cabeza: paisaje';
		const saved = `${projectFileStem(name, new Date(2026, 10, 30, 21, 5))}.dior`;
		expect(diorNameFromFile(saved)).toBe(projectFileStem(name));
	});

	it('keeps at most 100 characters', () => {
		expect(diorNameFromFile(`${'a'.repeat(150)}.dior`)).toHaveLength(100);
	});
});
