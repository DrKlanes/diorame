import { useSyncExternalStore } from 'react';
import { setSavePrompt } from './useSavePrompt';
import { cancelPendingQuestion } from '../utils/pendingWork';

// Unsaved-changes guard of Open / drop / OS launch (v3.25.3). A file that is already validated waits here as
// `apply` until the user answers; `afterSave` is the same load waiting for "Save first" to finish writing.
// Shared like useSavePrompt: useSaveLoad runs in several components, the dialog is mounted once.
let pending: { apply: () => void } | null = null;
let afterSave: (() => void) | null = null;
const listeners = new Set<() => void>();

export function setOpenPrompt(next: { apply: () => void } | null): void {
	pending = next;
	listeners.forEach(l => l());
}

export function getOpenPrompt() { return pending; }

// Set by "Save first"; run by performSave when the write succeeded, dropped on every other outcome.
export function setAfterSave(fn: (() => void) | null): void { afterSave = fn; }
export function takeAfterSave(): (() => void) | null { const fn = afterSave; afterSave = null; return fn; }

// A validated load that needs the user's answer. Never a second dialog (v3.27.1, repeated OS launches): with «Save
// first» already under way, the newer file takes the older one's place after the save; otherwise it takes its place in
// the one «Cambios sin guardar», and a save question left open gives way to it.
export function askBeforeOpening(apply: () => void): void {
	if (afterSave) { afterSave = apply; return; }
	setSavePrompt(null);
	setOpenPrompt({ apply });
}

// A newer request that opens no file by itself (several files launched at once): whatever waited to open is forgotten.
export function dropPendingOpen(): void {
	afterSave = null;
	cancelPendingQuestion();
	setSavePrompt(null);
	setOpenPrompt(null);
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useOpenPrompt() {
	return useSyncExternalStore(subscribe, () => pending);
}
