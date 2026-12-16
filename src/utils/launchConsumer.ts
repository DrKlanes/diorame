// Desktop PWA: .dior opened from the OS (manifest file_handlers). With launch_handler «focus-existing» (v3.27.1) every
// double click arrives at the window already open, so launches repeat for the whole life of the app: the launchQueue
// consumer is set ONCE, and the app subscribes to it. A launch that finds nobody subscribed waits (only the last one),
// and the last launch always wins: an earlier one still being read is dropped.
import type { ProjectFileHandle } from './projectFile';
import { isSharedLaunch } from './sharedDior';

export type LaunchedFile = { file: File; handle: ProjectFileHandle };

export type LaunchTarget = {
	/** one file: open it. `isCurrent` turns false when a newer launch arrives while this one is still being read */
	one(launched: LaunchedFile, isCurrent: () => boolean): void;
	/** several files in one launch: show them, open none */
	many(launched: LaunchedFile[]): void;
	/** a file shared to the app (manifest share_target) reached a window already open: its file did not come with it */
	shareLost?(): void;
};

export type LaunchParams = { files?: readonly ProjectFileHandle[]; targetURL?: string };
export type LaunchQueue = { setConsumer(cb: (params: LaunchParams) => void): void };

const isSharedTarget = (url: string | undefined): boolean => {
	try { return !!url && isSharedLaunch(new URL(url).search); } catch { return false; }
};

export function createLaunchHub(getQueue: () => LaunchQueue | undefined) {
	let connected = false;
	let target: LaunchTarget | null = null;
	let waiting: readonly ProjectFileHandle[] | null = null;
	let latest = 0;

	async function run(handles: readonly ProjectFileHandle[], to: LaunchTarget, id: number): Promise<void> {
		const isCurrent = () => id === latest;
		const read = await Promise.allSettled(handles.map(async handle => ({ handle, file: await handle.getFile() })));
		if (!isCurrent()) return;
		const launched: LaunchedFile[] = [];
		for (const r of read) {
			if (r.status === 'fulfilled') launched.push(r.value);
			else console.warn('[launch] could not read a launched file:', r.reason);
		}
		if (launched.length === 1) to.one(launched[0], isCurrent);
		else if (launched.length > 1) to.many(launched);
	}

	// A launch without files (the app's icon, now sent to the open window too) asks for nothing. A share is the exception
	// (v3.31.45): with «focus-existing» Chromium focuses the open window instead of sending it the share's POST, and the
	// file is lost on the way; all that arrives is the share's address.
	function receive(params: LaunchParams): Promise<void> {
		const handles = params.files ?? [];
		if (handles.length === 0) {
			if (isSharedTarget(params.targetURL)) target?.shareLost?.();
			return Promise.resolve();
		}
		const id = ++latest;
		if (!target) { waiting = handles; return Promise.resolve(); }
		return run(handles, target, id);
	}

	function subscribe(next: LaunchTarget): () => void {
		target = next;
		if (waiting) {
			const handles = waiting;
			waiting = null;
			void run(handles, next, latest);
		}
		if (!connected) {
			const queue = getQueue();
			if (queue) { connected = true; queue.setConsumer(params => { void receive(params); }); }
		}
		return () => { if (target === next) target = null; };
	}

	return { subscribe, receive };
}

export const launchHub = createLaunchHub(() => (window as Window & { launchQueue?: LaunchQueue }).launchQueue);
