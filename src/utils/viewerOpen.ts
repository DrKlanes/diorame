import { useSyncExternalStore } from 'react';
import type { DiorProject } from '../components/strata/canvas/diorRender';

/** The part of an address that says what the viewer opens (`?ver=<name>`, `?ver&conexion=recibir#<room>`). */
export type ViewerAddress = { search: string; hash: string };

// The diorama viewer opened from inside the editor (v3.31.16, from the welcome). Outside the reducer, like the tour:
// it is a screen over the editor, not a state of the drawing. With a `project` (v3.31.25, the «Diorama» button) it
// shows that drawing; without one, the example scene. `focalLength` (v3.31.27): the lens to open it
// with (utils/viewerLens.ts); null = the viewer works it out from the project. `address` (v3.31.60): a viewer link that
// the installed app was handed with this window open (utils/launchConsumer.ts): what it names, instead of the example.
// `times`: how many links it has opened; the same one again is a new opening.
type Viewer = { times: number; open: boolean; project: DiorProject | null; focalLength: number | null; address: ViewerAddress | null };
const CLOSED: Viewer = { times: 0, open: false, project: null, focalLength: null, address: null };
let viewer: Viewer = CLOSED;
const listeners = new Set<() => void>();
const set = (next: Viewer) => { viewer = next; listeners.forEach(l => l()); };
export function setViewerOpen(open: boolean, project: DiorProject | null = null, focalLength: number | null = null): void {
	set({ ...CLOSED, times: viewer.times, ...(open && { open, project, focalLength }) });
}
export function openViewerAt({ search, hash }: ViewerAddress): void {
	set({ ...CLOSED, times: viewer.times + 1, open: true, address: { search, hash } });
}
/** For code outside React: the editor's keyboard shortcuts and file drops stand down while the viewer covers it. */
export const isViewerOpen = (): boolean => viewer.open;
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useViewer = (): Viewer => useSyncExternalStore(subscribe, () => viewer);
