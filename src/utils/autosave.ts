// The safety copies in IndexedDB: the drawing each tab has not saved in a file yet. One copy per tab, so that no tab writes
// over another's or takes its pictures.
//
// A tab holds a lock on its copy for as long as it lives: a copy nobody holds is one a closed tab left behind. sessionStorage
// remembers which one it is, so a reload finds its own.
//
// Where a save is a download (iPad, Safari, Firefox) the user may have cancelled it, and nothing tells: the copy stays, marked
// `downloaded`. It is offered, but nobody is asked about it, and the next drawing goes to a copy of its own. The same for a
// file too big for this device to open (utils/openLimit.ts), whose copy is the only one it can go on with: that one is given
// up as late as unsaved work.
import { createStore, get, getMany, promisifyRequest } from 'idb-keyval';
import type { ImageAsset, ProjectMeta } from '../types/strataTypes';
import { forgetLayer } from './layerClipboard';
import { readProjectMeta } from './projectMeta';

const store = createStore('keyval-store', 'keyval');

// Until v3.40.0 every tab shared one copy, under these keys. It is only ever read, and moved to a copy of its own: a tab still
// open with one of those versions goes on writing there, over whatever it finds, and erases the pictures of others.
const FIRST = 'v1';
const recordKey = (id: string) => (id === FIRST ? 'diorame-autosave-v1' : `diorame-copy:${id}`);
const picturePrefix = (id: string) => (id === FIRST ? 'diorame-autosave-image:' : `diorame-copy-image:${id}:`);
// Apart from the drawing, so that knowing which copies there are reads none of them.
const INFO = 'diorame-copy-info:';
const startingWith = (prefix: string) => IDBKeyRange.bound(prefix, `${prefix}\uffff`);

const TAB = 'diorame-copy';
const lockName = (id: string) => `diorame-copy:${id}`;
const session = () => { try { return window.sessionStorage; } catch { return undefined; } };
// The page being reloaded, or the tab just closed, may still be on its way out.
const PATIENCE_MS = 1000;
/** Copies of closed tabs that are kept: one is offered at a time, and the rest wait for the next visits. */
const MAX_CLOSED = 10;
const MAX_DOWNLOADED = 3;

export type CopyInfo = { id: string; at: number; downloaded?: boolean };

/** What is offered first, and given up last: what was never saved, then the latest. */
export const byWorth = (copies: CopyInfo[]): CopyInfo[] => [...copies].sort((a, b) => Number(!!a.downloaded) - Number(!!b.downloaded) || b.at - a.at);
/** A transaction to its end, with what broke it. Not idb-keyval's: in WebKit, `transaction.error` is null when it was a request
 *  that failed, and with it went the only sign that there is no space left. */
export const finished = (transaction: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
	let why: DOMException | null = null;
	transaction.oncomplete = () => resolve();
	transaction.onerror = e => { why ??= (e.target as IDBRequest).error; };
	transaction.onabort = () => reject(transaction.error ?? why);
});

/** The copies of closed tabs that go when there are too many. */
export const tooMany = (closed: CopyInfo[]): CopyInfo[] => {
	const sorted = byWorth(closed);
	return [...sorted.filter(c => !c.downloaded).slice(MAX_CLOSED), ...sorted.filter(c => c.downloaded).slice(MAX_DOWNLOADED)];
};
/** The one that goes to make room; never the latest, nor the latest unsaved one. */
export const firstToGo = (closed: CopyInfo[]): CopyInfo | undefined => {
	const latest = Math.max(...closed.map(c => c.at));
	return byWorth(closed).slice(1).filter(c => c.at !== latest).pop();
};

const held = new Map<string, () => void>();

function hold(id: string, patience = 0): Promise<boolean> {
	return new Promise(resolve => {
		const options = patience ? { signal: AbortSignal.timeout(patience) } : { ifAvailable: true };
		navigator.locks.request(lockName(id), options, lock => {
			resolve(lock !== null);
			return lock ? new Promise<void>(release => { held.set(id, release); }) : undefined;
		}).catch(() => resolve(false));
	});
}

function letGo(id: string): void {
	held.get(id)?.();
	held.delete(id);
}

async function allCopies(): Promise<CopyInfo[]> {
	const [infos, first] = await store('readonly', s => Promise.all([
		promisifyRequest<CopyInfo[]>(s.getAll(startingWith(INFO))),
		promisifyRequest(s.getKey(recordKey(FIRST))),
	]));
	// Written by a version from before there were several: nothing says when, and it is not left waiting behind the rest.
	return first && !infos.some(c => c.id === FIRST) ? [...infos, { id: FIRST, at: Date.now() }] : infos;
}

async function closedCopies(): Promise<CopyInfo[]> {
	const { held: locks = [] } = await navigator.locks.query();
	const open = new Set(locks.map(l => l.name));
	return (await allCopies()).filter(c => !open.has(lockName(c.id)));
}

/** The copy as LOAD_PROJECT reads it: its pictures put back (a record from before v3.30.5 keeps them inline). */
async function read(id: string): Promise<any> {
	const data: any = await get(recordKey(id), store);
	if (!data || !Array.isArray(data.imageIds)) return data;
	const ids: string[] = data.imageIds.filter((i: unknown) => typeof i === 'string');
	const assets = await getMany(ids.map(i => picturePrefix(id) + i), store);
	const images: Record<string, ImageAsset> = {};
	ids.forEach((picture, i) => { if (assets[i]) images[picture] = assets[i]; });
	const { imageIds: _ids, ...rest } = data;
	return { ...rest, images };
}

const erase = (id: string): Promise<void> => store('readwrite', s => {
	s.delete(recordKey(id));
	s.delete(INFO + id);
	s.delete(startingWith(picturePrefix(id)));
	return finished(s.transaction);
});

/** All of it or nothing: with no room for it, it stays where it was. */
const move = (from: string, to: string): Promise<void> => store('readwrite', async s => {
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

/** Only while nobody holds it: a tab may have taken it since it was listed. */
const eraseClosed = ({ id }: CopyInfo): Promise<boolean> => navigator.locks.request(lockName(id), { ifAvailable: true }, async lock => {
	if (lock) await erase(id);
	return lock !== null;
});

/** This tab's copy. */
let mine = '';
/** When it was last written, by this tab or by the one that left it. */
let writtenAt: number | undefined;
/** Pictures already in it. */
const written = new Set<string>();
/** The downloaded drawing it holds, if that is what it holds. */
let downloadedHere: ProjectMeta | null = null;
/** The same drawing, gone on with: another one, or an older file of it, must not take its place. */
const goesOn = (meta: unknown) => {
	const now = meta as ProjectMeta | undefined;
	return !downloadedHere || (now?.projectId === downloadedHere.projectId && now.version >= downloadedHere.version);
};

const lastWrite = async (id: string) => (await get<CopyInfo>(INFO + id, store))?.at;

function settle(id: string, found?: { downloaded?: boolean; meta?: unknown }, at?: number): void {
	mine = id;
	writtenAt = at;
	written.clear();
	downloadedHere = found?.downloaded ? readProjectMeta(found.meta) : null;
	try { session()?.setItem(TAB, id); } catch { /* a reload will find it among the closed ones */ }
}

async function newCopy(): Promise<string> {
	const id = crypto.randomUUID();
	await hold(id);
	return id;
}
const settleInNew = async (): Promise<void> => settle(await newCopy());

let claimed: Promise<any> | null = null;

/** Once per page: which copy is this tab's, and the drawing waiting in it, if any. Its own after a reload; if there is
 *  none, the latest a closed tab left, which becomes this tab's. */
export function claimCopy(): Promise<any> {
	claimed ??= claim().catch(async err => {
		// Not known what is in there: nothing gets written over it.
		console.warn('[autosave] could not read the copies:', err);
		await settleInNew();
		return null;
	});
	return claimed;
}

async function claim(): Promise<any> {
	const own = session()?.getItem(TAB);
	// Not free: a duplicated tab, which starts with a copy of the other's sessionStorage.
	const free = !!own && await hold(own, PATIENCE_MS);
	const waiting = byWorth(await allCopies()).map(c => c.id).filter(id => id !== own);
	// Closed and opened again at once: the latest is still held. One wait for all of them, as another tab may well be open.
	const until = own ? 0 : performance.now() + PATIENCE_MS;
	for (const id of free ? [own, ...waiting] : waiting) {
		if (id !== own && !await hold(id, Math.max(0, Math.ceil(until - performance.now())))) continue;
		const found = await read(id);
		if (found) {
			if (free && id !== own) letGo(own);
			const at = await adopt(id);
			settle(at, found, await lastWrite(at));
			void trim();
			return found;
		}
		if (id !== own) letGo(id);
	}
	if (free) settle(own);
	else await settleInNew();
	return null;
}

/** Where a copy found stays from now on. */
async function adopt(id: string): Promise<string> {
	if (id !== FIRST) return id;
	const to = await newCopy();
	const moved = await move(FIRST, to).then(() => true, () => false);
	letGo(moved ? FIRST : to);
	return moved ? to : FIRST;
}

/** This page is on its way out: with everything written, its copy is a closed tab's at once. The browser would let go of it
 *  too, but on a busy computer as much as 1 s later, with Diorame open again. */
export const leaveCopy = (): Promise<void> => inOrder(async () => letGo(mine));

/** Back on this page with «back» or «forward», as it was left (Safari). The browser had let go of its copy meanwhile: if
 *  another tab has it, or has written in it, this one goes on in a new one. */
export const comeBack = (): Promise<void> => inOrder(async () => {
	await claimCopy();
	letGo(mine);
	if (await hold(mine, PATIENCE_MS) && await lastWrite(mine).catch(() => NaN) === writtenAt) return;
	letGo(mine);
	await settleInNew();
});

async function trim(): Promise<void> {
	for (const copy of tooMany(await closedCopies())) await eraseClosed(copy);
}

type Copy = { images?: Record<string, ImageAsset> } & Record<string, unknown>;

// One at a time: an older write's clean-up must never delete a picture a newer record points at.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(work: () => Promise<T>): Promise<T> {
	const next = queue.then(work);
	queue = next.catch(() => {});
	return next;
}

/** What a save has just taken away, and its copy stays: `only`, this device cannot open the file. */
type Saved = 'downloaded' | 'only';

/** This tab's copy, written again. With no space left, the last layer copied makes room, and then the oldest copies of closed
 *  tabs, never the latest; if that is not enough it fails, and the copy stays as it was. */
export function writeCopy(data: Copy, saved?: Saved): Promise<void> {
	return inOrder(async () => {
		await claimCopy();
		if (!goesOn(data.meta)) {
			letGo(mine);
			await settleInNew();
			await trim();
		}
		for (;;) {
			try { await write(data, saved); break; } catch (err) {
				if (!(err instanceof DOMException && err.name === 'QuotaExceededError')) throw err;
				if (!await forgetLayer()) {
					const oldest = firstToGo(await closedCopies());
					if (!oldest || !await eraseClosed(oldest)) throw err;
				}
				// Chrome goes on counting what has just been erased until it is asked: without this, more drawings go than it takes.
				await navigator.storage?.estimate?.().catch(() => {});
			}
		}
		downloadedHere = saved ? readProjectMeta(data.meta) : null;
	});
}

// Each picture is written once under its own key and the record keeps only their ids: IndexedDB clones the whole
// record on every put, synchronously, and six 2048 px pictures made that clone 40–70 ms longer on every autosave (measured in
// Chrome). A picture's id names one set of pixels for good (a new cut is a new id), so it never needs writing again.
async function write({ images = {}, ...record }: Copy, saved?: Saved): Promise<void> {
	const prefix = picturePrefix(mine);
	const ids = Object.keys(images);
	const fresh = ids.filter(id => !written.has(id));
	const at = Date.now();
	await store('readwrite', s => {
		// At once, so the record never points at a picture that is not stored.
		for (const id of fresh) s.put(images[id], prefix + id);
		s.put({ ...record, imageIds: ids, downloaded: !!saved }, recordKey(mine));
		s.put({ id: mine, at, downloaded: saved === 'downloaded' } satisfies CopyInfo, INFO + mine);
		// Not left for the browser to close when it finds it idle: a page on its way out never gets there, and the last
		// stroke before a reload or a closed tab was lost.
		s.transaction.commit?.();
		return finished(s.transaction);
	});
	writtenAt = at;
	for (const id of fresh) written.add(id);
	const keep = new Set(ids.map(id => prefix + id));
	await store('readwrite', async s => {
		for (const key of await promisifyRequest(s.getAllKeys(startingWith(prefix)))) {
			if (keep.has(key as string)) continue;
			s.delete(key);
			written.delete((key as string).slice(prefix.length));
		}
	});
}

/** The drawing (`meta`) is in a file, or was given up. In its turn: a write under way would bring it back. */
export function eraseCopy(meta?: ProjectMeta): Promise<void> {
	return inOrder(async () => {
		await claimCopy();
		if (!goesOn(meta)) return;
		await erase(mine);
		writtenAt = undefined;
		written.clear();
	});
}
