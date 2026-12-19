// «Recientes» only where a card reopens its file by itself (v3.31.61). On the iPad a card sent the user to Files to pick
// the drawing blind, and Safari showed the thumbnail of another drawing again after v3.31.42: there the list is not kept,
// and the one an older version left is deleted.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dbs = new Map<string, Map<IDBValidKey, unknown>>();
const db = (store: unknown) => { const id = store as string; if (!dbs.has(id)) dbs.set(id, new Map()); return dbs.get(id)!; };

vi.mock('idb-keyval', () => ({
	createStore: (name: string, table: string) => { const id = `${name}/${table}`; if (!dbs.has(id)) dbs.set(id, new Map()); return id; },
	get: async (key: IDBValidKey, store: unknown) => db(store).get(key),
	set: async (key: IDBValidKey, value: unknown, store: unknown) => { db(store).set(key, value); },
	del: async (key: IDBValidKey, store: unknown) => { db(store).delete(key); },
	entries: async (store: unknown) => [...db(store)],
	delMany: async (keys: IDBValidKey[], store: unknown) => { keys.forEach(k => db(store).delete(k)); },
}));

const RECENTS = 'diorame-gallery/kv';
const picker = async () => { throw new Error('not in a test'); };

async function freshPage() {
	vi.resetModules();
	return import('../src/utils/galleryRecents');
}

beforeEach(() => { dbs.forEach(m => m.clear()); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('where «Recientes» exists', () => {
	it('a browser with the File System Access API (Chrome or Edge): yes', async () => {
		vi.stubGlobal('window', { showSaveFilePicker: picker, showOpenFilePicker: picker });
		expect((await freshPage()).recentsAvailable()).toBe(true);
	});

	it('iPad, iPhone, Safari, Firefox (no File System Access): no', async () => {
		vi.stubGlobal('window', {});
		expect((await freshPage()).recentsAvailable()).toBe(false);
	});

	it('no window at all (a worker, Node): no', async () => {
		expect((await freshPage()).recentsAvailable()).toBe(false);
	});
});

describe('the list an older version left', () => {
	it('is deleted, and reads back empty in the same page and in the next one', async () => {
		const page = await freshPage();
		await page.recordRecent({ name: 'a.dior', size: 1, lastModified: 1, projectId: 'a' });
		expect(db(RECENTS).has('recents')).toBe(true);
		await page.dropRecents();
		expect(db(RECENTS).has('recents')).toBe(false);
		expect(await page.listRecents()).toEqual([]);
		expect(await (await freshPage()).listRecents()).toEqual([]);
	});
});
