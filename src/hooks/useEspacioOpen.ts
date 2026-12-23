import { useSyncExternalStore } from 'react';

// Whether the «Espacio» window (components/strata/espacio/EspacioPanel.tsx) is open. Shared like useGalleryOpen: its
// button in the layer panel (DRAW) and the one beside «Separación entre capas» (CINEMA) open the same window, mounted
// once (ControlsV2). A preference of the session: closed on every start, never in the .dior nor in the history.
let open = false;
const listeners = new Set<() => void>();

export function setEspacioOpen(next: boolean): void {
	if (open === next) return;
	open = next;
	listeners.forEach(l => l());
}

export const toggleEspacio = (): void => setEspacioOpen(!open);

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useEspacioOpen(): boolean {
	return useSyncExternalStore(subscribe, () => open);
}
