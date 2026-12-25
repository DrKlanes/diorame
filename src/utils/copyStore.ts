// Where the safety copies are in IndexedDB, and how one is read, erased and moved. Whose they are, and when they are written:
// utils/autosave.ts.
//
// A light drawing is one record with everything but its pictures, as every drawing was until there were blocks. A heavy one
// (utils/copyBlocks.ts) goes under keys of its own: a version from before the blocks would take its record for the whole
// drawing. It does not see that copy, which waits for a version that does.
import { createStore, get, getMany, promisifyRequest } from 'idb-keyval';
import type { ImageAsset, Shape } from '../types/strataTypes';

export const store = createStore('keyval-store', 'keyval');

// Until v3.40.0 every tab shared one copy, under these keys. It is only ever read, and moved to a copy of its own: a tab still
// open with one of those versions goes on writing there, over whatever it finds, and erases the pictures of others.
export const FIRST = 'v1';
export const recordKey = (id: string) => (id === FIRST ? 'diorame-autosave-v1' : `diorame-copy:${id}`);
export const picturePrefix = (id: string) => (id === FIRST ? 'diorame-autosave-image:' : `diorame-copy-image:${id}:`);
// Apart from the drawing, so that knowing which copies there are reads none of them.
export const INFO = 'diorame-copy-info:';
export const HEAVY_INFO = 'diorame-heavy-info:';
export const heavyKey = (id: string) => `diorame-heavy:${id}`;
export const BLOCKS = 'diorame-heavy-block:';
export const blockPrefix = (id: string) => `${BLOCKS}${id}/`;
export const startingWith = (prefix: string) => IDBKeyRange.bound(prefix, `${prefix}\uffff`);

export type CopyInfo = { id: string; at: number; downloaded?: boolean };

/** A transaction to its end, with what broke it. Not idb-keyval's: in WebKit, `transaction.error` is null when it was a request
 *  that failed, and with it went the only sign that there is no space left. */
export const finished = (transaction: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
	let why: DOMException | null = null;
	transaction.oncomplete = () => resolve();
	transaction.onerror = e => { why ??= (e.target as IDBRequest).error; };
	transaction.onabort = () => reject(transaction.error ?? why);
});

export async function allCopies(): Promise<CopyInfo[]> {
	const [light, heavy, first] = await store('readonly', s => Promise.all([
		promisifyRequest<CopyInfo[]>(s.getAll(startingWith(INFO))),
		promisifyRequest<CopyInfo[]>(s.getAll(startingWith(HEAVY_INFO))),
		promisifyRequest(s.getKey(recordKey(FIRST))),
	]));
	const infos = [...light, ...heavy];
	// Written by a version from before there were several: nothing says when, and it is not left waiting behind the rest.
	return first && !infos.some(c => c.id === FIRST) ? [...infos, { id: FIRST, at: Date.now() }] : infos;
}

/** The shapes of a heavy drawing, all of its blocks read at once: one by one, WebKit takes ten times longer. */
async function whole({ blocks, shapes, ...rest }: any, id: string): Promise<any> {
	const range = startingWith(blockPrefix(id));
	const [keys, stored] = await store('readonly', s => Promise.all([promisifyRequest(s.getAllKeys(range)), promisifyRequest<Shape[][]>(s.getAll(range))]));
	const byKey = new Map(keys.map((key, i) => [key, stored[i]]));
	return { ...rest, shapes: [...blocks.map((key: string) => byKey.get(key) ?? []), shapes].flat() };
}

/** The copy as LOAD_PROJECT reads it: its pictures put back (a record from before v3.30.5 keeps them inline). */
export async function read(id: string): Promise<any> {
	let data: any = await get(recordKey(id), store);
	if (!data) {
		const heavy = await get(heavyKey(id), store);
		data = heavy && await whole(heavy, id);
	}
	if (!data || !Array.isArray(data.imageIds)) return data;
	const ids: string[] = data.imageIds.filter((i: unknown) => typeof i === 'string');
	const assets = await getMany(ids.map(i => picturePrefix(id) + i), store);
	const images: Record<string, ImageAsset> = {};
	ids.forEach((picture, i) => { if (assets[i]) images[picture] = assets[i]; });
	const { imageIds: _ids, ...rest } = data;
	return { ...rest, images };
}

export const erase = (id: string): Promise<void> => store('readwrite', s => {
	s.delete(recordKey(id));
	s.delete(INFO + id);
	s.delete(heavyKey(id));
	s.delete(HEAVY_INFO + id);
	s.delete(startingWith(picturePrefix(id)));
	s.delete(startingWith(blockPrefix(id)));
	return finished(s.transaction);
});

/** All of it or nothing: with no room for it, it stays where it was. */
export const move = (from: string, to: string): Promise<void> => store('readwrite', async s => {
	// One picture at a time, which together may weigh too much for a tablet.
	for (const key of await promisifyRequest(s.getAllKeys(startingWith(picturePrefix(from))))) {
		s.put(await promisifyRequest(s.get(key)), picturePrefix(to) + String(key).slice(picturePrefix(from).length));
		s.delete(key);
	}
	s.put(await promisifyRequest(s.get(recordKey(from))), recordKey(to));
	s.delete(recordKey(from));
	s.put({ id: to, at: Date.now() } satisfies CopyInfo, INFO + to);
	s.delete(INFO + from);
	return finished(s.transaction);
});

export const lastWrite = async (id: string) => {
	const [light, heavy] = await getMany<CopyInfo | undefined>([INFO + id, HEAVY_INFO + id], store);
	return { at: (heavy ?? light)?.at, heavy: !!heavy };
};
