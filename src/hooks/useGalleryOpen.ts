import { useSyncExternalStore } from 'react';
import { isDrawingHeld } from '../utils/heldDrawing';
import type { ProjectFileHandle } from '../utils/projectFile';
import { withdrawSheet } from '../utils/saveSheet';

// Whether the gallery panel (components/strata/gallery/GalleryPanel.tsx) is open. Shared like useOpenPrompt:
// the Open button (DocumentPill) and Ctrl/Cmd+O (useKeyboardShortcuts) open it; the panel is mounted once (ControlsV2).
let open = false;
const listeners = new Set<() => void>();

export function setGalleryOpen(next: boolean): void {
	if (open === next || (next && isDrawingHeld())) return;
	open = next;
	if (next) withdrawSheet();
	listeners.forEach(l => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useGalleryOpen(): boolean {
	return useSyncExternalStore(subscribe, () => open);
}

export const isGalleryOpen = (): boolean => open;

/** «Abiertos»: the .dior chosen this session where no folder can be kept, and the ones of an OS launch with
 *  several files, which keep their handle (opening one links it for «Guardar»). `launch` counts those launches: the
 *  panel goes to that tab on each. */
export type OpenedFile = { file: File; handle?: ProjectFileHandle };
let opened: { readonly files: readonly OpenedFile[]; readonly launch: number } = { files: [], launch: 0 };

export const getOpenedFiles = () => opened;

export function useOpenedFiles() {
	return useSyncExternalStore(subscribe, getOpenedFiles);
}

export function addOpenedFiles(files: readonly File[]): void {
	opened = { ...opened, files: [...opened.files, ...files.map(file => ({ file }))] };
	listeners.forEach(l => l());
}

/** Files chosen from a recent without a handle: kept for the session, one entry per name (the newest wins). */
export function rememberOpenedFiles(files: readonly File[]): void {
	const names = new Set(files.map(f => f.name));
	opened = { ...opened, files: [...opened.files.filter(o => !names.has(o.file.name)), ...files.map(file => ({ file }))] };
	listeners.forEach(l => l());
}

/** Several files launched at once: the gallery opens (or stays open) showing exactly those. */
export function showLaunchedFiles(files: readonly OpenedFile[]): void {
	opened = { files, launch: opened.launch + 1 };
	open = true;
	listeners.forEach(l => l());
}

/** A file arriving from outside the gallery (drop, OS launch): the gallery closes, as if that file had been
 *  chosen on a card, and the file goes to the loader. The welcome hidden under it closes through the loader's onLoaded. */
export function openFromOutside(load: () => void): void {
	setGalleryOpen(false);
	load();
}
