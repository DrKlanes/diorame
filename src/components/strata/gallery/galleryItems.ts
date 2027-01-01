import type { RecentEntry } from '../../../utils/galleryRecents';
import type { FolderEntry } from '../../../utils/galleryFolder';
import type { OpenedFile } from '../../../hooks/useGalleryOpen';
import type { ProjectFileHandle } from '../../../utils/projectFile';
import { stemOf } from '../../../utils/galleryFolder';
import { thumbKey } from '../../../utils/galleryThumbs';

// One card of the gallery, whichever tab it comes from.
export type GalleryTab = 'recent' | 'folder' | 'opened';
export type GallerySort = 'new' | 'old' | 'name';

export type GalleryItem = {
	key: string;
	name: string;
	sub: string;
	size: number;
	/** what the card dates and sorts by: last opened (recents) or last modified (files) */
	date: number;
	thumbKey: string;
	recent?: RecentEntry;
	entry?: FolderEntry;
	file?: File;
	/** «Abiertos» from an OS launch: the file on disk */
	handle?: ProjectFileHandle;
};

export const fromRecent = (r: RecentEntry): GalleryItem => ({
	key: `r:${r.id}`, name: r.name, sub: '', size: r.size, date: r.lastOpened,
	thumbKey: `recent:${r.id}:${r.thumb?.size ?? 0}`, recent: r,
});

export const fromEntry = (e: FolderEntry): GalleryItem => ({
	key: `f:${e.path}`, name: e.name, sub: e.sub, size: e.size, date: e.lastModified,
	thumbKey: thumbKey(e.path, e.size, e.lastModified), entry: e,
});

export const fromFile = ({ file: f, handle }: OpenedFile, i: number): GalleryItem => ({
	key: `o:${i}:${f.name}`, name: f.name, sub: '', size: f.size, date: f.lastModified,
	thumbKey: thumbKey(f.name, f.size, f.lastModified), file: f, handle,
});

export const displayName = (name: string) => stemOf(name);

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Whether a name is among what is searched for. */
export const isNamed = (name: string, query: string) => fold(name).includes(fold(query.trim()));

export function filterAndSort(items: readonly GalleryItem[], query: string, sort: GallerySort, language: string): GalleryItem[] {
	const q = fold(query.trim());
	const shown = q ? items.filter(i => fold(i.name).includes(q) || fold(i.sub).includes(q)) : [...items];
	const byName = (a: GalleryItem, b: GalleryItem) => displayName(a.name).localeCompare(displayName(b.name), language, { numeric: true, sensitivity: 'base' });
	if (sort === 'name') return shown.sort(byName);
	return shown.sort((a, b) => (sort === 'new' ? b.date - a.date : a.date - b.date) || byName(a, b));
}

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
	['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60],
];

export function relativeDate(ms: number, language: string): string {
	const rtf = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
	const s = (ms - Date.now()) / 1000;
	for (const [unit, secs] of UNITS) if (Math.abs(s) >= secs) return rtf.format(Math.round(s / secs), unit);
	return rtf.format(0, 'second');
}

export function fileSize(bytes: number, language: string): string {
	const mb = bytes >= 1024 * 1024;
	return new Intl.NumberFormat(language, {
		style: 'unit', unit: mb ? 'megabyte' : 'kilobyte', unitDisplay: 'short', maximumFractionDigits: mb ? 1 : 0,
	}).format(mb ? bytes / (1024 * 1024) : Math.max(1, bytes / 1024));
}
