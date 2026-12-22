// The iPad app's files and folders (src/platform/native/handles.ts) against a plugin made of memory: what IndexedDB
// keeps of a file is plain data, the file comes back from it with its methods, and the gallery's own operations
// (utils/galleryFolder.ts: walk, rename, discard) work on these objects as they do on a browser's.
// The Swift side, the system's dialogs and iCloud are not covered here: docs/ipad-app.md §5.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dirHandle, fileHandle, fromStored, toStored, type Facts, type Files, type NodeRef } from '../src/platform/native/handles';
import { discardEntry, entryInFolder, renameEntry, walkFolder, GalleryOpError, type FolderEntry } from '../src/utils/galleryFolder';

type Item = { kind: 'file' | 'directory'; bytes: Uint8Array<ArrayBuffer>; lastModified: number };

/** A disk of paths, bookmarks that are 'bm:<path>' (a file picked alone or a folder), and a count of every call. */
function fakeFiles() {
	const disk = new Map<string, Item>();
	const gone = new Set<string>();
	const fresh = new Map<string, string>();
	const writes = new Map<string, Uint8Array<ArrayBuffer>[]>();
	const calls: string[] = [];
	let failAppendAt = -1;
	let appends = 0;
	const put = (path: string, text = '', kind: Item['kind'] = 'file') => disk.set(path, { kind, bytes: new TextEncoder().encode(text), lastModified: 1000 + disk.size });
	const pathOf = (ref: NodeRef) => {
		if (gone.has(ref.bookmark)) throw Object.assign(new Error('Unreachable'), { code: 'Unreachable' });
		return [ref.bookmark.replace(/^bm:/, ''), ...ref.rel].join('/');
	};
	const item = (path: string) => {
		const found = disk.get(path);
		if (!found) throw Object.assign(new Error('NotFound'), { code: 'NotFound' });
		return found;
	};
	const facts = (path: string): Facts => {
		const it = item(path);
		return { name: path.split('/').pop()!, kind: it.kind, size: it.bytes.length, lastModified: it.lastModified };
	};
	const native: Files['native'] = {
		async check({ ref }) { calls.push('check'); const f = facts(pathOf(ref)); const b = fresh.get(ref.bookmark); return b ? { ...f, bookmark: b } : f; },
		async stat({ ref }) { calls.push('stat'); return facts(pathOf(ref)); },
		async list({ ref }) {
			calls.push('list');
			const dir = pathOf(ref) + '/';
			return { entries: [...disk.keys()].filter(p => p.startsWith(dir) && !p.slice(dir.length).includes('/')).map(facts) };
		},
		async child({ ref, name, kind, create }) {
			const path = `${pathOf(ref)}/${name}`;
			if (!disk.has(path)) { if (!create) throw Object.assign(new Error('NotFound'), { code: 'NotFound' }); put(path, '', kind); }
			return {};
		},
		async read({ ref }) { calls.push('read'); const path = pathOf(ref); return { ...facts(path), path }; },
		async release() { calls.push('release'); return {}; },
		async beginWrite() { const id = `w${writes.size + 1}`; writes.set(id, []); return { id }; },
		async appendWrite({ id, data }) {
			if (appends++ === failAppendAt) throw new Error('no room');
			calls.push(`append ${atob(data).length}`);
			writes.get(id)!.push(Uint8Array.from(atob(data), c => c.charCodeAt(0)));
			return {};
		},
		async commitWrite({ id, ref }) { calls.push('commit'); item(pathOf(ref)).bytes = new Uint8Array(await new Blob(writes.get(id)!).arrayBuffer()); writes.delete(id); return {}; },
		async abortWrite({ id }) { calls.push('abort'); writes.delete(id); return {}; },
		async move({ ref, name, toDir }) {
			const from = pathOf(ref);
			const to = `${toDir ? pathOf(toDir) : from.split('/').slice(0, -1).join('/')}/${name}`;
			if (disk.has(to)) throw Object.assign(new Error('Exists'), { code: 'Exists' });
			disk.set(to, item(from));
			disk.delete(from);
			return ref.rel.length === 0 && !toDir ? { bookmark: `bm:${to}` } : {};
		},
		async relative({ dir, file }) {
			const outer = pathOf(dir) + '/';
			const inner = pathOf(file);
			return inner.startsWith(outer) ? { path: inner.slice(outer.length).split('/') } : {};
		},
		async same({ a, b }) { return { same: pathOf(a) === pathOf(b) }; },
	};
	const files: Files = { native, urlOf: path => `app://file/${path}` };
	const text = (path: string) => new TextDecoder().decode(item(path).bytes);
	return { files, disk, gone, fresh, calls, put, text, item, failAppendAt: (n: number) => { failAppendAt = n; } };
}

let fake: ReturnType<typeof fakeFiles>;
const alone = (path: string): NodeRef => ({ bookmark: `bm:${path}`, rel: [] });
const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

beforeEach(() => {
	fake = fakeFiles();
	vi.stubGlobal('fetch', async (url: string) => new Response(fake.item(url.replace('app://file/', '')).bytes));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('iPad app · a file kept between runs', () => {
	it('what IndexedDB keeps is plain data; the object with methods would not survive it', () => {
		const handle = fileHandle(fake.files, alone('docs/a.dior'), 'a.dior');
		expect(() => structuredClone(handle)).toThrow();
		const stored = toStored(handle);
		expect(structuredClone(stored)).toEqual({ diorame: 'ipad-place', kind: 'file', name: 'a.dior', bookmark: 'bm:docs/a.dior', rel: [] });
	});

	it('comes back with its methods: it reads and writes the same file', async () => {
		fake.put('docs/a.dior', 'one');
		const stored = structuredClone(toStored(fileHandle(fake.files, alone('docs/a.dior'), 'a.dior')));
		const back = await fromStored(fake.files, stored);
		expect(back && 'getFile' in back).toBe(true);
		const handle = back as ReturnType<typeof fileHandle>;
		const file = await handle.getFile();
		expect([file.name, await file.text(), file.lastModified]).toEqual(['a.dior', 'one', fake.item('docs/a.dior').lastModified]);
		expect(fake.calls.slice(-2)).toEqual(['read', 'release']);
		const w = await handle.createWritable();
		await w.write(new Blob(['two']));
		expect(fake.text('docs/a.dior')).toBe('one'); // nothing replaces the file until the write is closed
		await w.close();
		expect(fake.text('docs/a.dior')).toBe('two');
	});

	it('takes the name the file has today and the newer bookmark the system hands', async () => {
		fake.put('docs/renamed.dior', 'x');
		fake.fresh.set('bm:docs/renamed.dior', 'bm2:docs/renamed.dior');
		const back = await fromStored(fake.files, { diorame: 'ipad-place', kind: 'file', name: 'old.dior', bookmark: 'bm:docs/renamed.dior', rel: [] });
		expect(back?.name).toBe('renamed.dior');
		expect(toStored(back)?.bookmark).toBe('bm2:docs/renamed.dior');
	});

	it('is null when the file is gone, out of reach, of another kind, or what was kept is not a place', async () => {
		fake.put('docs/a.dior');
		fake.put('docs/sub', '', 'directory');
		const place = { diorame: 'ipad-place', kind: 'file', name: 'a.dior', bookmark: 'bm:docs/a.dior', rel: [] };
		expect(await fromStored(fake.files, place)).not.toBeNull();
		expect(await fromStored(fake.files, { ...place, bookmark: 'bm:docs/missing.dior' })).toBeNull();
		expect(await fromStored(fake.files, { ...place, bookmark: 'bm:docs/sub' })).toBeNull();
		fake.gone.add('bm:docs/a.dior');
		expect(await fromStored(fake.files, place)).toBeNull();
		for (const junk of [null, undefined, 'a.dior', {}, { name: 'a.dior', kind: 'file' }, { ...place, rel: [1] }, { ...place, bookmark: '' }]) {
			expect(await fromStored(fake.files, junk)).toBeNull();
		}
	});

	it('a large file is written in pieces, and a piece that fails leaves the file as it was', async () => {
		fake.put('docs/big.dior', 'before');
		const handle = fileHandle(fake.files, alone('docs/big.dior'), 'big.dior');
		const big = new Uint8Array(4_000_000).map((_, i) => i % 251);
		const w = await handle.createWritable();
		await w.write(new Blob([big]));
		await w.close();
		expect(fake.calls.filter(c => c.startsWith('append'))).toEqual(['append 1572864', 'append 1572864', 'append 854272']);
		expect(sameBytes(fake.item('docs/big.dior').bytes, big)).toBe(true);

		fake.failAppendAt(4);
		const again = await handle.createWritable();
		await expect(again.write(new Blob([big]))).rejects.toThrow('no room');
		expect(fake.calls.at(-1)).toBe('abort');
		expect(sameBytes(fake.item('docs/big.dior').bytes, big)).toBe(true);
	});
});

describe('iPad app · a folder kept between runs', () => {
	const folder = async () => {
		fake.put('dibujos', '', 'directory');
		fake.put('dibujos/a.dior', 'aa');
		fake.put('dibujos/b.dior', 'bbb');
		fake.put('dibujos/notas.txt', 'no');
		fake.put('dibujos/viaje', '', 'directory');
		fake.put('dibujos/viaje/c.dior', 'cccc');
		const stored = structuredClone(toStored(dirHandle(fake.files, alone('dibujos'), 'dibujos')));
		return (await fromStored(fake.files, stored)) as ReturnType<typeof dirHandle>;
	};
	const named = (entries: FolderEntry[], path: string) => entries.find(e => e.path === path)!;

	it('is walked without reading any file', async () => {
		const entries = await walkFolder(await folder());
		expect(entries.map(e => [e.path, e.sub, e.size]).sort()).toEqual([['a.dior', '', 2], ['b.dior', '', 3], ['viaje/c.dior', 'viaje', 4]]);
		expect(fake.calls.filter(c => c === 'read')).toEqual([]);
	});

	it('a file inside it is kept as the folder plus the way down, and comes back', async () => {
		const entries = await walkFolder(await folder());
		const stored = structuredClone(toStored(named(entries, 'viaje/c.dior').handle));
		expect(stored).toMatchObject({ kind: 'file', name: 'c.dior', bookmark: 'bm:dibujos', rel: ['viaje', 'c.dior'] });
		const back = (await fromStored(fake.files, stored)) as ReturnType<typeof fileHandle>;
		expect(await (await back.getFile()).text()).toBe('cccc');
	});

	it('rename: in place, never over another file, and the handle follows', async () => {
		const entries = await walkFolder(await folder());
		const a = named(entries, 'a.dior');
		await expect(renameEntry(a, 'b')).rejects.toBeInstanceOf(GalleryOpError);
		const renamed = await renameEntry(a, 'retrato');
		expect(renamed.name).toBe('retrato.dior');
		expect([fake.disk.has('dibujos/a.dior'), fake.text('dibujos/retrato.dior')]).toEqual([false, 'aa']);
		expect(toStored(renamed)).toMatchObject({ name: 'retrato.dior', rel: ['retrato.dior'] });
	});

	it('discard: a move into the discard folder, numbered if the name is taken there; nothing is deleted', async () => {
		const dir = await folder();
		fake.put('dibujos/Descartados', '', 'directory');
		fake.put('dibujos/Descartados/b.dior', 'older');
		await discardEntry(named(await walkFolder(dir), 'b.dior'), 'Descartados');
		expect(fake.disk.has('dibujos/b.dior')).toBe(false);
		expect([fake.text('dibujos/Descartados/b.dior'), fake.text('dibujos/Descartados/b (2).dior')]).toEqual(['older', 'bbb']);
		await discardEntry(named(await walkFolder(dir), 'viaje/c.dior'), 'Descartados');
		expect(fake.text('dibujos/viaje/Descartados/c.dior')).toBe('cccc');
	});

	it('a file opened alone that lives inside the folder is reached through the folder from then on', async () => {
		const dir = await folder();
		const picked = fileHandle(fake.files, alone('dibujos/viaje/c.dior'), 'c.dior');
		const outside = fileHandle(fake.files, alone('otra/z.dior'), 'z.dior');
		fake.put('otra/z.dior');
		expect(await entryInFolder(dir, outside)).toBeNull();
		const entry = await entryInFolder(dir, picked);
		expect(entry).toMatchObject({ name: 'c.dior', path: 'viaje/c.dior', sub: 'viaje', size: 4 });
		expect(toStored(picked)).toMatchObject({ bookmark: 'bm:dibujos', rel: ['viaje', 'c.dior'] });
		await renameEntry(entry!, 'playa');
		expect(fake.text('dibujos/viaje/playa.dior')).toBe('cccc');
	});

	it('two handles of the same file are the same entry, however each was reached', async () => {
		const dir = await folder();
		const viaFolder = named(await walkFolder(dir), 'a.dior').handle as ReturnType<typeof fileHandle> & { isSameEntry(o: unknown): Promise<boolean> };
		const pickedAlone = fileHandle(fake.files, alone('dibujos/a.dior'), 'a.dior');
		expect(await viaFolder.isSameEntry(pickedAlone)).toBe(true);
		expect(await viaFolder.isSameEntry(named(await walkFolder(dir), 'b.dior').handle)).toBe(false);
		expect(await viaFolder.isSameEntry({ name: 'a.dior' })).toBe(false);
	});
});
