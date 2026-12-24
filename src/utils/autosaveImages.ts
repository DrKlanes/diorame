// Imported pictures in the autosave. Each picture is written once under its own key and the autosave record
// keeps only their ids: IndexedDB clones the whole record on every put, synchronously, and six 2048 px pictures made
// that clone 40–70 ms longer on every autosave (measured in Chrome). A picture's id names one set of pixels for good
// (a new cut is a new id), so a picture already written never needs writing again.
import { createStore, get, getMany, keys, delMany, promisifyRequest } from 'idb-keyval';
import type { ImageAsset } from '../types/strataTypes';

const PREFIX = 'diorame-autosave-image:';
const keyOf = (id: string) => PREFIX + id;

/** idb-keyval's own store, to write several keys in one transaction and end it by hand. */
const store = createStore('keyval-store', 'keyval');

/** Pictures written in this session. */
const written = new Set<string>();

/**
 * Writes the record with its pictures moved out: the new pictures and the record with `imageIds` at once (so the record
 * never points at one that is not stored), then the pictures no longer used are deleted.
 */
export function writeAutosave(key: string, data: { images?: Record<string, ImageAsset> } & Record<string, unknown>): Promise<void> {
	// One write at a time: an older write's clean-up must never delete a picture a newer record points at.
	const next = queue.then(() => write(key, data));
	queue = next.catch(() => {});
	return next;
}
let queue: Promise<void> = Promise.resolve();

async function write(key: string, data: { images?: Record<string, ImageAsset> } & Record<string, unknown>): Promise<void> {
	const { images = {}, ...record } = data;
	const ids = Object.keys(images);
	const fresh = ids.filter(id => !written.has(id));
	await store('readwrite', s => {
		for (const id of fresh) s.put(images[id], keyOf(id));
		s.put({ ...record, imageIds: ids }, key);
		// Not left for the browser to close when it finds it idle: a page on its way out never gets there, and the last
		// stroke before a reload or a closed tab was lost.
		s.transaction.commit?.();
		return promisifyRequest(s.transaction);
	});
	for (const id of fresh) written.add(id);
	const keep = new Set(ids.map(keyOf));
	const stale = (await keys()).filter(k => typeof k === 'string' && k.startsWith(PREFIX) && !keep.has(k));
	if (stale.length) {
		await delMany(stale);
		for (const k of stale) written.delete((k as string).slice(PREFIX.length));
	}
}

/** The autosave as LOAD_PROJECT reads it: its pictures put back (a record from before v3.30.5 keeps them inline). */
export async function readAutosave(key: string): Promise<any> {
	const data: any = await get(key);
	if (!data || !Array.isArray(data.imageIds)) return data;
	const ids: string[] = data.imageIds.filter((id: unknown) => typeof id === 'string');
	const assets = await getMany(ids.map(keyOf));
	const images: Record<string, ImageAsset> = {};
	ids.forEach((id, i) => { if (assets[i]) images[id] = assets[i]; });
	const { imageIds: _ids, ...rest } = data;
	return { ...rest, images };
}
