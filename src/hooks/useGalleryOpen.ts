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
