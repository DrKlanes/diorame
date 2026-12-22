// Diorame in a browser (platform/types.ts): the File System Access API where there is one (Chromium), a download
// everywhere else, and the page's own address.
import type { Platform } from '../types';
import type { ProjectFileHandle } from '../../utils/projectFile';
import type { DirHandle } from '../../utils/galleryFolder';
import type { LaunchQueue } from '../../utils/launchConsumer';

type PickerOptions = {
	id?: string;
	suggestedName?: string;
	startIn?: ProjectFileHandle;
	multiple?: boolean;
	types?: { description: string; accept: Record<string, string[]> }[];
};

type FSWindow = Window & {
	showSaveFilePicker?: (o: PickerOptions) => Promise<ProjectFileHandle>;
	showOpenFilePicker?: (o: PickerOptions) => Promise<ProjectFileHandle[]>;
	showDirectoryPicker?: (o: { id?: string; mode?: 'read' | 'readwrite' }) => Promise<DirHandle>;
	launchQueue?: LaunchQueue;
};

const fsWindow = () => window as FSWindow;

const PICKER_TYPES = [{ description: 'Diorame', accept: { 'application/octet-stream': ['.dior'] } }];
const OPEN_TYPES = [{ description: 'Diorame', accept: { 'application/octet-stream': ['.dior'], 'application/json': ['.json'] } }];
const PICKER_ID = 'diorame-projects';

export const platform: Platform = {
	kind: 'web',
	alwaysStandalone: false,
	analytics: true,
	labInWindow: true,
	publicPage: () => ({ origin: window.location.origin, pathname: window.location.pathname }),

	files: {
		// Cross-origin iframes have the functions but throw; the app is never framed, and a throw falls back to download.
		canOverwrite: () => typeof fsWindow().showSaveFilePicker === 'function' && typeof fsWindow().showOpenFilePicker === 'function',
		downloadSaves: true,
		// `startIn`: the linked file, so the dialog opens in its folder.
		pickSave: (suggestedName, startIn) => fsWindow().showSaveFilePicker!({ id: PICKER_ID, suggestedName, types: PICKER_TYPES, ...(startIn ? { startIn } : {}) }),
		pickOpen: async () => (await fsWindow().showOpenFilePicker!({ id: PICKER_ID, multiple: false, types: OPEN_TYPES }))[0] ?? null,
		canPickFolder: () => typeof fsWindow().showDirectoryPicker === 'function',
		pickFolder: () => fsWindow().showDirectoryPicker!({ id: 'diorame-galeria', mode: 'readwrite' }),
		// IndexedDB keeps the browser's own handles as they are.
		toStored: handle => handle,
		fromStored: async <T extends ProjectFileHandle | DirHandle>(stored: unknown) => stored as T,
		launchQueue: () => fsWindow().launchQueue,
	},

	autosaveCopy: null,
	pencil: null,

	output: {
		/**
		 * A download through a hidden anchor. iPadOS WebKit silently drops clicks on anchors not attached to the
		 * document, and the native share sheet opens async: revoking the object URL synchronously after click() kills
		 * the download before WebKit reads it. Anchor removal and URL revocation are therefore deferred (200ms).
		 */
		deliver(blob, filename) {
			const url = URL.createObjectURL(blob);
			const link = document.createElement('a');
			link.href = url;
			link.download = filename;
			link.style.display = 'none';
			document.body.appendChild(link);
			link.click();
			setTimeout(() => {
				try { if (link.parentNode) document.body.removeChild(link); } catch (_) { /* */ }
				URL.revokeObjectURL(url);
			}, 200);
		},
	},
};
