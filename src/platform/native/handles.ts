// The user's files and folders in the iPad app, in the shape the rest of Diorame already speaks: the objects of the File
// System Access API (utils/projectFile.ts, utils/galleryFolder.ts). Behind each one is a place: the bookmark of something
// the user picked in the system's dialog, and the way down from it when that something is a folder. The bookmark is what
// lets the app reach the file again in a later run (iCloud Drive included), so it is also what IndexedDB keeps: an object
// with methods comes back from IndexedDB without them, and `fromStored` rebuilds it.
// Nothing of Capacitor is imported here: the plugin arrives as `files` (platform/native/platform.ts), a fake in the tests.
import type { ProjectFileHandle } from '../../utils/projectFile';
import type { DirHandle } from '../../utils/galleryFolder';

export type NodeRef = { bookmark: string; rel: string[] };
type Kind = 'file' | 'directory';
export type Facts = { name: string; kind: Kind; size: number; lastModified: number };

/** The Swift plugin (ios/App/App/DioFilesPlugin.swift), as far as files and folders go. */
export type NativeFiles = {
	check(o: { ref: NodeRef }): Promise<Facts & { bookmark?: string }>;
	stat(o: { ref: NodeRef }): Promise<Facts>;
	list(o: { ref: NodeRef }): Promise<{ entries: Facts[] }>;
	child(o: { ref: NodeRef; name: string; kind: Kind; create: boolean }): Promise<unknown>;
	read(o: { ref: NodeRef }): Promise<Facts & { path: string }>;
	release(o: { path: string }): Promise<unknown>;
	beginWrite(): Promise<{ id: string }>;
	appendWrite(o: { id: string; data: string }): Promise<unknown>;
	commitWrite(o: { id: string; ref: NodeRef }): Promise<unknown>;
	abortWrite(o: { id: string }): Promise<unknown>;
	move(o: { ref: NodeRef; name: string; toDir?: NodeRef }): Promise<{ bookmark?: string }>;
	relative(o: { dir: NodeRef; file: NodeRef }): Promise<{ path?: string[] }>;
	same(o: { a: NodeRef; b: NodeRef }): Promise<{ same: boolean }>;
};

/** The plugin, and the address the page fetches a file of the app's own from. */
export type Files = { native: NativeFiles; urlOf(path: string): string };

type Place = { ref: NodeRef; name: string };
const places = new WeakMap<object, { kind: Kind; place: Place }>();
const placeOf = (handle: unknown) => (typeof handle === 'object' && handle !== null ? places.get(handle) : undefined);

/** Where a handle made here points, for the plugin calls that take one (the save dialog's starting folder). */
export const refOf = (handle: unknown): NodeRef | undefined => placeOf(handle)?.place.ref;

// A drawing can be 150 MB: it never crosses the bridge whole. Written in pieces of 1.5 MB (2 MB once in base64).
const PIECE = 1_572_864;

function base64(bytes: Uint8Array): string {
	let text = '';
	for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
	return btoa(text);
}

/** Adds `data` to a write in progress. A piece that fails drops the whole write: nothing half-written is left behind. */
export async function appendTo(files: Files, id: string, data: Blob): Promise<void> {
	try {
		for (let from = 0; from < data.size; from += PIECE) {
			const piece = new Uint8Array(await data.slice(from, from + PIECE).arrayBuffer());
			await files.native.appendWrite({ id, data: base64(piece) });
		}
	} catch (err) {
		void files.native.abortWrite({ id }).catch(() => {});
		throw err;
	}
}

export function fileHandle(files: Files, ref: NodeRef, name: string): ProjectFileHandle {
	const place: Place = { ref, name };
	const handle = {
		kind: 'file' as const,
		get name() { return place.name; },
		// The plugin leaves a copy where the page can fetch it, and the page lets go of it as soon as it has the bytes.
		async getFile(): Promise<File> {
			const got = await files.native.read({ ref: place.ref });
			try {
				const res = await fetch(files.urlOf(got.path));
				if (!res.ok) throw new Error(`read failed (${res.status})`);
				return new File([await res.blob()], place.name, { lastModified: got.lastModified });
			} finally {
				void files.native.release({ path: got.path }).catch(() => {});
			}
		},
		/** Size and date without reading the file (a folder's listing asks every file for them). */
		stat: () => files.native.stat({ ref: place.ref }),
		// To a file of the app's own, piece by piece; only `close` puts it in the place of the user's file.
		async createWritable() {
			const { id } = await files.native.beginWrite();
			return {
				write: (data: Blob) => appendTo(files, id, data),
				close: async () => { await files.native.commitWrite({ id, ref: place.ref }); },
			};
		},
		async isSameEntry(other: unknown): Promise<boolean> {
			const o = placeOf(other);
			if (!o || o.kind !== 'file') return false;
			if (o.place === place) return true;
			return (await files.native.same({ a: place.ref, b: o.place.ref })).same;
		},
		/** `move(name)`: a new name in its folder. `move(folder, name)`: into another folder. Never over another file. */
		async move(to: unknown, as?: unknown): Promise<void> {
			const folder = typeof to === 'string' ? undefined : placeOf(to);
			if (typeof to !== 'string' && folder?.kind !== 'directory') throw new TypeError('move: not a folder');
			const next = typeof to === 'string' ? to : typeof as === 'string' ? as : place.name;
			const moved = await files.native.move({ ref: place.ref, name: next, ...(folder ? { toDir: folder.place.ref } : {}) });
			const { bookmark, rel } = place.ref;
			if (folder) place.ref = { bookmark: folder.place.ref.bookmark, rel: [...folder.place.ref.rel, next] };
			else if (rel.length > 0) place.ref = { bookmark, rel: [...rel.slice(0, -1), next] };
			else place.ref = { bookmark: moved.bookmark ?? bookmark, rel: [] };
			place.name = next;
		},
	};
	places.set(handle, { kind: 'file', place });
	return handle;
}

export function dirHandle(files: Files, ref: NodeRef, name: string): DirHandle {
	const place: Place = { ref, name };
	const under = (child: string): NodeRef => ({ bookmark: ref.bookmark, rel: [...ref.rel, child] });
	const handle: DirHandle = {
		kind: 'directory',
		name,
		async *entries() {
			const { entries } = await files.native.list({ ref });
			for (const e of entries) {
				const child = e.kind === 'directory' ? dirHandle(files, under(e.name), e.name) : fileHandle(files, under(e.name), e.name);
				yield [e.name, child as unknown as { kind: Kind } & Record<string, unknown>];
			}
		},
		async getFileHandle(child, o) {
			await files.native.child({ ref, name: child, kind: 'file', create: o?.create === true });
			return fileHandle(files, under(child), child);
		},
		async getDirectoryHandle(child, o) {
			await files.native.child({ ref, name: child, kind: 'directory', create: o?.create === true });
			return dirHandle(files, under(child), child);
		},
		// The app never deletes a file of the user's (a discard is a move), and the plugin cannot.
		removeEntry: () => Promise.reject(new Error('removeEntry: not in the iPad app')),
		async resolve(file) {
			const inside = placeOf(file);
			if (!inside) return null;
			const { path } = await files.native.relative({ dir: ref, file: inside.place.ref });
			if (!path || path.length === 0) return null;
			// From here on the file is reached through the folder: a file picked alone can be written but not renamed
			// (the system gives the app that file, not its folder); one inside a folder the app was given can.
			inside.place.ref = { bookmark: ref.bookmark, rel: [...ref.rel, ...path] };
			return path;
		},
	};
	places.set(handle, { kind: 'directory', place });
	return handle;
}

/** What IndexedDB keeps of a file or folder: where it is, in plain data. */
export type StoredNode = { diorame: 'ipad-place'; kind: Kind; name: string; bookmark: string; rel: string[] };

export function toStored(handle: unknown): StoredNode | undefined {
	const at = placeOf(handle);
	return at && { diorame: 'ipad-place', kind: at.kind, name: at.place.name, bookmark: at.place.ref.bookmark, rel: [...at.place.ref.rel] };
}

const isStored = (v: unknown): v is StoredNode => {
	const s = v as Partial<StoredNode> | null;
	return typeof s === 'object' && s !== null && s.diorame === 'ipad-place' && (s.kind === 'file' || s.kind === 'directory')
		&& typeof s.name === 'string' && typeof s.bookmark === 'string' && s.bookmark.length > 0
		&& Array.isArray(s.rel) && s.rel.every(part => typeof part === 'string');
};

/**
 * The file or folder back from what IndexedDB kept, with its methods, if the system still lets the app reach it: under
 * the name it has today, and with a newer bookmark when the system hands one. null when it is gone, was put somewhere
 * the app can no longer see, or what was kept is not a place (a browser's handle from another build, anything else).
 */
export async function fromStored(files: Files, stored: unknown): Promise<ProjectFileHandle | DirHandle | null> {
	if (!isStored(stored)) return null;
	try {
		const now = await files.native.check({ ref: { bookmark: stored.bookmark, rel: stored.rel } });
		if (now.kind !== stored.kind) return null;
		const ref: NodeRef = { bookmark: now.bookmark ?? stored.bookmark, rel: [...stored.rel] };
		return stored.kind === 'directory' ? dirHandle(files, ref, now.name) : fileHandle(files, ref, now.name);
	} catch {
		return null;
	}
}
