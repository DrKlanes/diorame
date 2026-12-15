import { useSyncExternalStore } from 'react';

// «Guía del visor» on or off (v3.31.21): a preference of this device, like the grid. Not in the .dior, the history or
// isDirty: what a drawing keeps is its Formato frame, and the viewer opens on it whether the guide is shown or not.
const KEY = 'diorame-viewer-guide';
let on = false;
try { on = localStorage.getItem(KEY) === '1'; } catch { /* localStorage blocked: off */ }
const listeners = new Set<() => void>();
export function setViewerGuide(next: boolean): void {
	on = next;
	try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* not kept */ }
	listeners.forEach(l => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useViewerGuide(): boolean {
	return useSyncExternalStore(subscribe, () => on);
}
