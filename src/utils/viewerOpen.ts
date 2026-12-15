import { useSyncExternalStore } from 'react';

// The diorama viewer opened from inside the editor (v3.31.16, from the welcome). Outside the reducer, like the tour:
// it is a screen over the editor, not a state of the drawing.
let viewerOpen = false;
const listeners = new Set<() => void>();
export function setViewerOpen(open: boolean): void {
	viewerOpen = open;
	listeners.forEach(l => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useViewerOpen(): boolean {
	return useSyncExternalStore(subscribe, () => viewerOpen);
}
