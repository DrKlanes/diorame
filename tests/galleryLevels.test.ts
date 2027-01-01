// One folder at a time (v3.87.0, the gallery of the new interface): its own drawings, and the folders in it that have some. Nothing of what
// is further in is read until it is entered, and what was discarded is nowhere.
import { describe, it, expect } from 'vitest';
import { entriesFromFiles, type DirHandle } from '../src/utils/galleryFolder';
import { levelOf, readLevel } from '../src/utils/galleryLevel';

type Tree = { [name: string]: Tree | string };
const TREE: Tree = {
	'Faro.dior': 'x', 'nota.txt': 'x',
	Textos: { 'nota.txt': 'x' },
	'Serie 10': { 'a.dior': 'x' },
	'Serie 2': { Viejos: { 'b.dior': 'x', _descartados: { 'c.dior': 'x' } } },
	_descartados: { 'd.dior': 'x' },
	Solo: { _discarded: { 'e.dior': 'x' } },
	Vacia: {},
};

function folder(name: string, tree: Tree, read: string[], at = ''): DirHandle {
	return {
		kind: 'directory', name,
		async *entries() {
			for (const [n, inside] of Object.entries(tree)) {
				const path = at + n;
				yield [n, typeof inside === 'string'
					? { kind: 'file' as const, name: n, getFile: async () => { read.push(path); return new File([inside], n, { lastModified: 7 }); } }
					: folder(n, inside, read, `${path}/`)] as never;
			}
		},
	} as unknown as DirHandle;
}

const files = (tree: Tree, at: string): File[] => Object.entries(tree).flatMap(([n, inside]) => (typeof inside === 'string'
	? [Object.defineProperty(new File([inside], n), 'webkitRelativePath', { value: at + n })]
	: files(inside, `${at}${n}/`)));

describe('a folder of the computer', () => {
	it('has its drawings and the folders with some, in order; only its own files are read', async () => {
		const read: string[] = [], root = folder('Dibujos', TREE, read);
		const level = await readLevel(root);
		expect(level.entries.map(e => [e.path, e.sub])).toEqual([['Faro.dior', '']]);
		expect(level.entries[0].parent).toBe(root);
		expect(level.subs.map(s => s.name)).toEqual(['Serie 2', 'Serie 10']);
		expect(read).toEqual(['Faro.dior']);
	});

	it('inside, the same from where it is: each drawing knows the folder it is in', async () => {
		const read: string[] = [], { subs } = await readLevel(folder('Dibujos', TREE, read));
		const two = await readLevel(subs[0].dir!, subs[0].path);
		expect([two.entries.length, two.subs.map(s => s.path)]).toEqual([0, ['Serie 2/Viejos']]);
		const old = await readLevel(two.subs[0].dir!, two.subs[0].path);
		expect(old.entries.map(e => e.path)).toEqual(['Serie 2/Viejos/b.dior']);
		expect(old.entries[0].parent!.name).toBe('Viejos');
		expect(old.subs).toEqual([]);
		expect(read).toEqual(['Faro.dior', 'Serie 2/Viejos/b.dior']);
	});
});

describe('a read-only folder', () => {
	it('shows the same', () => {
		const { folder: name, entries } = entriesFromFiles(files(TREE, 'Dibujos/'));
		expect(name).toBe('Dibujos');
		const root = levelOf(entries);
		expect(root.entries.map(e => e.name)).toEqual(['Faro.dior']);
		expect(root.subs).toEqual([{ name: 'Serie 2', path: 'Serie 2' }, { name: 'Serie 10', path: 'Serie 10' }]);
		expect(levelOf(entries, 'Serie 2')).toEqual({ entries: [], subs: [{ name: 'Viejos', path: 'Serie 2/Viejos' }] });
		expect(levelOf(entries, 'Serie 2/Viejos').entries.map(e => e.name)).toEqual(['b.dior']);
	});
});
