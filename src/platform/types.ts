// The seam between Diorame and where it runs (REFERENCE.md §8 «iPad app», docs/ipad-app.md). One shape, two makers:
// platform/web/ (a browser, and the installed PWA) and platform/native/ (the iPad app). Which one a build carries is
// decided when it is built (platform/index.ts), never at run time: the web's bundle holds nothing of the app's.
// Only what differs between the two lives here. A file or a folder is still the object the File System Access API
// gives (utils/projectFile.ts, utils/galleryFolder.ts): the app hands over objects of the same shape.
import type { ProjectFileHandle } from '../utils/projectFile';
import type { DirHandle } from '../utils/galleryFolder';
import type { LaunchQueue } from '../utils/launchConsumer';

export type Platform = {
	kind: 'web' | 'ipad';
	/** Always on screen as an app of its own, whatever the browser says: the rules of the installed PWA apply. */
	alwaysStandalone: boolean;
	/** Visits and events are counted (docs/analytics.md). */
	analytics: boolean;
	/** Another window of the browser can be opened and talked to: how «Super Riso ↗» hands the drawing to the Lab. */
	labInWindow: boolean;
	/** The page a link for another device must point at: where the web is published. */
	publicPage(): { origin: string; pathname: string };

	files: {
		/** Open and save give back a file that can be written again («Guardar» over the same .dior). */
		canOverwrite(): boolean;
		/**
		 * With no dialog to save through, a file that goes out through `output.deliver` counts as saved: the browser's
		 * download. false where the user can close the way out with nothing kept (the iPad's share sheet).
		 */
		downloadSaves: boolean;
		/** Inside the user's gesture. Rejects with an AbortError when the dialog is closed. */
		pickSave(suggestedName: string, startIn?: ProjectFileHandle): Promise<ProjectFileHandle>;
		pickOpen(): Promise<ProjectFileHandle | null>;
		canPickFolder(): boolean;
		pickFolder(): Promise<DirHandle>;
		/** A file or a folder as IndexedDB can keep it between visits, and back. null: it can no longer be reached. */
		toStored(handle: ProjectFileHandle | DirHandle): unknown;
		fromStored<T extends ProjectFileHandle | DirHandle>(stored: unknown): Promise<T | null>;
		/** Files handed over by the system («Abrir con»), or undefined where that does not exist. */
		launchQueue(): LaunchQueue | undefined;
	};

	/**
	 * A place of the platform's own for a second copy of the autosave, outside the browser's storage (utils/autosaveCopy.ts).
	 * null where there is none: the web.
	 */
	autosaveCopy: null | {
		write(copy: Blob): Promise<void>;
		read(): Promise<Blob | null>;
		clear(): Promise<void>;
	};

	/**
	 * The Pencil's double tap with what the user chose for it in the system's settings (hooks/usePencilDoubleTap.ts).
	 * null where the system does not tell: the web. The listener's return stops listening.
	 */
	pencil: null | { onDoubleTap(listener: (wants: 'eraser' | 'previous') => void): () => void };

	output: {
		/** A file made by the app (an export, a .dior with no file to write over) goes out to the user. */
		deliver(blob: Blob, filename: string): void;
	};
};
