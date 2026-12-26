// «Enviar al móvil» in a window of its own (Moisés): the editor stays free to draw while a small window keeps
// the code and the link working. The viewer packs the drawing, leaves it here (IndexedDB, one entry a window) and opens
// `/?enviar#<key>~<when>`, which reads it back (send/SendWindow.tsx). The key is not the room: the link that goes to the
// phones names the room only, so nobody who got it can make a computer serve anything by opening a crafted address.
// Kept across a reload of that window. The oldest go once there are more than `keep`, or after `days`: checked at every
// send and every time a window opens, never in between (closing a window drops nothing: it may only be reloading).
import { createStore, delMany, entries, get, set } from 'idb-keyval';
import { PARCEL_VERSION, type Parcel } from './sendDior';
import { readTablePick, type TablePick } from './tablePick';

/** `waitMs`: how long a window waits for the viewer to leave the drawing (packing a large one takes a few seconds). */
export const SEND_WINDOW = { param: 'enviar', keep: 4, days: 1, features: 'popup,width=420,height=820', waitMs: 60_000 } as const;

/** What a window serves. `table`: to go on a table, not to be looked at. `at`: when it was left here (also in its address: an older entry is not the one asked for). */
export type SendEntry = { room: string; at: number; name: string | null; parcel: Parcel | 'tooBig'; table?: boolean };
/** Where entries are kept: IndexedDB in the browser, a map in the tests. */
export type SendShelf = {
	get(key: string): Promise<unknown>;
	set(key: string, value: unknown): Promise<void>;
	entries(): Promise<[IDBValidKey, unknown][]>;
	delMany(keys: IDBValidKey[]): Promise<void>;
};

let idb: SendShelf | null = null;
const shelfOf = (): SendShelf => {
	if (idb) return idb;
	const store = createStore('diorame-send', 'windows');
	return idb = { get: k => get(k, store), set: (k, v) => set(k, v, store), entries: () => entries(store), delMany: k => delMany(k, store) };
};

const KEY = /^[A-Za-z0-9]{22}$/;
// Beside each entry, the time it was left: a window waiting for a newer entry asks for this number every
// 300 ms, not for the whole packed drawing it already has.
const stampOf = (key: string) => `${key}~at`;
// And, once something is changed in the viewer with the code already up, what goes to the table: the drawing is not
// packed again for that.
const pickOf = (key: string) => `${key}~pick`;
const isStamp = (k: IDBValidKey) => typeof k === 'string' && /~(at|pick)$/.test(k);
export const isSendWindowLaunch = (search: string): boolean => new URLSearchParams(search).has(SEND_WINDOW.param);
/** `tail`: what the address of the viewer that opens it passes on (utils/tableInk.ts). */
export const sendWindowUrl = (origin: string, pathname: string, key: string, at: number, tail = '') => `${origin}${pathname}?${SEND_WINDOW.param}${tail}#${key}~${at}`;
/** The window's key and the time of the entry it was opened for; null when the address is not one this file made. */
export function sendWindowOf(hash: string): { key: string; at: number } | null {
	const m = /^#?([A-Za-z0-9]{22})~(\d{1,15})$/.exec(hash);
	return m ? { key: m[1], at: Number(m[2]) } : null;
}

/** Whether the entry a window was opened for (`at`) may still be on its way. Counted from the press, not from when the
 *  window asks: one reloaded or restored long after says at once that its send is over. */
export const sendStillComing = (at: number, now: number): boolean => now < at + SEND_WINDOW.waitMs;

/** The entry a window serves: a newer one waits while the one on screen is crossing to a device, or taking it would cut
 *  that transfer. */
export const entryToServe = <E>(shown: E | null, next: E | null, sending: boolean): E | null => (next !== null && !(sending && shown !== null) ? next : shown);

/** An entry as read back, or null: anything else in the store (written by another version, or damaged) is not served. */
export function readEntry(raw: unknown): SendEntry | null {
	if (!raw || typeof raw !== 'object') return null;
	const e = raw as Record<string, unknown>;
	if (typeof e.room !== 'string' || !KEY.test(e.room) || typeof e.at !== 'number' || !Number.isFinite(e.at)) return null;
	const name = typeof e.name === 'string' ? e.name.slice(0, 120) : null;
	const table = e.table === true ? { table: true } : {};
	if (e.parcel === 'tooBig') return { room: e.room, at: e.at, name, parcel: 'tooBig', ...table };
	const p = e.parcel as Partial<Parcel> | null;
	if (!p || !(p.bytes instanceof Uint8Array) || !p.meta || typeof p.meta !== 'object' || p.meta.v !== PARCEL_VERSION || p.meta.bytes !== p.bytes.length) return null;
	return { room: e.room, at: e.at, name, parcel: p as Parcel, ...table };
}

/** Leaves an entry for the window `key`, and drops the old ones. False when the browser keeps nothing. */
export async function shelveSend(key: string, entry: SendEntry, shelf?: SendShelf): Promise<boolean> {
	try {
		shelf ??= shelfOf();
		// The time first: written after the entry and refused, it would hide the new entry from its window.
		await shelf.set(stampOf(key), entry.at);
		await shelf.set(key, entry);
	} catch {
		return false;
	}
	await pruneSends(key, entry.at, shelf);
	return true;
}

/** Drops the old entries, never the one of `key`. Never throws: what is not dropped now goes next time. */
export async function pruneSends(key: string, now: number, shelf?: SendShelf): Promise<void> {
	try {
		shelf ??= shelfOf();
		const all = await shelf.entries();
		const kept = all.filter(([k]) => !isStamp(k)).map(([k, v]) => ({ k, at: readEntry(v)?.at ?? -1 })).sort((a, b) => b.at - a.at);
		const since = now - SEND_WINDOW.days * 86_400_000;
		const gone = kept.filter((e, i) => e.k !== key && (i >= SEND_WINDOW.keep || e.at < since)).map(e => e.k);
		// What is beside an entry goes with it, and so does one whose entry is not there.
		const stay = new Set<IDBValidKey>([key, ...kept.map(e => e.k).filter(k => !gone.includes(k))]);
		gone.push(...all.map(([k]) => k).filter(k => isStamp(k) && !stay.has(String(k).slice(0, String(k).lastIndexOf('~')))));
		if (gone.length > 0) await shelf.delMany(gone);
	} catch { /* storage refused: nothing to drop either */ }
}

/** The entry of the window `key`, if it is the one asked for (`at`) or a later one. Never throws. */
export async function takeSend(key: string, at: number, shelf?: SendShelf): Promise<SendEntry | null> {
	try {
		shelf ??= shelfOf();
		const stamp = await shelf.get(stampOf(key));
		if (typeof stamp === 'number' && stamp < at) return null;
		const entry = readEntry(await shelf.get(key));
		return entry && entry.at >= at ? entry : null;
	} catch {
		return null;
	}
}

/** Leaves what goes to the table for the window `key`, changed after its drawing was sent there. Never throws. */
export async function shelvePick(key: string, table: TablePick, at: number, shelf?: SendShelf): Promise<void> {
	try { await (shelf ?? shelfOf()).set(pickOf(key), { at, table }); } catch { /* the window serves what it had */ }
}
/** The one left after the entry of `at`; null when the entry's own is the last. Never throws. */
export async function takePick(key: string, at: number, shelf?: SendShelf): Promise<TablePick | null> {
	try {
		const left = await (shelf ?? shelfOf()).get(pickOf(key)) as { at?: unknown; table?: unknown } | undefined;
		return typeof left?.at === 'number' && left.at >= at ? readTablePick(left.table) : null;
	} catch { return null; }
}
