import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';
import { useSaveLoad } from '../../../hooks/useSaveLoad';
import { setGalleryOpen, useGalleryOpen, useOpenedFiles, addOpenedFiles } from '../../../hooks/useGalleryOpen';
import { diorAccept } from '../../../utils/appleTouch';
import { getProjectFileLink } from '../../../utils/projectFile';
import { toast } from 'sonner';
import { canPickFolder, entryInFolder, type FolderEntry } from '../../../utils/galleryFolder';
import type { SubFolder } from '../../../utils/galleryLevel';
import { listRecents, subscribeRecents, renderPendingRecentThumbs, sameFile, recentsAvailable, dropRecents, type RecentEntry } from '../../../utils/galleryRecents';
import { pruneThumbCacheWhenIdle } from '../../../utils/galleryThumbs';
import { fromRecent, fromEntry, fromFile, filterAndSort, isNamed, type GalleryItem, type GallerySort, type GalleryTab } from './galleryItems';
import { useGalleryFolder } from './useGalleryFolder';
import { useGalleryActions } from './useGalleryActions';
import { useRecentPicker } from './useRecentPicker';

// What the gallery is and does, whichever interface shows it (GalleryPanel.tsx, newui/home/Gallery.tsx). Tabs: Recientes (IndexedDB;
// only where a card reopens its file, recentsAvailable) and Carpeta (File System Access, Chromium desktop) or Abiertos (the files
// chosen this session, where there is no folder picker). Capabilities by feature detection, never by user agent.
// Data: utils/gallery*.ts; thumbnails in a worker.

const WITH_RECENTS = recentsAvailable();

export type CardMenuOption = { label: string; onSelect: () => void; disabled?: boolean };
export type GalleryState = ReturnType<typeof useGallery>;

const nothing = () => {};

/** `isNew` (the new interface): the folder tab goes folder by folder, and the gallery stays until the drawing has been read. */
export function useGallery(isNew = false) {
	const open = useGalleryOpen();
	const { t, language } = useTranslation();
	const { state, dispatch } = useStrata();
	const { handleLoadProject, triggerFileSelect, fileInputRef } = useSaveLoad();
	const secondTab = canPickFolder() ? 'folder' : 'opened';

	const [tab, setTab] = useState<GalleryTab>(WITH_RECENTS ? 'recent' : secondTab);
	const [query, setQuery] = useState('');
	const [sort, setSort] = useState<GallerySort>('new');
	const [recents, setRecents] = useState<RecentEntry[] | null>(null);
	const { files: opened, launch } = useOpenedFiles();
	const seenLaunch = useRef(0);
	const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
	const [selectMode, setSelectMode] = useState(false);
	const [renaming, setRenaming] = useState<string | null>(null);
	const [openKeys, setOpenKeys] = useState<ReadonlySet<string>>(new Set());
	const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);
	const renamingRef = useRef(renaming);
	renamingRef.current = renaming;
	const openedInputRef = useRef<HTMLInputElement>(null);
	const { folder, choose, reopen, refresh, ensureFolder, inputRef: dirInputRef, goTo, onReadOnlyFiles } = useGalleryFolder(open, isNew);
	/** Recents being renamed: the file as an entry of the chosen folder (its parent), found when «Renombrar» was chosen. */
	const recentEntries = useRef(new Map<string, FolderEntry>());

	// A load from the gallery while the welcome waits behind it (hidden, App.tsx) closes the welcome too, like a drop or an
	// OS launch: toggled, so the pending autosave is not deleted. Read when the load lands (after a «Cambios sin guardar»).
	const welcomeRef = useRef(state.isWelcomeModalOpen);
	welcomeRef.current = state.isWelcomeModalOpen;
	const closeWelcome = useCallback(() => { if (welcomeRef.current) dispatch({ type: 'TOGGLE_WELCOME_MODAL' }); }, [dispatch]);

	// Esc and the veil close it, except while a name is being typed.
	const close = useCallback(() => { if (!renamingRef.current) setGalleryOpen(false); }, []);
	const closeNow = useCallback(() => { setRenaming(null); setGalleryOpen(false); }, []);

	const [onPicked, onRead] = isNew ? [nothing, closeNow] : [closeNow, undefined];
	const load = useCallback((file: File, handle?: Parameters<typeof handleLoadProject>[1]) => handleLoadProject(file, handle ?? null, closeWelcome, undefined, onRead), [handleLoadProject, closeWelcome, onRead]);
	const pickFile = useCallback(() => triggerFileSelect(onPicked, closeWelcome, onRead), [triggerFileSelect, onPicked, closeWelcome, onRead]);
	const { pickRecent, inputProps: recentInputProps } = useRecentPicker({ load, onPicked, pickSingle: pickFile });
	const { openItem, rename, discard, forget } = useGalleryActions({ close: onPicked, load, pickAgain: pickRecent, refreshFolder: refresh });

	// Recents while open; on every opening, the first tab: Recientes if there is any, else the folder / the opened files.
	const decided = useRef(false);
	// Without Recientes: the list an older version kept on this device goes, once per page.
	useEffect(() => { if (!WITH_RECENTS) void dropRecents(); }, []);
	useEffect(() => {
		if (!open) {
			decided.current = false;
			setRecents(null); setSelected(new Set()); setSelectMode(false); setRenaming(null); setQuery('');
			return;
		}
		pruneThumbCacheWhenIdle();
		if (!WITH_RECENTS) { setRecents([]); return; }
		renderPendingRecentThumbs();
		let live = true;
		const pull = () => { listRecents().then(r => { if (live) setRecents(r); }); };
		pull();
		const off = subscribeRecents(pull);
		return () => { live = false; off(); };
	}, [open]);
	// Several files launched at once: their tab, with nothing left over from before. Before the effect below,
	// so that a gallery opened by the launch does not move to its usual first tab.
	useEffect(() => {
		if (!open || seenLaunch.current === launch) return;
		seenLaunch.current = launch;
		decided.current = true;
		setTab('opened'); setSelected(new Set()); setSelectMode(false); setRenaming(null); setQuery('');
	}, [open, launch]);
	useEffect(() => {
		if (!open || decided.current || recents === null) return;
		decided.current = true;
		setTab(recents.length ? 'recent' : secondTab);
	}, [open, recents, secondTab]);

	const items = useMemo<GalleryItem[]>(() => (
		tab === 'recent' ? (recents ?? []).map(fromRecent)
			// Of one folder, where each one is goes without saying.
			: tab === 'folder' ? folder.entries.map(e => (isNew ? { ...fromEntry(e), sub: '' } : fromEntry(e)))
			: opened.map(fromFile)
	), [tab, recents, folder.entries, opened, isNew]);
	const shown = useMemo(() => filterAndSort(items, query, sort, language), [items, query, sort, language]);
	const subs = useMemo(() => (tab === 'folder' ? folder.subs.filter(s => isNamed(s.name, query)) : []), [tab, folder.subs, query]);

	// «Abierto»: the file the drawing is linked to (same entry on disk); without a handle, the same drawing (projectId).
	const projectId = state.projectMeta.projectId;
	useEffect(() => {
		if (!open) return;
		let live = true;
		const link = getProjectFileLink(projectId)?.handle ?? null;
		(async () => {
			const keys = new Set<string>();
			for (const it of items) {
				const h = it.handle ?? it.entry?.handle ?? it.recent?.handle;
				const same = h && link ? await sameFile(link, h) : !!it.recent?.projectId && it.recent.projectId === projectId;
				if (same) keys.add(it.key);
			}
			if (live) setOpenKeys(keys);
		})();
		return () => { live = false; };
	}, [open, items, projectId]);

	const changeTab = (next: GalleryTab) => { setTab(next); setSelected(new Set()); setSelectMode(false); setRenaming(null); };
	const walkTo = (trail: SubFolder[]) => { goTo(trail); setSelected(new Set()); setSelectMode(false); setRenaming(null); setQuery(''); scrollRoot?.scrollTo(0, 0); };
	const canSelect = tab === 'recent' || (tab === 'folder' && !folder.readOnly);
	const selecting = canSelect && (selectMode || selected.size > 0);
	const toggle = (key: string) => setSelected(prev => {
		const next = new Set(prev);
		if (next.has(key)) next.delete(key); else next.add(key);
		return next;
	});
	const endSelection = () => { setSelected(new Set()); setSelectMode(false); };
	const chosen = shown.filter(i => selected.has(i.key));
	const bulk = () => {
		if (tab === 'recent') forget(chosen); else void discard(chosen.filter(i => !openKeys.has(i.key)));
		endSelection();
	};

	const menuFor = (item: GalleryItem): CardMenuOption[] => {
		if (item.recent) {
			const forgetIt = { label: t('gallery.menu.removeRecent'), onSelect: () => forget([item]) };
			// Renaming a recent renames the file on disk: only one inside the chosen folder (never overwrites: it needs the parent).
			if (!item.recent.handle || !canPickFolder()) return [forgetIt];
			return [{ label: t('gallery.menu.rename'), onSelect: () => startRecentRename(item), disabled: openKeys.has(item.key) }, forgetIt];
		}
		if (!item.entry?.handle || folder.readOnly) return [];
		const isOpen = openKeys.has(item.key);
		return [
			{ label: t('gallery.menu.rename'), onSelect: () => setRenaming(item.key), disabled: isOpen },
			{ label: t('gallery.menu.discard'), onSelect: () => { void discard([item]); }, disabled: isOpen },
		];
	};

	// Inside the menu click: the folder's write permission is asked in this gesture.
	const startRecentRename = (item: GalleryItem) => {
		const handle = item.recent?.handle;
		if (!handle) return;
		(async () => {
			const dir = await ensureFolder();
			if (!dir) { toast(t('gallery.toast.renameNeedsFolder')); return; }
			const entry = await entryInFolder(dir, handle);
			if (!entry) { toast(t('gallery.toast.renameOutside', { folder: dir.name })); return; }
			recentEntries.current.set(item.key, entry);
			setRenaming(item.key);
		})().catch(err => {
			console.warn('[gallery] recent rename failed:', err);
			toast.error(t('gallery.toast.renameError'), { description: t('gallery.error.missing') });
		});
	};

	const pickOpened = () => openedInputRef.current?.click();
	const onOpenedFiles = (files: FileList | null) => {
		if (!files || files.length === 0) return;
		addOpenedFiles(Array.from(files));
	};

	/** What the card of this drawing is told. */
	const card = (item: GalleryItem) => ({
		isOpen: openKeys.has(item.key),
		selected: selected.has(item.key),
		selecting, canSelect,
		menu: menuFor(item),
		renaming: renaming === item.key,
		onOpen: () => openItem(item),
		onToggleSelect: () => toggle(item.key),
		onRename: (name: string) => {
			setRenaming(null);
			const entry = item.entry ?? recentEntries.current.get(item.key);
			if (entry) void rename(entry, name);
		},
		onRenameCancel: () => setRenaming(null),
	});

	/** Every file picker of the panel: rendered once, inside it. */
	const inputs = (
		<>
			<input ref={fileInputRef} type="file" accept={diorAccept()} style={{ display: 'none' }}
				onChange={e => { const f = e.target.files?.[0]; if (f) { onPicked(); load(f); } }} />
			<input {...recentInputProps} />
			<input ref={openedInputRef} type="file" multiple style={{ display: 'none' }}
				onChange={e => { onOpenedFiles(e.target.files); e.target.value = ''; }} />
			<input ref={dirInputRef} type="file" multiple style={{ display: 'none' }} {...{ webkitdirectory: '' }}
				onChange={e => { onReadOnlyFiles(e.target.files); e.target.value = ''; }} />
		</>
	);

	const withOpened = secondTab === 'folder' && launch > 0;
	const tabs: GalleryTab[] = [...(WITH_RECENTS ? ['recent' as const] : []), secondTab, ...(withOpened ? ['opened' as const] : [])];

	return {
		open, close, tab, tabs, changeTab, withRecent: WITH_RECENTS, secondTab: secondTab as 'folder' | 'opened', withOpened,
		query, setQuery, sort, setSort, recents, items, shown, folder, subs, walkTo, choose, reopen, pickFile, pickOpened,
		scrollRoot, setScrollRoot, card, inputs,
		selected, selecting, selectMode, canSelect, startSelection: () => setSelectMode(true), endSelection, bulk, canBulk: chosen.length > 0,
	};
}
