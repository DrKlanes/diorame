// The gallery of the new interface, «Carpeta»: one folder at a time (useGalleryFolder.ts). Apart from galleryFolder.ts, which the app opens with.
import { DIOR_FILE, DISCARD_NAMES, type DirHandle, type FolderEntry } from './galleryFolder';
import type { ProjectFileHandle } from './projectFile';

/** A folder inside the chosen one. `dir` is missing in a read-only folder, that is only a list of files. */
export type SubFolder = { name: string; /** From the chosen folder. */ path: string; dir?: DirHandle };
/** What there is in one folder, and nothing of what there is further in. */
export type FolderLevel = { entries: FolderEntry[]; subs: SubFolder[] };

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
