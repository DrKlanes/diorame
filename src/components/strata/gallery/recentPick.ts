import type { OpenedFile } from '../../../hooks/useGalleryOpen';
import { canOverwriteFiles } from '../../../utils/projectFile';
import type { GalleryItem } from './galleryItems';

// Opening a recent that has no handle (v3.27.10: iPad, where the browser cannot reopen a file by itself). The card asks the
// Files picker for one or several .dior; the one named like the card opens, and every one chosen stays in memory for the
// session (the same list as «Abiertos»), so the next card of a file already chosen opens straight away. Pure: the
// platform decision is made by the callers; the hook that owns the <input> is useRecentPicker.ts.

const LOOKS_LIKE_DIOR = /\.(dior|json)$/i;

/** A card that is only a reminder: a recent with no handle. */
export const isHandleless = (item: GalleryItem): boolean => !!item.recent && !item.recent.handle;

/** The card that opens from Files: a handle-less recent where the single-file dialog does not exist (Chromium desktop keeps
 *  its own, and shows no mark). It carries the Files icon and, in its row, the hint. */
export const opensFromFiles = (item: GalleryItem): boolean => isHandleless(item) && !canOverwriteFiles();

/** The file of a handle-less card already in memory: same name and same size, so a drawing saved again under that name
 *  (a different size) is asked for again instead of opening the old copy. */
export function rememberedFor(opened: readonly OpenedFile[], item: GalleryItem): OpenedFile | undefined {
	return opened.find(o => o.file.name === item.name && o.file.size === item.size);
}

/** What the picker returned: the file that opens (the one named like the card, else the first chosen) and what is kept
 *  in memory (every one that looks like a drawing, plus the one that opens). */
export function planPick(files: readonly File[], wantedName: string): { target: File; remember: File[] } | null {
	if (files.length === 0) return null;
	const target = files.find(f => f.name === wantedName) ?? files[0];
	return { target, remember: files.filter(f => f === target || LOOKS_LIKE_DIOR.test(f.name)) };
}
