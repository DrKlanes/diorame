import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner@2.0.3';
import { useTranslation } from '../../../i18n';
import { isAbortError } from '../../../utils/projectFile';
import {
	canPickFolder, pickFolder, savedFolder, folderPermission, walkFolder, entriesFromFiles,
	type DirHandle, type FolderEntry,
} from '../../../utils/galleryFolder';

// The «Carpeta» tab's state (gallery, v3.27.0). Kept between openings of the panel for the session: the cards are there
// at once and the walk refreshes them behind.
export type FolderStatus = 'idle' | 'prompt' | 'loading' | 'ready';
export type FolderState = { status: FolderStatus; dir: DirHandle | null; name: string; entries: FolderEntry[]; readOnly: boolean };

let kept: FolderState = { status: 'idle', dir: null, name: '', entries: [], readOnly: false };

export function useGalleryFolder(open: boolean) {
	const { t } = useTranslation();
	const [state, setStateRaw] = useState<FolderState>(kept);
	const setState = useCallback((next: FolderState) => { kept = next; setStateRaw(next); }, []);
	const stateRef = useRef(state);
	stateRef.current = state;
	const inputRef = useRef<HTMLInputElement>(null);

	const load = useCallback(async (dir: DirHandle) => {
		const prev = stateRef.current;
		const same = prev.dir === dir && prev.entries.length > 0;
		setState({ status: same ? 'ready' : 'loading', dir, name: dir.name, entries: same ? prev.entries : [], readOnly: false });
		try {
			const entries = await walkFolder(dir);
			setState({ status: 'ready', dir, name: dir.name, entries, readOnly: false });
		} catch (err) {
			console.warn('[gallery] folder walk failed:', err);
			toast.error(t('gallery.toast.folderReadError'), { description: t('common.pleaseRetry') });
			setState({ status: 'prompt', dir, name: dir.name, entries: [], readOnly: false });
		}
	}, [setState, t]);

	// On every opening: the remembered folder, if its permission is still there; otherwise «Volver a abrir».
	useEffect(() => {
		if (!open || !canPickFolder() || stateRef.current.readOnly) return;
		let live = true;
		(async () => {
			const dir = stateRef.current.dir ?? await savedFolder();
			if (!live || !dir) return;
			const perm = await folderPermission(dir).catch((): PermissionState => 'prompt');
			if (!live) return;
			if (perm === 'granted') void load(dir);
			else setState({ status: 'prompt', dir, name: dir.name, entries: [], readOnly: false });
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

	const refresh = useCallback(() => { const dir = stateRef.current.dir; if (dir && !stateRef.current.readOnly) void load(dir); }, [load]);

	const onReadOnlyFiles = useCallback((files: FileList | null) => {
		if (!files || files.length === 0) return;
		const { folder, entries } = entriesFromFiles(Array.from(files));
		setState({ status: 'ready', dir: null, name: folder, entries, readOnly: true });
	}, [setState]);

	return { folder: state, choose, reopen, refresh, ensureFolder, inputRef, onReadOnlyFiles };
}
