import { createStore, get, set } from 'idb-keyval';
import { dataUrlToBlob } from './dataUrl';
import { renderDiorThumb } from './galleryThumbs';
import type { ProjectFileHandle } from './projectFile';

// Gallery «Recientes» (v3.27.0): the last MAX_RECENTS .dior opened or saved, by ANY path (gallery, «Abrir archivo…»,
// drop, OS launch, save, save as), in IndexedDB ('diorame-gallery' / 'kv', key 'recents'). One array, newest first.
// `handle` only where the File System Access API gave one (Chromium desktop): with it the card reopens the file;
// without it (iPad, downloads) the card is a reminder and the picker opens to choose it again.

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

async function read(): Promise<RecentEntry[]> {
	if (!cache) cache = (await get<RecentEntry[]>(KEY, kv).catch(() => undefined)) ?? [];
	return cache;
}

async function write(next: RecentEntry[]): Promise<void> {
	cache = next;
	listeners.forEach(cb => cb());
	await set(KEY, next, kv).catch(err => console.warn('[gallery] recents not saved:', err));
}

// Mutations one after another: two quick loads never lose an entry.
function serial<T>(fn: () => Promise<T>): Promise<T> {
	const p = chain.then(fn, fn);
	chain = p.catch(() => {});
	return p;
}

export const listRecents = (): Promise<RecentEntry[]> => serial(read);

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

export function renderPendingRecentThumbs(): void {
	if (quietTimer) { clearTimeout(quietTimer); quietTimer = null; }
	const jobs = [...pendingThumbs];
	pendingThumbs.clear();
	for (const [id, file] of jobs) {
		renderDiorThumb(file)
			.then(blob => blob && serial(async () => {
				const cur = await read();
				if (cur.some(e => e.id === id)) await write(cur.map(e => e.id === id ? { ...e, thumb: blob } : e));
			}))
			.catch(() => {});
	}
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
