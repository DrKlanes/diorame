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
//
// Under which keys, and how it is read back: utils/copyStore.ts. How a heavy drawing is shared out: utils/copyBlocks.ts.
import { promisifyRequest } from 'idb-keyval';
import type { ImageAsset, ProjectMeta, Shape } from '../types/strataTypes';
import { forRecord, missing, type Block } from './copyBlocks';
import {
	allCopies, blockPrefix, BLOCKS, erase, finished, FIRST, HEAVY_INFO, heavyKey, INFO, lastWrite, move, picturePrefix, read, recordKey,
	startingWith, store, type CopyInfo,
} from './copyStore';
import { forgetLayer } from './layerClipboard';
import { readProjectMeta } from './projectMeta';

export { finished, type CopyInfo };

const TAB = 'diorame-copy';
// Where a version from before the blocks does not look: it would go on with this id, and write next to its copy.
const HEAVY_TAB = 'diorame-heavy';
const lockName = (id: string) => `diorame-copy:${id}`;
const session = () => { try { return window.sessionStorage; } catch { return undefined; } };
// The page being reloaded, or the tab just closed, may still be on its way out.
const PATIENCE_MS = 1000;
/** Copies of closed tabs that are kept: one is offered at a time, and the rest wait for the next visits. */
const MAX_CLOSED = 10;
const MAX_DOWNLOADED = 3;

/** What is offered first, and given up last: what was never saved, then the latest. */
export const byWorth = (copies: CopyInfo[]): CopyInfo[] => [...copies].sort((a, b) => Number(!!a.downloaded) - Number(!!b.downloaded) || b.at - a.at);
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

const takeIfFree = (id: string): Promise<boolean> => new Promise(resolve => {
	navigator.locks.request(lockName(id), { ifAvailable: true }, lock => {
		resolve(lock !== null);
		return lock ? new Promise<void>(release => { held.set(id, release); }) : undefined;
	}).catch(() => resolve(false));
});
/** Asked for again and again, and one last time once the patience is over: a page too busy to listen would lose a copy that is
 *  free by waiting in line with a time limit, as the limit is heard before the answer. */
async function hold(id: string, patience = 0): Promise<boolean> {
	for (const until = performance.now() + patience; ;) {
		const last = performance.now() >= until;
		if (await takeIfFree(id)) return true;
		if (last) return false;
		await new Promise(resolve => { setTimeout(resolve, 50); });
	}
}

function letGo(id: string): void {
	held.get(id)?.();
	held.delete(id);
}

async function closedCopies(): Promise<CopyInfo[]> {
	const { held: locks = [] } = await navigator.locks.query();
	const open = new Set(locks.map(l => l.name));
	return (await allCopies()).filter(c => !open.has(lockName(c.id)));
}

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
/** Blocks already in it, whether its record names them yet or not. Added once stored and taken out before being deleted, so
 *  whatever is here can be named. Another copy starts another set, and a block that arrives late stays in the old one. */
let stored = new Set<Block>();
/** Blocks on their way there, by `storeAhead`: no record names them until they arrive. */
let coming = new Set<Block>();
const forgetBlocks = () => { stored = new Set(); coming = new Set(); };
/** Blocks are named after the page that writes them: any other in its copy is of a drawing no longer there. */
const page = crypto.randomUUID();
let blocksMade = 0;
let othersGone = false;
const newBlock = (shapes: readonly Shape[]): Block => ({ key: `${blockPrefix(mine)}${page}:${blocksMade++}`, shapes });
/** The connection they were written through. The browser may close it, and the next one may find nothing there. */
let database: IDBDatabase | undefined;
function check({ transaction: { db } }: IDBObjectStore): void {
	if (db === database) return;
	database = db;
	written.clear();
	forgetBlocks();
}
/** The downloaded drawing it holds, if that is what it holds. */
let downloadedHere: ProjectMeta | null = null;
/** The same drawing, gone on with: another one, or an older file of it, must not take its place. */
const goesOn = (meta: unknown) => {
	const now = meta as ProjectMeta | undefined;
	return !downloadedHere || (now?.projectId === downloadedHere.projectId && now.version >= downloadedHere.version);
};

/** A reload will find it; with no sessionStorage, among the closed ones. */
function remember(heavy: boolean): void {
	try {
		session()?.setItem(heavy ? HEAVY_TAB : TAB, mine);
		session()?.removeItem(heavy ? TAB : HEAVY_TAB);
	} catch { /* found all the same */ }
}

function settle(id: string, found?: { downloaded?: boolean; meta?: unknown }, at?: number): void {
	mine = id;
	writtenAt = at;
	written.clear();
	forgetBlocks();
	othersGone = false;
	downloadedHere = found?.downloaded ? readProjectMeta(found.meta) : null;
}

async function newCopy(): Promise<string> {
	const id = crypto.randomUUID();
	await hold(id);
	return id;
}
const settleInNew = async (): Promise<void> => { settle(await newCopy()); remember(false); };

let claimed: Promise<any> | null = null;

/** Once per page: which copy is this tab's, and the drawing waiting in it, if any. Its own after a reload; if there is
 *  none, the latest a closed tab left, which becomes this tab's. */
export function claimCopy(): Promise<any> {
	claimed ??= claim().catch(async err => {
		// Not known what is in there: nothing gets written over it.
		console.warn('[autosave] could not read the copies:', err);
		await settleInNew();
		return null;
	}).finally(() => { eraseStrays().catch(() => {}); });
	return claimed;
}

async function claim(): Promise<any> {
	const own = session()?.getItem(HEAVY_TAB) ?? session()?.getItem(TAB);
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
			const last = await lastWrite(at);
			settle(at, found, last.at);
			remember(last.heavy);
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
	if (await hold(mine, PATIENCE_MS) && await lastWrite(mine).then(w => w.at, () => NaN) === writtenAt) return;
	letGo(mine);
	await settleInNew();
});

async function trim(): Promise<void> {
	for (const copy of tooMany(await closedCopies())) await eraseClosed(copy);
}

/** Blocks stored ahead by a page that was gone before its record named them, in a copy that has none. */
async function eraseStrays(): Promise<void> {
	const keys = await store('readonly', s => promisifyRequest(s.getAllKeys(startingWith(BLOCKS))));
	for (const id of new Set(keys.map(key => String(key).slice(BLOCKS.length).split('/')[0]))) {
		await navigator.locks.request(lockName(id), { ifAvailable: true }, async lock => {
			if (lock && !(await lastWrite(id)).heavy) await store('readwrite', s => { s.delete(startingWith(blockPrefix(id))); return finished(s.transaction); });
		});
	}
}

export type Copy = { shapes: Shape[]; images?: Record<string, ImageAsset> } & Record<string, unknown>;

// One at a time: an older write's clean-up must never delete a picture a newer record points at.
let queue: Promise<unknown> = Promise.resolve();
function inOrder<T>(work: () => Promise<T>): Promise<T> {
	const next = queue.then(work);
	queue = next.catch(() => {});
	return next;
}

/** In the copy where this drawing goes. */
async function place(meta: unknown): Promise<void> {
	await claimCopy();
	if (goesOn(meta)) return;
	letGo(mine);
	await settleInNew();
	await trim();
}

/** How long blocks may be stored for in a row, in ms: what a frame can spare. */
const SLICE_MS = 6;

/** Before the write, what it would have to store of a heavy drawing, a little each time the page is `idle`. The copy is
 *  still the one before: nothing names these blocks until `writeCopy`, which does not wait for this and stores what is
 *  missing. `drawing`: as it is now, or nothing when there is nothing to write. */
export async function storeAhead(drawing: () => Copy | undefined, idle: () => Promise<unknown>): Promise<void> {
	const ends: Promise<void>[] = [];
	for (;;) {
		await idle();
		const now = drawing();
		if (!now) break;
		await inOrder(() => place(now.meta));
		const next = missing(now.shapes, [...stored, ...coming]);
		if (!next.length) break;
		await store('readwrite', async s => {
			check(s);
			const here = stored, start = performance.now();
			const blocks: Block[] = [];
			do {
				const block = newBlock(next[blocks.length]);
				s.put(block.shapes, block.key);
				coming.add(block);
				blocks.push(block);
			} while (blocks.length < next.length && performance.now() - start < SLICE_MS);
			s.transaction.commit?.();
			// Not waited for before the next ones: on a tablet each takes longer to reach the disk than to ask for.
			ends.push(finished(s.transaction).then(() => { for (const block of blocks) { here.add(block); coming.delete(block); } }));
			ends.at(-1)!.catch(() => {});
		});
	}
	// What did not arrive is still to be stored.
	try { await Promise.all(ends); } finally { coming.clear(); }
}

/** What a save has just taken away, and its copy stays: `only`, this device cannot open the file. */
type Saved = 'downloaded' | 'only';

/** This tab's copy, written again. With no space left, the last layer copied makes room, and then the oldest copies of closed
 *  tabs, never the latest; if that is not enough it fails, and the copy stays as it was. */
export function writeCopy(data: Copy, saved?: Saved): Promise<void> {
	return inOrder(async () => {
		await place(data.meta);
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
//
// All in one transaction, blocks included: cut short, the copy is the one before, whole.
async function write({ images = {}, shapes, ...rest }: Copy, saved?: Saved): Promise<void> {
	const prefix = picturePrefix(mine);
	const ids = Object.keys(images);
	const at = Date.now();
	await store('readwrite', async s => {
		check(s);
		const here = stored, added: Block[] = [], gone: Block[] = [];
		const fresh = ids.filter(id => !written.has(id));
		const done = finished(s.transaction);
		try {
			// At once, so the record never points at a picture, or a block, that is not stored.
			for (const id of fresh) s.put(images[id], prefix + id);
			const { blocks: parts, last } = forRecord(shapes, here);
			const blocks = parts.map(part => {
				if (!Array.isArray(part)) return part;
				const block = newBlock(part);
				s.put(block.shapes, block.key);
				added.push(block);
				return block;
			});
			const named = new Set(blocks);
			for (const block of here) if (!named.has(block)) gone.push(block);
			for (const block of gone) { here.delete(block); s.delete(block.key); }
			if (!othersGone) {
				const all = blockPrefix(mine);
				s.delete(IDBKeyRange.bound(all, all + page, false, true));
				s.delete(IDBKeyRange.bound(`${all}${page}\uffff`, `${all}\uffff`));
			}
			const heavy = blocks.length > 0;
			const record = { ...rest, shapes: last, imageIds: ids, downloaded: !!saved, ...(heavy && { blocks: blocks.map(b => b.key) }) };
			s.put(record, heavy ? heavyKey(mine) : recordKey(mine));
			s.put({ id: mine, at, downloaded: saved === 'downloaded' } satisfies CopyInfo, (heavy ? HEAVY_INFO : INFO) + mine);
			s.delete(heavy ? recordKey(mine) : heavyKey(mine));
			s.delete((heavy ? INFO : HEAVY_INFO) + mine);
			remember(heavy);
			// Not left for the browser to close when it finds it idle: a page on its way out never gets there, and the last
			// stroke before a reload or a closed tab was lost.
			s.transaction.commit?.();
			await done;
		} catch (err) {
			// Something that cannot be copied throws here and not in the transaction, which would go on with the half it had.
			try { s.transaction.abort(); } catch { /* it had failed by itself */ }
			done.catch(() => {});
			for (const block of gone) here.add(block);
			throw err;
		}
		for (const block of added) here.add(block);
		for (const id of fresh) written.add(id);
		othersGone = true;
	});
	writtenAt = at;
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
		forgetBlocks();
		await erase(mine);
		writtenAt = undefined;
		written.clear();
	});
}
