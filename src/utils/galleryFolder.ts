import { createStore, get, set, del } from 'idb-keyval';
import { en } from '../i18n/dictionaries/en';
import { es } from '../i18n/dictionaries/es';
import type { ProjectFileHandle } from './projectFile';

// Gallery «Carpeta» (v3.27.0, Chromium desktop): a folder of .dior chosen once with showDirectoryPicker (readwrite),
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

const kv = createStore('diorame-gallery', 'kv');
const FOLDER_KEY = 'folder';
/** Both languages' discard folders are skipped by the walk; a discard creates the one of the current language. */
export const DISCARD_NAMES: readonly string[] = [es['gallery.discardFolder'], en['gallery.discardFolder']];
export const DIOR_FILE = /\.dior(\.json)?$/i;

type PickerWindow = Window & { showDirectoryPicker?: (o: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<DirHandle> };

export const canPickFolder = () => typeof (window as PickerWindow).showDirectoryPicker === 'function';

export async function pickFolder(): Promise<DirHandle> {
	const dir = await (window as PickerWindow).showDirectoryPicker!({ id: 'diorame-galeria', mode: 'readwrite' });
	await set(FOLDER_KEY, dir, kv).catch(err => console.warn('[gallery] folder not remembered:', err));
	return dir;
}

export const savedFolder = async (): Promise<DirHandle | null> => (await get<DirHandle>(FOLDER_KEY, kv).catch(() => undefined)) ?? null;
export const forgetFolder = () => del(FOLDER_KEY, kv).catch(() => {});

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
