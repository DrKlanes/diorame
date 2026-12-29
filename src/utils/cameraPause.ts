import { useSyncExternalStore } from 'react';

// Whether CINEMA's camera is held still on screen. Of the session and of the view only (components/strata/LiveView.tsx): it is
// never in the state, so a file is saved and a video comes out with the speed the camera has.
let paused = false;
const listeners = new Set<() => void>();

export function setCameraPaused(next: boolean): void {
	if (paused === next) return;
	paused = next;
	listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const useCameraPaused = (): boolean => useSyncExternalStore(subscribe, () => paused);
