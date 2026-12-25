import { useSyncExternalStore } from 'react';
import { claimCopy, eraseCopy } from './autosave';

// The unsaved drawing of the last session, found in this tab's copy when the app opens and offered by the welcome.
// Whatever is drawn next takes its place, so nothing that starts another drawing goes ahead until the user has
// answered what to do with this one, and the autosave does not write meanwhile (useAutoSave). A downloaded one keeps its
// copy (utils/autosave.ts), so nobody is asked about it.
let work: any = null;
let question: { go: () => void } | null = null;
let reading: Promise<void> | null = null;
let read = false;
let answered = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Once per page: read again later, the autosave would be the drawing now open. */
export function readPendingWork(): Promise<void> {
	reading ??= claimCopy().then(data => { if (data && !answered) { work = data; changed(); } }).catch(() => {}).then(() => { read = true; });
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
	if (!work || takePendingWork().downloaded) return;
	eraseCopy().catch(() => {});
}

/** Runs `go` at once with nothing pending; otherwise it waits for the answer (PendingWorkDialog). */
export function askAboutPendingWork(go: () => void): void {
	// Still being read (a heavy drawing takes a while): nobody knows yet whether there is one, and `go` would write over it.
	if (reading && !read) { void reading.then(() => askAboutPendingWork(go)); return; }
	if (!work || work.downloaded) { go(); return; }
	question = { go };
	changed();
}

export function getPendingQuestion() { return question; }
export function cancelPendingQuestion(): void { question = null; changed(); }

export function usePendingWork(): any { return useSyncExternalStore(subscribe, getPendingWork); }
export function usePendingQuestion() { return useSyncExternalStore(subscribe, getPendingQuestion); }
