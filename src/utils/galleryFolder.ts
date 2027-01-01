import { createStore, get, set } from 'idb-keyval';
import type { ProjectFileHandle } from './projectFile';

// Gallery «Carpeta» (Chromium desktop): a folder of .dior chosen once with showDirectoryPicker (readwrite),
// its handle kept in IndexedDB ('diorame-gallery' / 'kv', key 'folder'). On a later visit the permission is 'prompt'
// again and only a user gesture can ask for it (requestPermission). File operations ported from the local viewer v3:
// a rename never overwrites, a discard never deletes (it moves into a subfolder the walk skips).

export type DirHandle = {
	kind: 'directory';
	name: string;
	entries(): AsyncIterable<[string, { kind: 'file' | 'directory' } & Record<string, unknown>]>;
	getFileHandle(name: string, o?: { create?: boolean }): Promise<ProjectFileHandle>;
	getDirectoryHandle(name: string, o?: { create?: boolean }): Promise<DirHandle>;
	removeEntry(name: string): Promise<void>;
	queryPermission?(d: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
	requestPermission?(d: { mode: 'read' | 'readwrite' }): Promise<PermissionState>;
	resolve?(h: ProjectFileHandle): Promise<string[] | null>;
};

type Movable = ProjectFileHandle & { move?: (...args: unknown[]) => Promise<void> };

export type FolderEntry = {
	name: string;
	/** path from the chosen folder, with the file name */
	path: string;
	/** subfolder ('' at the root) */
	sub: string;
	size: number;
	lastModified: number;
	handle?: ProjectFileHandle;
	parent?: DirHandle;
	/** read-only folder (webkitdirectory): the file itself */
	file?: File;
};

/** A folder inside the chosen one. `dir` is missing in a read-only folder, that is only a list of files. */
export type SubFolder = { name: string; /** From the chosen folder. */ path: string; dir?: DirHandle };
/** What there is in one folder, and nothing of what there is further in. */
export type FolderLevel = { entries: FolderEntry[]; subs: SubFolder[] };

const kv = createStore('diorame-gallery', 'kv');
const FOLDER_KEY = 'folder';
/** Both languages' discard folders are skipped by the walk; a discard creates the one of the current language. Written here
 *  because only one language is sure to be loaded; tests/languageFiles.test.ts holds them to `gallery.discardFolder`. */
export const DISCARD_NAMES: readonly string[] = ['_descartados', '_discarded'];
export const DIOR_FILE = /\.dior(\.json)?$/i;

type PickerWindow = Window & { showDirectoryPicker?: (o: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<DirHandle> };

export const canPickFolder = () => typeof (window as PickerWindow).showDirectoryPicker === 'function';

export async function pickFolder(): Promise<DirHandle> {
	const dir = await (window as PickerWindow).showDirectoryPicker!({ id: 'diorame-galeria', mode: 'readwrite' });
	await set(FOLDER_KEY, dir, kv).catch(err => console.warn('[gallery] folder not remembered:', err));
	return dir;
}

export const savedFolder = async (): Promise<DirHandle | null> => (await get<DirHandle>(FOLDER_KEY, kv).catch(() => undefined)) ?? null;

/** 'granted' | 'prompt' | 'denied'. With `ask`, inside a user gesture: asks for it. */
export async function folderPermission(dir: DirHandle, ask = false): Promise<PermissionState> {
	if (!dir.queryPermission) return 'granted';
	const now = await dir.queryPermission({ mode: 'readwrite' });
	if (now === 'granted' || !ask || !dir.requestPermission) return now;
	return dir.requestPermission({ mode: 'readwrite' });
}

async function walk(dir: DirHandle, prefix: string, out: FolderEntry[]): Promise<void> {
	for await (const [name, h] of dir.entries()) {
		if (h.kind === 'directory') {
			if (!DISCARD_NAMES.includes(name)) await walk(h as unknown as DirHandle, `${prefix}${name}/`, out);
		} else if (DIOR_FILE.test(name)) {
			const handle = h as unknown as ProjectFileHandle;
			try {
				const f = await handle.getFile();
				out.push({ name, path: prefix + name, sub: prefix.replace(/\/$/, ''), size: f.size, lastModified: f.lastModified, handle, parent: dir });
			} catch { /* gone between the listing and the read */ }
		}
	}
}

export async function walkFolder(dir: DirHandle): Promise<FolderEntry[]> {
	const out: FolderEntry[] = [];
	await walk(dir, '', out);
	return out;
}

const byName = (a: SubFolder, b: SubFolder) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
/** How many names are looked at before taking a subfolder for one with drawings: shown with none is better than hidden with some. */
const LOOKS = 400;

/** Whether there is a drawing in it, or further in: only names, up to the first one. No file is read. */
async function hasDrawings(dir: DirHandle, left = { looks: LOOKS }): Promise<boolean> {
	const further: DirHandle[] = [];
	for await (const [name, h] of dir.entries()) {
		if (h.kind === 'directory') { if (!DISCARD_NAMES.includes(name)) further.push(h as unknown as DirHandle); } else if (DIOR_FILE.test(name)) return true;
		if (--left.looks < 0) return true;
	}
	for (const d of further) if (await hasDrawings(d, left)) return true;
	return false;
}

/** One folder (the gallery of the new interface): its own drawings, and the folders in it that have some. `path`: where it is, from the chosen one. */
export async function readLevel(dir: DirHandle, path = ''): Promise<FolderLevel> {
	const prefix = path && `${path}/`, files: [string, ProjectFileHandle][] = [], dirs: SubFolder[] = [];
	for await (const [name, h] of dir.entries()) {
		if (h.kind === 'directory') { if (!DISCARD_NAMES.includes(name)) dirs.push({ name, path: prefix + name, dir: h as unknown as DirHandle }); }
		else if (DIOR_FILE.test(name)) files.push([name, h as unknown as ProjectFileHandle]);
	}
	const entries = await Promise.all(files.map(async ([name, handle]): Promise<FolderEntry[]> => {
		try {
			const f = await handle.getFile();
			return [{ name, path: prefix + name, sub: path, size: f.size, lastModified: f.lastModified, handle, parent: dir }];
		} catch { return []; /* gone between the listing and the read */ }
	}));
	const withDrawings = await Promise.all(dirs.map(d => hasDrawings(d.dir!).catch(() => false)));
	return { entries: entries.flat(), subs: dirs.filter((_, i) => withDrawings[i]).sort(byName) };
}

/** The same, of a read-only folder: the browser gave all of its files at once. */
export function levelOf(all: readonly FolderEntry[], path = ''): FolderLevel {
	const prefix = path && `${path}/`, subs = new Map<string, SubFolder>();
	for (const { sub } of all) {
		if (sub === path || !sub.startsWith(prefix)) continue;
		const name = sub.slice(prefix.length).split('/')[0];
		subs.set(name, { name, path: prefix + name });
	}
	return { entries: all.filter(e => e.sub === path), subs: [...subs.values()].sort(byName) };
}

/** Read-only fallback (input webkitdirectory): the files the browser handed over, first path segment = the folder. */
export function entriesFromFiles(files: readonly File[]): { folder: string; entries: FolderEntry[] } {
	let folder = '';
	const entries: FolderEntry[] = [];
	for (const file of files) {
		const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
		const parts = rel.split('/');
		folder ||= parts.length > 1 ? parts[0] : '';
		const inner = parts.length > 1 ? parts.slice(1) : parts;
		if (!DIOR_FILE.test(file.name) || inner.slice(0, -1).some(p => DISCARD_NAMES.includes(p))) continue;
		entries.push({ name: file.name, path: inner.join('/'), sub: inner.slice(0, -1).join('/'), size: file.size, lastModified: file.lastModified, file });
	}
	return { folder, entries };
}

/** A file handle (a recent's) as an entry of `dir`, if it lives inside it: what renaming it needs (its parent). */
export async function entryInFolder(dir: DirHandle, handle: ProjectFileHandle): Promise<FolderEntry | null> {
	const path = await dir.resolve?.(handle);
	if (!path || path.length === 0) return null;
	let parent = dir;
	for (const seg of path.slice(0, -1)) parent = await parent.getDirectoryHandle(seg);
	const f = await handle.getFile();
	const name = path[path.length - 1];
	return { name, path: path.join('/'), sub: path.slice(0, -1).join('/'), size: f.size, lastModified: f.lastModified, handle, parent };
}

async function exists(dir: DirHandle, name: string): Promise<boolean> {
	try { await dir.getFileHandle(name); return true; } catch { return false; }
}

async function copyTo(dest: DirHandle, name: string, file: File): Promise<ProjectFileHandle> {
	const h = await dest.getFileHandle(name, { create: true });
	const w = await h.createWritable();
	await w.write(new Blob([await file.arrayBuffer()]));
	await w.close();
	return h;
}

const extOf = (name: string) => DIOR_FILE.exec(name)?.[0] ?? '.dior';
export const stemOf = (name: string) => name.replace(DIOR_FILE, '');

export type RenameError = 'empty' | 'invalid' | 'exists';

/** What is wrong with a new name typed for a file (without extension: one typed is dropped), or null. */
export function checkStem(raw: string): RenameError | null {
	const stem = stemOf(raw.trim());
	if (!stem) return 'empty';
	if (/[\\/:*?"<>|\u0000-\u001f]/.test(stem)) return 'invalid';
	return null;
}

/** Renames in place. Never overwrites. Returns the file's handle under its new name. */
export async function renameEntry(entry: FolderEntry, raw: string): Promise<ProjectFileHandle> {
	const bad = checkStem(raw);
	if (bad) throw new GalleryOpError(bad);
	const target = stemOf(raw.trim()) + extOf(entry.name);
	if (target === entry.name) return entry.handle!;
	const parent = entry.parent!;
	if (await exists(parent, target)) throw new GalleryOpError('exists');
	const h = entry.handle as Movable;
	if (typeof h.move === 'function') {
		await h.move(target);
		return h;
	}
	const copy = await copyTo(parent, target, await h.getFile());
	await parent.removeEntry(entry.name);
	return copy;
}

/** Moves into the discard subfolder of its own folder, " (2)", " (3)"… if the name is taken there. Never deletes. */
export async function discardEntry(entry: FolderEntry, discardFolder: string): Promise<void> {
	const parent = entry.parent!;
	const dest = await parent.getDirectoryHandle(discardFolder, { create: true });
	const ext = extOf(entry.name);
	const stem = stemOf(entry.name);
	let name = entry.name;
	for (let n = 2; await exists(dest, name); n++) name = `${stem} (${n})${ext}`;
	const h = entry.handle as Movable;
	if (typeof h.move === 'function') {
		await h.move(dest, name);
		return;
	}
	await copyTo(dest, name, await h.getFile());
	await parent.removeEntry(entry.name);
}

export class GalleryOpError extends Error {
	constructor(readonly reason: RenameError) { super(reason); }
}
