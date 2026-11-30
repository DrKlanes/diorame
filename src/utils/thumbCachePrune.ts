// Which gallery thumbnails leave the cache (v3.27.0; the cache: utils/galleryThumbs.ts, IndexedDB 'diorame-gallery-thumbs').
// Pure, so the rule is tested with fake dates (tests/thumbCachePrune.test.ts). Only that cache: the recents keep their own
// image in another store and are never touched.

export const THUMB_CACHE_MAX_AGE_DAYS = 90;
export const THUMB_CACHE_MAX_ENTRIES = 2000;
const DAY_MS = 86_400_000;

/** Keys to delete: unused for more than 90 days; then, if more than 2000 are left, the least recently used down to 2000. */
export function thumbKeysToPrune(
	entries: readonly { key: string; used: number }[],
	now: number,
	maxAgeDays = THUMB_CACHE_MAX_AGE_DAYS,
	maxEntries = THUMB_CACHE_MAX_ENTRIES,
): string[] {
	const cutoff = now - maxAgeDays * DAY_MS;
	const old = entries.filter(e => e.used < cutoff);
	const kept = entries.filter(e => e.used >= cutoff);
	const excess = Math.max(0, kept.length - maxEntries);
	const leastUsed = [...kept].sort((a, b) => a.used - b.used || (a.key < b.key ? -1 : 1)).slice(0, excess);
	return [...old, ...leastUsed].map(e => e.key);
}
