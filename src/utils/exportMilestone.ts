// Export counter (v3.28.8): how many exports ended well on this device, in localStorage. Only at the 5th and
// the 25th does the success toast carry a Ko-fi line (canvas/exportSuccessToast.ts); never again after that.
// Not part of the .dior, the autosave or isDirty: it is a device preference, like the sounds toggle.

export const EXPORT_COUNT_KEY = 'diorame_export_count';
export const KOFI_MILESTONES = [5, 25] as const;
export type KofiMilestone = typeof KOFI_MILESTONES[number];

type CountStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Counts one successful export and returns the milestone it reached, if any. Blocked storage: never a milestone. */
export function countExport(storage: CountStorage | null = defaultStorage()): KofiMilestone | null {
	if (!storage) return null;
	try {
		const prev = Number.parseInt(storage.getItem(EXPORT_COUNT_KEY) ?? '0', 10);
		const n = (Number.isFinite(prev) && prev > 0 ? prev : 0) + 1;
		storage.setItem(EXPORT_COUNT_KEY, String(n));
		return (KOFI_MILESTONES as readonly number[]).includes(n) ? n as KofiMilestone : null;
	} catch {
		return null;
	}
}

function defaultStorage(): CountStorage | null {
	try { return typeof localStorage === 'undefined' ? null : localStorage; }
	catch { return null; }
}
