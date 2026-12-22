import { createStore, get, set, del } from 'idb-keyval';
import { dataUrlToBlob } from './dataUrl';
import { renderDiorThumb } from './galleryThumbs';
import { GALLERY_MAX_BYTES } from './diorThumbCore';
import { readStoredImage, toStoredImage, isStoredImage, type StoredImage } from './storedImage';
import { canOverwriteFiles, type ProjectFileHandle } from './projectFile';
import { platform } from '../platform';

// Gallery «Recientes» (v3.27.0): the last MAX_RECENTS .dior opened or saved, by ANY path (gallery, «Abrir archivo…»,
// drop, OS launch, save, save as), in IndexedDB ('diorame-gallery' / 'kv', key 'recents'). One array, newest first.
// `handle` only where the File System Access API gave one (Chromium desktop): with it the card reopens the file;
// without it (iPad, downloads) the card is a reminder and the picker opens to choose it again.
// Since v3.31.42 the thumbnail is stored as bytes (utils/storedImage.ts), never as a Blob: Safari mixed up the Blobs of a
// list rewritten on every open and save, and every card on the iPad showed the drawing opened last. In memory it is a Blob.
// Since v3.31.61 the list exists only where a card reopens its file by itself (recentsAvailable): see below.

export type RecentEntry = {
	id: string;
	name: string;
	size: number;
	lastModified: number;
	lastOpened: number;
	thumb: Blob | null;
	handle?: ProjectFileHandle;
	projectId?: string;
};

export type RecentInput = {
	name: string;
	size: number;
	lastModified: number;
	handle?: ProjectFileHandle | null;
	thumbDataUrl?: unknown;
	projectId?: string;
	/** the file itself, to render a thumbnail when it carries none */
	file?: File;
};

export const MAX_RECENTS = 24;
const kv = createStore('diorame-gallery', 'kv');
const KEY = 'recents';

let cache: RecentEntry[] | null = null;
let chain: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

export function subscribeRecents(cb: () => void): () => void {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

/**
 * What IndexedDB holds per entry: the thumbnail as bytes (a Blob in lists written before v3.31.42) and the file as the
 * platform keeps it (the browser's own handle on the web).
 */
type StoredEntry = Omit<RecentEntry, 'thumb' | 'handle'> & { thumb: StoredImage | Blob | null; handle?: unknown };

const stored = new WeakMap<Blob, Promise<StoredImage>>();
const storedOf = (blob: Blob) => { let p = stored.get(blob); if (!p) { p = toStoredImage(blob); stored.set(blob, p); } return p; };

async function persist(list: RecentEntry[]): Promise<void> {
	const out: StoredEntry[] = await Promise.all(list.map(async e => ({
		...e,
		thumb: e.thumb ? await storedOf(e.thumb) : null,
		...(e.handle ? { handle: platform.files.toStored(e.handle) } : {}),
	})));
	await set(KEY, out, kv);
}

async function read(): Promise<RecentEntry[]> {
	if (cache) return cache;
	const raw = (await get<StoredEntry[]>(KEY, kv).catch(() => undefined)) ?? [];
	cache = await Promise.all(raw.map(async ({ handle: kept, ...e }) => {
		// A file the platform can no longer reach leaves a card without one: it opens the picker, like any other.
		const handle = kept ? await platform.files.fromStored<ProjectFileHandle>(kept).catch(() => null) : null;
		return { ...e, thumb: await readStoredImage(e.thumb), ...(handle ? { handle } : {}) };
	}));
	// A list from before v3.31.42: rewritten once with bytes, so Safari's files for those Blobs go away.
	if (raw.some(e => e.thumb && !isStoredImage(e.thumb))) await persist(cache).catch(err => console.warn('[gallery] recents not migrated:', err));
	return cache;
}

async function write(next: RecentEntry[]): Promise<void> {
	cache = next;
	listeners.forEach(cb => cb());
	await persist(next).catch(err => console.warn('[gallery] recents not saved:', err));
}

// Mutations one after another: two quick loads never lose an entry.
function serial<T>(fn: () => Promise<T>): Promise<T> {
	const p = chain.then(fn, fn);
	chain = p.catch(() => {});
	return p;
}

export const listRecents = (): Promise<RecentEntry[]> => serial(read);

// «Recientes» only where a card can reopen its file by itself (v3.31.61): the File System Access API (Chrome or Edge;
// on a computer, and in Chrome for Android since 132). Elsewhere (iPad, iPhone, Safari, Firefox) a card only sent the
// user to Files to pick the drawing blind, and on the iPad Safari showed the thumbnail of another drawing again after v3.31.42. There nothing is recorded,
// the welcome has no row and the gallery no tab; the list an older version left is deleted (dropRecents). The callers
// decide (useSaveLoad, GalleryPanel, WelcomeModalV2); this module stays a plain store, which is what the tests use.
export const recentsAvailable = (): boolean => typeof window !== 'undefined' && canOverwriteFiles();

/** Deletes the whole list and forgets any thumbnail still waiting to be rendered. */
export function dropRecents(): Promise<void> {
	pendingThumbs.clear();
	return serial(async () => { cache = []; await del(KEY, kv).catch(err => console.warn('[gallery] recents not deleted:', err)); });
}

type Sameable = { isSameEntry?(o: unknown): Promise<boolean> };
export async function sameFile(a: ProjectFileHandle | undefined | null, b: ProjectFileHandle | undefined | null): Promise<boolean> {
	if (!a || !b) return false;
	const fn = (a as unknown as Sameable).isSameEntry;
	if (typeof fn !== 'function') return a === b;
	try { return await fn.call(a, b); } catch { return false; }
}

async function findSame(list: RecentEntry[], input: RecentInput): Promise<number> {
	for (let i = 0; i < list.length; i++) {
		const e = list[i];
		if (input.handle) { if (await sameFile(e.handle, input.handle)) return i; continue; }
		if (e.handle) continue;
		// Without handles: the same drawing (downloads of one project carry its date in the name) or the same name.
		if (input.projectId && e.projectId ? e.projectId === input.projectId : e.name === input.name) return i;
	}
	return -1;
}

export function recordRecent(input: RecentInput): Promise<void> {
	return serial(async () => {
		const list = [...await read()];
		const at = await findSame(list, input);
		const prev = at >= 0 ? list.splice(at, 1)[0] : null;
		const entry: RecentEntry = {
			id: prev?.id ?? crypto.randomUUID(),
			name: input.name,
			size: input.size,
			lastModified: input.lastModified,
			lastOpened: Date.now(),
			thumb: dataUrlToBlob(input.thumbDataUrl) ?? prev?.thumb ?? null,
			...(input.handle ? { handle: input.handle } : {}),
			...(input.projectId ? { projectId: input.projectId } : {}),
		};
		await write([entry, ...list].slice(0, MAX_RECENTS));
		// A file without an embedded thumbnail (saved before v3.21.0): rendered later (renderPendingRecentThumbs).
		if (!entry.thumb && input.file) { pendingThumbs.set(entry.id, input.file); armQuietRender(); }
	});
}

// Rendering that thumbnail holds the main thread (~0.45 s for a 21 MB drawing: the app's own renderer measuring every
// layer). Until v3.27.3 it ran half a second after the drawing opened, under the first stroke. Now it waits for a moment
// when nobody is drawing: the recents are on screen (gallery, welcome), the tab goes to the background, or QUIET_MS pass
// with no pointer, key or wheel.
const pendingThumbs = new Map<string, File>();
export const QUIET_MS = 5000;
let quietTimer: ReturnType<typeof setTimeout> | null = null;
let quietArmed = false;

// That queue lives in memory: a reload before the quiet moment (a new version, the app closed) used to leave the card
// blank for good. Since v3.31.42 a recent still without a thumbnail is rendered from its file on disk when the recents
// are shown, where the browser still lets the app read it (a handle with permission; never asks). Once per session.
const triedFromDisk = new Set<string>();

function renderInto(id: string, getFile: () => Promise<File>): Promise<void> {
	return getFile()
		.then(file => file.size <= GALLERY_MAX_BYTES ? renderDiorThumb(file) : null)
		.then(blob => { if (blob) return serial(async () => {
			const cur = await read();
			if (cur.some(e => e.id === id && !e.thumb)) await write(cur.map(e => e.id === id ? { ...e, thumb: blob } : e));
		}); })
		.catch(() => {});
}

export function renderPendingRecentThumbs(): Promise<void> {
	if (quietTimer) { clearTimeout(quietTimer); quietTimer = null; }
	const jobs = [...pendingThumbs];
	pendingThumbs.clear();
	const done = jobs.map(([id, file]) => renderInto(id, () => Promise.resolve(file)));
	const queued = new Set(jobs.map(([id]) => id));
	const fromDisk = listRecents().then(list => Promise.all(list
		.filter(e => !e.thumb && e.handle && !queued.has(e.id) && !triedFromDisk.has(e.id))
		.map(e => { triedFromDisk.add(e.id); return renderInto(e.id, () => e.handle!.getFile()); })));
	return Promise.all([...done, fromDisk]).then(() => {});
}

function armQuietRender(): void {
	if (typeof window === 'undefined') return;
	const restart = () => {
		if (quietTimer) clearTimeout(quietTimer);
		quietTimer = pendingThumbs.size ? setTimeout(renderPendingRecentThumbs, QUIET_MS) : null;
	};
	if (!quietArmed) {
		quietArmed = true;
		for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const) window.addEventListener(type, () => { if (quietTimer) restart(); }, { capture: true, passive: true });
		document.addEventListener('visibilitychange', () => { if (document.hidden && pendingThumbs.size) renderPendingRecentThumbs(); });
	}
	restart();
}

/** The recents that are this file on disk (before a rename or a discard moves it: their handles go stale). */
export async function recentIdsFor(handle: ProjectFileHandle): Promise<string[]> {
	const list = await listRecents();
	const ids: string[] = [];
	for (const e of list) if (await sameFile(e.handle, handle)) ids.push(e.id);
	return ids;
}

/** After a rename: those recents point at the file under its new name. */
export function renameRecents(ids: readonly string[], handle: ProjectFileHandle, name: string): Promise<void> {
	if (!ids.length) return Promise.resolve();
	return serial(async () => { await write((await read()).map(e => ids.includes(e.id) ? { ...e, handle, name } : e)); });
}

export function removeRecent(ids: readonly string[]): Promise<void> {
	return serial(async () => { await write((await read()).filter(e => !ids.includes(e.id))); });
}
