import { useSyncExternalStore } from 'react';
import type { DiorProject } from '../components/strata/canvas/diorRender';

// The diorama viewer opened from inside the editor (v3.31.16, from the welcome). Outside the reducer, like the tour:
// it is a screen over the editor, not a state of the drawing. With a `project` (v3.31.25, the «Diorama» button) it
// shows that drawing; without one, the example scene. `focalLength` (v3.31.27): the lens to open it
// with (utils/viewerLens.ts); null = the viewer works it out from the project.
let viewer: { open: boolean; project: DiorProject | null; focalLength: number | null } = { open: false, project: null, focalLength: null };
const listeners = new Set<() => void>();
export function setViewerOpen(open: boolean, project: DiorProject | null = null, focalLength: number | null = null): void {
	viewer = { open, project: open ? project : null, focalLength: open ? focalLength : null };
	listeners.forEach(l => l());
}
/** For code outside React: the editor's keyboard shortcuts and file drops stand down while the viewer covers it. */
export const isViewerOpen = (): boolean => viewer.open;
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export function useViewerOpen(): boolean {
	return useSyncExternalStore(subscribe, () => viewer.open);
}
export function useViewerProject(): DiorProject | null {
	return useSyncExternalStore(subscribe, () => viewer.project);
}
export function useViewerFocalLength(): number | null {
	return useSyncExternalStore(subscribe, () => viewer.focalLength);
}
