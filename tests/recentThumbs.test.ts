// Recientes thumbnails (v3.31.42). Two faults, both older than the viewer work:
// 1. iPad: every card showed the drawing opened last. Safari keeps a Blob stored in IndexedDB as a file of its own and
//    mixes those files up when a record holding Blobs is written again (WebKit bugs 240216, 282093) — and the recents
//    list is rewritten on every open and save. Node cannot reproduce WebKit; what is tested is the invariant that removes
//    the cause: no Blob ever goes into IndexedDB, neither from the recents nor from the gallery's thumbnail cache.
// 2. Desktop: a card blank for good. A file without an embedded thumbnail is rendered later, from a queue that lives in
//    memory; a reload first (a new version) left the entry without one. Now the recents render it from the file on disk.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const dbs = new Map<string, Map<IDBValidKey, unknown>>();
const db = (store: unknown) => { const id = store as string; if (!dbs.has(id)) dbs.set(id, new Map()); return dbs.get(id)!; };

vi.mock('idb-keyval', () => ({
	createStore: (name: string, table: string) => { const id = `${name}/${table}`; if (!dbs.has(id)) dbs.set(id, new Map()); return id; },
	get: async (key: IDBValidKey, store: unknown) => db(store).get(key),
	set: async (key: IDBValidKey, value: unknown, store: unknown) => { db(store).set(key, value); },
	entries: async (store: unknown) => [...db(store)],
	delMany: async (keys: IDBValidKey[], store: unknown) => { keys.forEach(k => db(store).delete(k)); },
}));

const rendered: string[] = [];
vi.mock('../src/utils/galleryThumbs', async importOriginal => ({
	...(await importOriginal<typeof import('../src/utils/galleryThumbs')>()),
	renderDiorThumb: async (file: File) => { rendered.push(file.name); return new Blob([`render of ${file.name}`], { type: 'image/webp' }); },
}));

const RECENTS = 'diorame-gallery/kv';
const THUMBS = 'diorame-gallery-thumbs/thumbs';
const webp = (text: string) => `data:image/webp;base64,${Buffer.from(text).toString('base64')}`;
const text = async (b: Blob | null) => b ? new TextDecoder().decode(await b.arrayBuffer()) : null;
const holdsBlob = (v: unknown): boolean =>
	v instanceof Blob || (!!v && typeof v === 'object' && Object.values(v as object).some(holdsBlob));

/** A fresh page: the module's memory (its cache, its queue) is gone, IndexedDB stays. */
async function freshPage() {
	vi.resetModules();
	return import('../src/utils/galleryRecents');
}

beforeEach(() => { dbs.forEach(m => m.clear()); rendered.length = 0; });

describe('Recientes thumbnails', () => {
	it('no Blob goes into IndexedDB, and each recent reads back its own thumbnail', async () => {
		const page = await freshPage();
		for (const name of ['a', 'b', 'c']) await page.recordRecent({ name: `${name}.dior`, size: 1, lastModified: 1, thumbDataUrl: webp(`thumb ${name}`), projectId: name });
		const stored = db(RECENTS).get('recents');
		expect(holdsBlob(stored)).toBe(false);

		const list = await (await freshPage()).listRecents();
		expect(await Promise.all(list.map(e => text(e.thumb)))).toEqual(['thumb c', 'thumb b', 'thumb a']);
		expect(list.map(e => e.thumb?.type)).toEqual(['image/webp', 'image/webp', 'image/webp']);
	});

	it('a list written before v3.31.42 (Blobs) is read and rewritten as bytes', async () => {
		await freshPage();
		db(RECENTS).set('recents', [{ id: 'old', name: 'old.dior', size: 1, lastModified: 1, lastOpened: 1, thumb: new Blob(['thumb old'], { type: 'image/jpeg' }) }]);
		const list = await (await freshPage()).listRecents();
		expect(await text(list[0].thumb)).toBe('thumb old');
		expect(holdsBlob(db(RECENTS).get('recents'))).toBe(false);
	});

	it('a recent left without a thumbnail by an earlier session is rendered from its file on disk', async () => {
		await freshPage();
		const file = new File(['{}'], 'sin-miniatura.dior');
		const handle = { name: file.name, getFile: async () => file, createWritable: async () => { throw new Error('no'); } };
		db(RECENTS).set('recents', [{ id: 'x', name: file.name, size: 2, lastModified: 1, lastOpened: 1, thumb: null, handle }]);

		const page = await freshPage();
		await page.renderPendingRecentThumbs();
		const [entry] = await page.listRecents();
		expect(rendered).toEqual(['sin-miniatura.dior']);
		expect(await text(entry.thumb)).toBe('render of sin-miniatura.dior');
		expect(holdsBlob(db(RECENTS).get('recents'))).toBe(false);
	});

	it('the gallery cache rewrites an old Blob entry as bytes when it touches its date', async () => {
		vi.resetModules();
		const { thumbFor } = await import('../src/utils/galleryThumbs');
		db(THUMBS).set('k', { blob: new Blob(['cached'], { type: 'image/webp' }), used: 0 });
		const r = await thumbFor('k', async () => { throw new Error('the cache answers first'); });
		expect(r.kind).toBe('ok');
		await new Promise(resolve => setTimeout(resolve, 0));
		const v = db(THUMBS).get('k') as { used: number };
		expect(holdsBlob(v)).toBe(false);
		expect(v.used).toBeGreaterThan(0);
	});
});
