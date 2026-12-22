// The safe copy of the autosave, where the platform has a place for one (the iPad app: a file of its own; the web: none,
// and everything here does nothing). IndexedDB stays the autosave: fast, and the only one read while it has something.
// The copy is for the day the system has emptied the web view's storage: written when the app leaves the screen and, in
// between, at most every five minutes; read only when IndexedDB has no autosave; deleted wherever the autosave is.
import { platform } from '../platform';

const EVERY_MS = 5 * 60 * 1000;

/** The newest autosave not yet copied. */
let pending: { data: unknown } | null = null;
let lastAt = -Infinity;
// One operation at a time, in the order asked: a delete asked while a copy is being written lands after it.
let queue: Promise<void> = Promise.resolve();
const next = (op: () => Promise<void>): Promise<void> => {
	const done = queue.then(op).catch(err => { console.warn('[autosave] copy failed:', err); });
	queue = done;
	return done;
};

/**
 * After each autosave written to IndexedDB (hooks/useAutoSave.ts), which never happens during a gesture: the data waits
 * here, and is copied now only if the last copy is five minutes old.
 */
export function noteAutosave(data: unknown): void {
	if (!platform.autosaveCopy) return;
	pending = { data };
	if (Date.now() - lastAt >= EVERY_MS) void flushAutosaveCopy();
}

/** Copies what is waiting, if anything: the app is leaving the screen, or the five minutes have passed. */
export function flushAutosaveCopy(): Promise<void> {
	const copy = platform.autosaveCopy;
	if (!copy || !pending) return queue;
	const { data } = pending;
	pending = null;
	lastAt = Date.now();
	return next(() => copy.write(new Blob([JSON.stringify(data)], { type: 'application/json' })));
}

/** With the autosave: dismissed or made unnecessary by a save (restored work keeps both until it is saved). Nothing waiting is copied after this. */
export function clearAutosaveCopy(): Promise<void> {
	const copy = platform.autosaveCopy;
	if (!copy) return queue;
	pending = null;
	return next(() => copy.clear());
}

/** The copy as the autosave would have been read, or null: none, unreadable, or a platform without one. */
export async function readAutosaveCopy(): Promise<unknown | null> {
	const copy = platform.autosaveCopy;
	if (!copy) return null;
	try {
		const blob = await copy.read();
		const data: unknown = blob ? JSON.parse(await blob.text()) : null;
		return typeof data === 'object' && data !== null ? data : null;
	} catch (err) {
		console.warn('[autosave] copy not readable:', err);
		return null;
	}
}
