// Diorame in the iPad app (platform/types.ts; the namesake of platform/web/platform.ts, which the app's build swaps for
// this file: vite.ios.config.ts). Files and folders through the system's dialogs and the Swift plugin DioFiles; what the
// app exports through the share sheet; no analytics; always an app of its own.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Platform } from '../types';
import type { ProjectFileHandle } from '../../utils/projectFile';
import type { DirHandle } from '../../utils/galleryFolder';
import type { LaunchQueue } from '../../utils/launchConsumer';
import { appendTo, dirHandle, fileHandle, fromStored, refOf, toStored, type Files, type NativeFiles, type NodeRef } from './handles';

type Picked = { cancelled?: boolean; bookmark?: string; name?: string };

type Plugin = NativeFiles & {
	pickOpen(): Promise<Picked>;
	pickSave(o: { name: string; startIn?: NodeRef }): Promise<Picked>;
	pickFolder(): Promise<Picked>;
	share(o: { id: string; name: string }): Promise<void>;
	takeLaunches(): Promise<{ files: { bookmark: string; name: string }[] }>;
	keepCopy(o: { id: string }): Promise<void>;
	copyPath(): Promise<{ path?: string }>;
	dropCopy(): Promise<void>;
	addListener(event: 'launch', listener: () => void): Promise<PluginListenerHandle>;
};

const native = registerPlugin<Plugin>('DioFiles');
const pencil = registerPlugin<{ addListener(event: 'doubleTap', listener: (tap: { action?: string }) => void): Promise<PluginListenerHandle> }>('DioPencil');
const files: Files = { native, urlOf: path => Capacitor.convertFileSrc(path) };

/** Where the web is published: what a link for another device points at (the app's own address means nothing outside it). */
const PUBLIC_PAGE = { origin: 'https://diorame.dumaker.com', pathname: '/' } as const;

// A dialog closed without choosing rejects as the browser's pickers do (utils/projectFile.ts, isAbortError).
function chosen(picked: Picked): { ref: NodeRef; name: string } {
	if (picked.cancelled || !picked.bookmark) throw new DOMException('The user aborted a request.', 'AbortError');
	return { ref: { bookmark: picked.bookmark, rel: [] }, name: picked.name ?? '' };
}

// The files the system hands over («Open with Diorame» in Files), now and for as long as the app runs. The plugin keeps
// them until they are taken: with the app closed they arrive before this page exists.
const launchQueue: LaunchQueue = {
	setConsumer(consume) {
		const take = () => {
			native.takeLaunches()
				.then(({ files: launched }) => {
					if (launched.length > 0) consume({ files: launched.map(f => fileHandle(files, { bookmark: f.bookmark, rel: [] }, f.name)) });
				})
				.catch(err => console.warn('[launch] could not take the launched files:', err));
		};
		void native.addListener('launch', take);
		take();
	},
};

export const platform: Platform = {
	kind: 'ipad',
	alwaysStandalone: true,
	analytics: false,
	labInWindow: false,
	publicPage: () => PUBLIC_PAGE,

	files: {
		canOverwrite: () => true,
		downloadSaves: false,
		async pickSave(suggestedName, startIn) {
			const start = startIn && refOf(startIn);
			const { ref, name } = chosen(await native.pickSave({ name: suggestedName, ...(start ? { startIn: start } : {}) }));
			return fileHandle(files, ref, name);
		},
		async pickOpen() {
			const { ref, name } = chosen(await native.pickOpen());
			return fileHandle(files, ref, name);
		},
		canPickFolder: () => true,
		async pickFolder() {
			const { ref, name } = chosen(await native.pickFolder());
			return dirHandle(files, ref, name);
		},
		toStored: handle => toStored(handle),
		fromStored: async <T extends ProjectFileHandle | DirHandle>(stored: unknown) => (await fromStored(files, stored)) as T | null,
		launchQueue: () => launchQueue,
	},

	// A file of the app's own (Application Support), written whole and then put in place: never a half-written copy.
	autosaveCopy: {
		async write(copy) {
			const { id } = await native.beginWrite();
			await appendTo(files, id, copy);
			await native.keepCopy({ id });
		},
		async read() {
			const { path } = await native.copyPath();
			if (!path) return null;
			const res = await fetch(files.urlOf(path));
			return res.ok ? res.blob() : null;
		},
		clear: () => native.dropCopy(),
	},

	pencil: {
		onDoubleTap(listener) {
			const handle = pencil.addListener('doubleTap', tap => {
				if (tap.action === 'eraser' || tap.action === 'previous') listener(tap.action);
			});
			return () => { void handle.then(h => h.remove()); };
		},
	},

	output: {
		// Through the system's share sheet: «Save to Files», «Save Image», AirDrop, another app.
		deliver(blob, filename) {
			void (async () => {
				const { id } = await native.beginWrite();
				await appendTo(files, id, blob);
				await native.share({ id, name: filename.replace(/[/\\\u0000]/g, '-') });
			})().catch(err => console.warn('[platform] could not hand over', filename, err));
		},
	},
};
