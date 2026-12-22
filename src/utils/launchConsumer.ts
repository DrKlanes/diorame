// Desktop PWA: .dior opened from the OS (manifest file_handlers). With launch_handler «focus-existing» (v3.27.1) every
// double click arrives at the window already open, so launches repeat for the whole life of the app: the launchQueue
// consumer is set ONCE, and the app subscribes to it. A launch that finds nobody subscribed waits (only the last one),
// and the last launch always wins: an earlier one still being read is dropped.
import type { ProjectFileHandle } from './projectFile';
import { isSharedLaunch } from './sharedDior';
import { isViewerAddress } from '../constants/viewerScenes';
import { platform } from '../platform';

export type LaunchedFile = { file: File; handle: ProjectFileHandle };

export type LaunchTarget = {
	/** one file: open it. `isCurrent` turns false when a newer launch arrives while this one is still being read */
	one(launched: LaunchedFile, isCurrent: () => boolean): void;
	/** several files in one launch: show them, open none */
	many(launched: LaunchedFile[]): void;
	/** a file shared to the app (manifest share_target) reached a window already open: its file did not come with it */
	shareLost?(): void;
	/** a viewer link (`?ver…`) the window was handed instead of being taken to it (v3.31.60): the last one, if nobody was there yet */
	viewer?(link: URL): void;
};

export type LaunchParams = { files?: readonly ProjectFileHandle[]; targetURL?: string };
export type LaunchQueue = { setConsumer(cb: (params: LaunchParams) => void): void };

const linkOf = (url: string | undefined): URL | null => { try { return url ? new URL(url) : null; } catch { return null; } };

const LAST_LINK = 'diorame-last-link';
/** Chromium sends a page its last launch again when it is reloaded (v3.31.60): without this, F5 would open the last link once more. */
export function createReplayGuard(reloaded: boolean, store: Pick<Storage, 'getItem' | 'setItem'> | undefined) {
	let first = true;
	return (href: string): boolean => {
		const again = first && reloaded;
		first = false;
		try {
			if (again && store?.getItem(LAST_LINK) === href) return true;
			store?.setItem(LAST_LINK, href);
		} catch { /* storage refused: the link counts as new */ }
		return false;
	};
}

export function createLaunchHub(getQueue: () => LaunchQueue | undefined, isReplay: (href: string) => boolean = () => false) {
	let connected = false;
	let target: LaunchTarget | null = null;
	let waiting: readonly ProjectFileHandle[] | null = null;
	let waitingLink: URL | null = null;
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
	// file is lost on the way; all that arrives is the share's address. So is a link to the viewer (v3.31.60): opened with
	// the app's window there, Chromium drops the navigation and only tells the window.
	function receive(params: LaunchParams): Promise<void> {
		const handles = params.files ?? [];
		if (handles.length === 0) {
			const link = linkOf(params.targetURL);
			if (!link || isReplay(link.href)) return Promise.resolve();
			if (isSharedLaunch(link.search)) target?.shareLost?.();
			else if (isViewerAddress(link.search)) { if (target) target.viewer?.(link); else waitingLink = link; }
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
		if (waitingLink) {
			const link = waitingLink;
			waitingLink = null;
			next.viewer?.(link);
		}
		if (!connected) {
			const queue = getQueue();
			if (queue) { connected = true; queue.setConsumer(params => { void receive(params); }); }
		}
		return () => { if (target === next) target = null; };
	}

	return { subscribe, receive };
}

const reloaded = () => (performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
const session = () => { try { return window.sessionStorage; } catch { return undefined; } };

export const launchHub = createLaunchHub(
	() => platform.files.launchQueue(),
	typeof window === 'undefined' ? undefined : createReplayGuard(reloaded(), session()),
);
