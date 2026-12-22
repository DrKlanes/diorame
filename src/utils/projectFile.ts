// Overwriting the same .dior (v3.21.0) — Chromium desktop only, through the File System Access API. Everywhere
// else (iPad, Safari, Firefox) a save is a new download, and the UI must not promise otherwise.
// The dialogs themselves come from the platform (platform/types.ts): the browser's pickers on the web.
import { platform } from '../platform';

type FileHandle = {
	name: string;
	getFile(): Promise<File>;
	/** Size and date without reading the file, where the platform has a cheaper way than `getFile` (the iPad app). */
	stat?(): Promise<{ size: number; lastModified: number }>;
	createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
	queryPermission?(d: { mode: 'readwrite' }): Promise<PermissionState>;
	requestPermission?(d: { mode: 'readwrite' }): Promise<PermissionState>;
};

export type ProjectFileHandle = FileHandle;

export const canOverwriteFiles = () => platform.files.canOverwrite();

// The file the current drawing is saved in. Tied to its projectId: a new canvas, a duplicate or another file
// opened never inherit it. `name` is the project name the link was made with: a different name in the document
// means a new file (v3.22.1), whatever the file on disk is called.
export type ProjectFileLink = { handle: FileHandle; name: string };
let current: (ProjectFileLink & { projectId: string }) | null = null;

export function getProjectFileLink(projectId: string): ProjectFileLink | null {
	return current && current.projectId === projectId ? current : null;
}

export function setProjectFileLink(projectId: string, handle: FileHandle | null, name = ''): void {
	current = handle ? { projectId, handle, name } : null;
}

// Only a real .dior is adopted for overwriting: a "x.dior.json" opened from an old save gets a clean .dior
// at its first save instead.
export const isDiorFile = (name: string) => /\.dior$/i.test(name);

export const isAbortError = (err: unknown) => err instanceof DOMException && err.name === 'AbortError';

// Must run inside the user's gesture (Chromium requires transient activation).
// `startIn`: the linked file, so the dialog opens in its folder.
export function pickSaveFile(suggestedName: string, startIn?: FileHandle): Promise<FileHandle> {
	return platform.files.pickSave(suggestedName, startIn);
}

export function pickOpenFile(): Promise<FileHandle | null> {
	return platform.files.pickOpen();
}

// A handle from the open dialog or the OS (launchQueue) is read-only until the user allows writing.
export async function hasWritePermission(handle: FileHandle): Promise<boolean> {
	if (!handle.queryPermission || !handle.requestPermission) return true;
	if (await handle.queryPermission({ mode: 'readwrite' }) === 'granted') return true;
	return await handle.requestPermission({ mode: 'readwrite' }) === 'granted';
}

export async function writeProjectFile(handle: FileHandle, blob: Blob): Promise<void> {
	const writable = await handle.createWritable();
	await writable.write(blob);
	await writable.close();
}
