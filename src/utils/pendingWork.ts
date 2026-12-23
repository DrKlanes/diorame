import { useSyncExternalStore } from 'react';
import { del } from 'idb-keyval';
import { readAutosave } from './autosaveImages';
import { clearAutosaveCopy, readAutosaveCopy } from './autosaveCopy';

export const AUTOSAVE_KEY = 'diorame-autosave-v1';

// The unsaved drawing of the last session, found in the autosave when the app opens and offered by the welcome (v3.32.9).
// There is one autosave: whatever is drawn next takes its place. So nothing that starts another drawing goes ahead until
// the user has answered what to do with this one, and the autosave does not write meanwhile (useAutoSave).
let work: any = null;
let question: { go: () => void } | null = null;
let reading: Promise<void> | null = null;
let answered = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Once per page: read again later, the autosave would be the drawing now open. */
export function readPendingWork(): Promise<void> {
	// The safe copy (autosaveCopy.ts) only when IndexedDB has no autosave, or cannot be read. On the web there is none.
	reading ??= readAutosave(AUTOSAVE_KEY).catch(() => null).then(data => data ?? readAutosaveCopy())
		.then(data => { if (data && !answered) { work = data; changed(); } }).catch(() => {});
	return reading;
}

export function getPendingWork(): any { return work; }

/** Recovered: it is the open drawing now, and the autosave stays until it is saved. */
export function takePendingWork(): any {
	const taken = work;
	work = null;
	question = null;
	changed();
	return taken;
}

/** Given up by the user. */
export function discardPendingWork(): void {
	answered = true;
	if (!work) return;
	takePendingWork();
	del(AUTOSAVE_KEY).catch(() => {});
	void clearAutosaveCopy();
}

/** Runs `go` at once with nothing pending; otherwise it waits for the answer (PendingWorkDialog). */
export function askAboutPendingWork(go: () => void): void {
	if (!work) { go(); return; }
	question = { go };
	changed();
}

export function getPendingQuestion() { return question; }
export function cancelPendingQuestion(): void { question = null; changed(); }

export function usePendingWork(): any { return useSyncExternalStore(subscribe, getPendingWork); }
export function usePendingQuestion() { return useSyncExternalStore(subscribe, getPendingQuestion); }
