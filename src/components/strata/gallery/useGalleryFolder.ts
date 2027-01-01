import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '../../../i18n';
import { isAbortError } from '../../../utils/projectFile';
import {
	canPickFolder, pickFolder, savedFolder, folderPermission, walkFolder, entriesFromFiles,
	type DirHandle, type FolderEntry,
} from '../../../utils/galleryFolder';
import { levelOf, readLevel, type FolderLevel, type SubFolder } from '../../../utils/galleryLevel';

// The «Carpeta» tab's state (gallery). Kept between openings of the panel for the session: the cards are there
// at once and the walk refreshes them behind. `byFolder` (the new interface): one folder at a time, its own drawings and the folders in it,
// that are not read until they are entered; without it, the drawings of all of them together.
export type FolderStatus = 'idle' | 'prompt' | 'loading' | 'ready';
export type FolderState = { status: FolderStatus; dir: DirHandle | null; name: string; entries: FolderEntry[]; readOnly: boolean; subs: SubFolder[]; /** From the chosen folder, that is not in it, down to the one that is seen. */ trail: SubFolder[] };

const NOWHERE = { entries: [], readOnly: false, subs: [], trail: [] };
let kept: FolderState = { status: 'idle', dir: null, name: '', ...NOWHERE };
/** The folders seen this session, by their path, and every file of a read-only one. */
const levels = new Map<string, FolderLevel>();
let all: FolderEntry[] = [];
const pathOf = (trail: readonly SubFolder[]) => trail[trail.length - 1]?.path ?? '';

export function useGalleryFolder(open: boolean, byFolder = false) {
	const { t } = useTranslation();
	const [state, setStateRaw] = useState<FolderState>(kept);
	const setState = useCallback((next: FolderState) => { kept = next; setStateRaw(next); }, []);
	const stateRef = useRef(state);
	stateRef.current = state;
	const inputRef = useRef<HTMLInputElement>(null);

	/** The last one asked for: going in and out faster than a folder is read, only that one is shown. */
	const asked = useRef(0);
	const load = useCallback(async (dir: DirHandle, trail: SubFolder[] = []): Promise<void> => {
		const prev = stateRef.current, n = ++asked.current, path = pathOf(trail);
		if (prev.dir !== dir) levels.clear();
		const known = byFolder ? levels.get(path) : prev.dir === dir && prev.entries.length > 0 ? prev : undefined;
		const at = { dir, name: dir.name, readOnly: false, trail };
		setState({ ...at, status: known ? 'ready' : 'loading', entries: known?.entries ?? [], subs: known?.subs ?? [] });
		try {
			const level = byFolder ? await readLevel(trail[trail.length - 1]?.dir ?? dir, path) : { entries: await walkFolder(dir), subs: [] };
			if (n !== asked.current) return;
			levels.set(path, level);
			setState({ ...at, status: 'ready', ...level });
		} catch (err) {
			if (n !== asked.current) return;
			console.warn('[gallery] folder walk failed:', err);
			toast.error(t('gallery.toast.folderReadError'), { description: t('common.pleaseRetry') });
			// Gone, or moved: the chosen one is still there.
			if (trail.length) { levels.delete(path); return load(dir); }
			setState({ status: 'prompt', dir, name: dir.name, ...NOWHERE });
		}
	}, [byFolder, setState, t]);

	/** To a folder inside the chosen one, or back to it. */
	const goTo = useCallback((trail: SubFolder[]) => {
		const now = stateRef.current;
		if (now.readOnly) setState({ ...now, ...levelOf(all, pathOf(trail)), trail });
		else if (now.dir) void load(now.dir, trail);
	}, [load, setState]);

	// On every opening: the remembered folder, if its permission is still there; otherwise «Volver a abrir».
	useEffect(() => {
		// Once it is closed, so that the next time begins by the chosen one.
		if (!open && stateRef.current.trail.length) { asked.current++; setState({ ...stateRef.current, status: 'ready', ...(stateRef.current.readOnly ? levelOf(all) : levels.get('') ?? NOWHERE), trail: [] }); }
		if (!open || !canPickFolder() || stateRef.current.readOnly) return;
		let live = true;
		(async () => {
			const dir = stateRef.current.dir ?? await savedFolder();
			if (!live || !dir) return;
			const perm = await folderPermission(dir).catch((): PermissionState => 'prompt');
			if (!live) return;
			if (perm === 'granted') void load(dir);
			else setState({ status: 'prompt', dir, name: dir.name, ...NOWHERE });
		})();
		return () => { live = false; };
	}, [open, load, setState]);

	// Inside the click: the system dialog needs the gesture.
	const choose = useCallback(() => {
		pickFolder().then(load).catch(err => {
			if (isAbortError(err)) return;
			console.warn('[gallery] folder picker failed, read-only fallback:', err);
			toast.warning(t('gallery.toast.readOnlyTitle'), { description: t('gallery.toast.readOnlyDesc') });
			inputRef.current?.click();
		});
	}, [load, t]);

	const reopen = useCallback(() => {
		const dir = stateRef.current.dir;
		if (!dir) return;
		folderPermission(dir, true)
			.then(perm => { if (perm === 'granted') void load(dir); })
			.catch(err => console.warn('[gallery] permission request failed:', err));
	}, [load]);

	// Renaming a recent needs the folder it lives in, with write access: asked inside the menu click (the gesture).
	const ensureFolder = useCallback(async (): Promise<DirHandle | null> => {
		const cur = stateRef.current;
		if (cur.readOnly) return null;
		const dir = cur.dir ?? await savedFolder();
		if (!dir || await folderPermission(dir, true) !== 'granted') return null;
		if (stateRef.current.status !== 'ready') void load(dir);
		return dir;
	}, [load]);

	const refresh = useCallback(() => { const dir = stateRef.current.dir; if (dir && !stateRef.current.readOnly) void load(dir, stateRef.current.trail); }, [load]);

	const onReadOnlyFiles = useCallback((files: FileList | null) => {
		if (!files || files.length === 0) return;
		const { folder, entries } = entriesFromFiles(Array.from(files));
		all = entries;
		setState({ status: 'ready', dir: null, name: folder, readOnly: true, trail: [], ...(byFolder ? levelOf(entries) : { entries, subs: [] }) });
	}, [byFolder, setState]);

	return { folder: state, choose, reopen, refresh, goTo, ensureFolder, inputRef, onReadOnlyFiles };
}
