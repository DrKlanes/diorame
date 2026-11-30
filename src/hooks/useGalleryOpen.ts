import { useSyncExternalStore } from 'react';

// Whether the gallery panel (components/strata/gallery/GalleryPanel.tsx, v3.27.0) is open. Shared like useOpenPrompt:
// the Open button (DocumentPill) and Ctrl/Cmd+O (useKeyboardShortcuts) open it; the panel is mounted once (ControlsV2).
let open = false;
const listeners = new Set<() => void>();

export function setGalleryOpen(next: boolean): void {
	if (open === next) return;
	open = next;
	listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useGalleryOpen(): boolean {
	return useSyncExternalStore(subscribe, () => open);
}

export const isGalleryOpen = (): boolean => open;

/** A file arriving from outside the gallery (drop, OS launch, v3.27.0): the gallery closes, as if that file had been
 *  chosen on a card, and the file goes to the loader. The welcome hidden under it closes through the loader's onLoaded. */
export function openFromOutside(load: () => void): void {
	setGalleryOpen(false);
	load();
}
