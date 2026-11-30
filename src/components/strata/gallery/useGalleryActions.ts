import { useCallback } from 'react';
import { toast } from 'sonner@2.0.3';
import { useTranslation } from '../../../i18n';
import { removeRecent } from '../../../utils/galleryRecents';
import { renameEntry, discardEntry, GalleryOpError } from '../../../utils/galleryFolder';
import type { ProjectFileHandle } from '../../../utils/projectFile';
import { displayName, type GalleryItem } from './galleryItems';

// What the gallery's cards do (v3.27.0). Opening always ends in the app's single loader (useSaveLoad.handleLoadProject):
// same validation, same «unsaved changes» question, same toasts. Results and errors are toasts (REFERENCE.md §3).

type ReadPermission = { queryPermission?(d: { mode: 'read' }): Promise<PermissionState>; requestPermission?(d: { mode: 'read' }): Promise<PermissionState> };

async function canRead(handle: ProjectFileHandle): Promise<boolean> {
	const h = handle as unknown as ReadPermission;
	if (!h.queryPermission || !h.requestPermission) return true;
	if (await h.queryPermission({ mode: 'read' }) === 'granted') return true;
	return await h.requestPermission({ mode: 'read' }) === 'granted';
}

interface Deps {
	close: () => void;
	load: (file: File, handle?: ProjectFileHandle | null) => void;
	pickAgain: () => void;
	refreshFolder: () => void;
}

export function useGalleryActions({ close, load, pickAgain, refreshFolder }: Deps) {
	const { t } = useTranslation();

	const reason = useCallback((err: unknown) => {
		if (err instanceof GalleryOpError) return t(`gallery.error.${err.reason}`);
		const name = err instanceof DOMException ? err.name : '';
		if (name === 'NotAllowedError' || name === 'SecurityError') return t('gallery.error.permission');
		if (name === 'NotFoundError') return t('gallery.error.missing');
		return t('common.pleaseRetry');
	}, [t]);

	// Runs inside the click: the permission request and the picker need the gesture, so nothing awaits before them.
	const openItem = useCallback((item: GalleryItem) => {
		const direct = item.file ?? item.entry?.file;
		if (direct) { close(); load(direct, null); return; }
		const handle = item.entry?.handle ?? item.recent?.handle;
		if (!handle) {
			// A recent without a handle (iPad, a download): the browser cannot reopen it by itself.
			toast(t('gallery.toast.pickAgainTitle', { name: displayName(item.name) }), { description: t('gallery.toast.pickAgainDesc') });
			pickAgain();
			return;
		}
		(async () => {
			if (!await canRead(handle)) return;
			const file = await handle.getFile();
			close();
			load(file, handle);
		})().catch(err => {
			console.warn('[gallery] could not open:', err);
			const recent = item.recent;
			toast.error(t('gallery.toast.notFound', { name: displayName(item.name) }), recent ? {
				description: reason(err),
				action: { label: t('gallery.menu.removeRecent'), onClick: () => { void removeRecent([recent.id]); } },
			} : { description: reason(err) });
		});
	}, [close, load, pickAgain, reason, t]);

	const rename = useCallback(async (item: GalleryItem, raw: string) => {
		if (!item.entry) return;
		try {
			const before = item.entry.name;
			await renameEntry(item.entry, raw);
			if (displayName(before) !== raw.trim().replace(/\.dior(\.json)?$/i, '')) toast.success(t('gallery.toast.renamed'));
			refreshFolder();
		} catch (err) {
			console.warn('[gallery] rename failed:', err);
			toast.error(t('gallery.toast.renameError'), { description: reason(err) });
		}
	}, [reason, refreshFolder, t]);

	const discard = useCallback(async (items: readonly GalleryItem[]) => {
		let moved = 0;
		let failure: unknown = null;
		for (const item of items) {
			if (!item.entry) continue;
			try { await discardEntry(item.entry, t('gallery.discardFolder')); moved++; } catch (err) { failure ??= err; console.warn('[gallery] discard failed:', err); }
		}
		if (moved > 0) toast.success(t(moved === 1 ? 'gallery.toast.discardedOne' : 'gallery.toast.discarded', { n: moved, folder: t('gallery.discardFolder') }));
		if (failure) toast.error(t('gallery.toast.discardError'), { description: reason(failure) });
		refreshFolder();
	}, [reason, refreshFolder, t]);

	const forget = useCallback((items: readonly GalleryItem[]) => {
		const ids = items.flatMap(i => i.recent ? [i.recent.id] : []);
		if (ids.length) void removeRecent(ids);
	}, []);

	return { openItem, rename, discard, forget };
}
