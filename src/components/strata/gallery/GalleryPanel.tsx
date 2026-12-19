import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { T, TYPE, RADIUS, dk } from '../../../design-system/tokens';
import { DiModal } from '../modals';
import { useTranslation } from '../../../i18n';
import { useStrata } from '../StrataContext';
import { useSaveLoad } from '../../../hooks/useSaveLoad';
import { setGalleryOpen, useGalleryOpen, useOpenedFiles, addOpenedFiles } from '../../../hooks/useGalleryOpen';
import { diorAccept } from '../../../utils/appleTouch';
import { getProjectFileLink } from '../../../utils/projectFile';
import { toast } from 'sonner@2.0.3';
import { canPickFolder, entryInFolder, type FolderEntry } from '../../../utils/galleryFolder';
import { listRecents, subscribeRecents, renderPendingRecentThumbs, sameFile, recentsAvailable, dropRecents, type RecentEntry } from '../../../utils/galleryRecents';
import { pruneThumbCacheWhenIdle } from '../../../utils/galleryThumbs';
import { fromRecent, fromEntry, fromFile, filterAndSort, type GalleryItem, type GallerySort, type GalleryTab } from './galleryItems';
import { GalleryToolbar } from './GalleryToolbar';
import { GalleryCard, type CardMenuOption } from './GalleryCard';
import { GalleryEmpty, FolderChoose, FolderReopen, GalleryLoading, FolderBar, LinkButton } from './GalleryStates';
import { useGalleryFolder } from './useGalleryFolder';
import { useGalleryActions } from './useGalleryActions';
import { useRecentPicker } from './useRecentPicker';
import { opensFromFiles } from './recentPick';
import { KofiPill } from '../KofiPill';

// «Abrir» (v3.27.0): a gallery of .dior over the canvas, the drawing visible behind. Opened by the Open button and
// Ctrl/Cmd+O; a drop or an OS launch still open the file straight away. Tabs: Recientes (IndexedDB; since v3.31.61 only
// where a card reopens its file, recentsAvailable) and Carpeta (File System Access, Chromium desktop) or Abiertos (the
// files chosen this session, where there is no folder picker). Capabilities by feature detection, never by user agent.
// Data: utils/gallery*.ts; thumbnails in a worker.

const COARSE = typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches;
const WITH_RECENTS = recentsAvailable();

export function GalleryPanel({ dark }: { dark: boolean }) {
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
	const { folder, choose, reopen, refresh, ensureFolder, inputRef: dirInputRef, onReadOnlyFiles } = useGalleryFolder(open);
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

	const load = useCallback((file: File, handle?: Parameters<typeof handleLoadProject>[1]) => handleLoadProject(file, handle ?? null, closeWelcome), [handleLoadProject, closeWelcome]);
	const pickFile = useCallback(() => triggerFileSelect(closeNow, closeWelcome), [triggerFileSelect, closeNow, closeWelcome]);
	const { pickRecent, inputProps: recentInputProps } = useRecentPicker({ load, onPicked: closeNow, pickSingle: pickFile });
	const { openItem, rename, discard, forget } = useGalleryActions({ close: closeNow, load, pickAgain: pickRecent, refreshFolder: refresh });

	// Recents while open; on every opening, the first tab: Recientes if there is any, else the folder / the opened files.
	const decided = useRef(false);
	// Without Recientes (v3.31.61): the list an older version kept on this device goes, once per page.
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
	// Several files launched at once (v3.27.1): their tab, with nothing left over from before. Before the effect below,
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
			: tab === 'folder' ? folder.entries.map(fromEntry)
			: opened.map(fromFile)
	), [tab, recents, folder.entries, opened]);
	const shown = useMemo(() => filterAndSort(items, query, sort, language), [items, query, sort, language]);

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

	const grid = (
		<div style={{
			display: 'grid', gap: 6, padding: '4px 14px 88px',
			gridTemplateColumns: `repeat(auto-fill, minmax(${COARSE && typeof matchMedia === 'function' && matchMedia('(orientation: portrait)').matches ? 180 : 200}px, 1fr))`,
		}}>
			{shown.map(item => (
				<GalleryCard
					key={item.key}
					item={item}
					dark={dark}
					scrollRoot={scrollRoot}
					isOpen={openKeys.has(item.key)}
					selected={selected.has(item.key)}
					selecting={selecting}
					canSelect={canSelect}
					menu={menuFor(item)}
					renaming={renaming === item.key}
					onOpen={() => openItem(item)}
					onToggleSelect={() => toggle(item.key)}
					onRename={name => {
						setRenaming(null);
						const entry = item.entry ?? recentEntries.current.get(item.key);
						if (entry) void rename(entry, name);
					}}
					onRenameCancel={() => setRenaming(null)}
				/>
			))}
		</div>
	);
	const noMatch = items.length > 0 && shown.length === 0
		? <GalleryEmpty dark={dark} title={t('gallery.noMatch', { q: query.trim() })} />
		: null;

	let body: React.ReactNode;
	if (tab === 'recent') {
		body = recents === null ? null
			: recents.length === 0 ? <GalleryEmpty dark={dark} title={t('gallery.recent.emptyTitle')} hint={t('gallery.recent.emptyHint')} />
			: (
				<>
					{items.some(opensFromFiles) && (
						<div style={{ padding: '0 20px 8px', fontFamily: TYPE.controlLabel.family, fontWeight: 500, fontSize: 12, color: dk(dark, T.muted, T.textDarkMuted) }}>
							{t('gallery.recent.filesHint')}
						</div>
					)}
					{noMatch ?? grid}
				</>
			);
	} else if (tab === 'folder') {
		body = folder.status === 'idle' ? <FolderChoose dark={dark} onChoose={choose} />
			: folder.status === 'prompt' ? <FolderReopen dark={dark} name={folder.name} onReopen={reopen} onChoose={choose} />
			: folder.status === 'loading' ? <GalleryLoading dark={dark} />
			: (
				<>
					<FolderBar dark={dark} name={folder.name} readOnly={folder.readOnly} count={folder.entries.length} onChange={choose} />
					{folder.entries.length === 0 ? <GalleryEmpty dark={dark} title={t('gallery.folder.noFiles')} /> : noMatch ?? grid}
				</>
			);
	} else {
		body = opened.length === 0
			? <GalleryEmpty dark={dark} title={t('gallery.opened.emptyTitle')} hint={t('gallery.opened.emptyHint')} action={<DiModal.PrimaryAction onClick={pickOpened}>{t('gallery.opened.pick')}</DiModal.PrimaryAction>} />
			: (
				<>
					<div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 20px 8px' }}>
						<LinkButton dark={dark} onClick={pickOpened}>{t('gallery.opened.pick')}</LinkButton>
					</div>
					{noMatch ?? grid}
				</>
			);
	}

	const muted = dk(dark, T.muted, T.textDarkMuted);
	return (
		<DiModal open={open} onClose={close} dark={dark} width="min(1120px, 92vw)">
			<div style={{ position: 'relative', height: 'min(820px, 88vh)', display: 'flex', flexDirection: 'column' }}>
				<input ref={fileInputRef} type="file" accept={diorAccept()} style={{ display: 'none' }}
					onChange={e => { const f = e.target.files?.[0]; if (f) { closeNow(); handleLoadProject(f, null, closeWelcome); } }} />
				<input {...recentInputProps} />
				<input ref={openedInputRef} type="file" multiple style={{ display: 'none' }}
					onChange={e => { onOpenedFiles(e.target.files); e.target.value = ''; }} />
				<input ref={dirInputRef} type="file" multiple style={{ display: 'none' }} {...{ webkitdirectory: '' }}
					onChange={e => { onReadOnlyFiles(e.target.files); e.target.value = ''; }} />

				<div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '20px 20px 0' }}>
					<span style={{ flex: 1, fontFamily: TYPE.panelHeader.family, fontWeight: 700, fontSize: 15, color: dk(dark, T.dark, T.textDark) }}>
						{t('gallery.title')}
					</span>
					{COARSE && canSelect && !selectMode && (
						<LinkButton dark={dark} onClick={() => setSelectMode(true)}>{t('gallery.select')}</LinkButton>
					)}
					<DiModal.CloseButton />
				</div>
				<GalleryToolbar dark={dark} tab={tab} withRecent={WITH_RECENTS} secondTab={secondTab} withOpened={secondTab === 'folder' && launch > 0} onTab={changeTab} query={query} onQuery={setQuery} sort={sort} onSort={setSort} onPickFile={pickFile} />
				<div ref={setScrollRoot} style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
					{body}
				</div>

				{/* Ko-fi (v3.28.8): bottom-right, out of the way of the selection bar, which replaces it */}
				{!selecting && (
					<div style={{ position: 'absolute', right: 20, bottom: 20 }}>
						<KofiPill dark={dark} label={t('gallery.kofi')} floating />
					</div>
				)}
				{selecting && (
					<div role="toolbar" style={{
						position: 'absolute', left: '50%', bottom: 20, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 4,
						height: 44, padding: '0 6px 0 18px', borderRadius: RADIUS.pill, whiteSpace: 'nowrap',
						background: dk(dark, T.white, T.panelDarkOpaque), boxShadow: dk(dark, '0 8px 28px rgba(0,0,0,0.18)', '0 8px 28px rgba(0,0,0,0.6)'),
						border: `1px solid ${dk(dark, T.border, T.borderDark)}`,
					}}>
						<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 13, color: selected.size ? dk(dark, T.dark, T.textDark) : muted, marginRight: 8 }}>
							{t(selected.size === 1 ? 'gallery.selection.countOne' : 'gallery.selection.count', { n: selected.size })}
						</span>
						<DiModal.PrimaryAction onClick={bulk} disabled={chosen.length === 0}>
							{t(tab === 'recent' ? 'gallery.menu.removeRecent' : 'gallery.menu.discard')}
						</DiModal.PrimaryAction>
						<DiModal.SecondaryAction onClick={endSelection}>{t('gallery.selection.cancel')}</DiModal.SecondaryAction>
					</div>
				)}
			</div>
		</DiModal>
	);
}
