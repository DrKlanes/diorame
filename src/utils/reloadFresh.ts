// Reloading onto the newest version. A plain reload brings back the app shell the service worker has in its
// precache: the same version that just failed, however many times it is pressed. With `registerType: 'prompt'` a newer
// worker waits for the «Recargar» of the update toast, and the error screen has no toast (it replaces the whole app).
// So: look for a new version, let it finish installing, tell it to take over, and only then reload. Every wait has a
// limit, and any failure (no service worker, no network) ends in the plain reload this replaces.
// Installing a version downloads its offline copy (3,1 MB): 10 s was short on mobile data or in Safari, and the old shell
// came back. Whoever calls this keeps the button disabled until the page goes.
const CHECK_MS = 4000;
const INSTALL_MS = 25000;
const TAKEOVER_MS = 3000;
const SAVE_MS = 10000;

/** What the editor needs done before the page goes (hooks/useSaveBeforeReload.ts); nothing without an editor. */
let save: (() => Promise<void>) | null = null;
export function setSaveBeforeReload(work: (() => Promise<void>) | null): void { save = work; }

type Workers = Pick<ServiceWorkerContainer, 'getRegistration' | 'addEventListener' | 'removeEventListener'>;

const within = (work: Promise<unknown>, ms: number) => new Promise<void>(resolve => {
	const timer = setTimeout(resolve, ms);
	const done = () => { clearTimeout(timer); resolve(); };
	work.then(done, done);
});

const installed = (worker: ServiceWorker) => new Promise<void>(resolve => {
	const check = () => { if (worker.state !== 'installing') { worker.removeEventListener('statechange', check); resolve(); } };
	worker.addEventListener('statechange', check);
	check();
});

export async function reloadFresh(
	workers: Workers | undefined = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker,
	reload: () => void = () => window.location.reload(),
): Promise<void> {
	try {
		const registration = await workers?.getRegistration();
		if (workers && registration) {
			if (!registration.waiting && !registration.installing) await within(registration.update(), CHECK_MS);
			const next = registration.waiting ?? registration.installing;
			if (next) {
				await within(installed(next), INSTALL_MS);
				if (next.state === 'installed') {
					const taken = new Promise<void>(resolve => {
						const done = () => { workers.removeEventListener('controllerchange', done); resolve(); };
						workers.addEventListener('controllerchange', done);
					});
					next.postMessage({ type: 'SKIP_WAITING' });
					await within(taken, TAKEOVER_MS);
				}
			}
		}
	} catch { /* a plain reload */ }
	reload();
}

/** One reload at a time: the button and the new worker taking over both ask for it, and the browser would ask the user twice. */
let leaving: Promise<void> | null = null;

/** For a button: the same, and it resolves only if the page is still here a while after. With unsaved changes the browser
 *  asks before leaving, and whoever says no needs the button back. */
export function reloadOrStay(reloading: () => Promise<void> = reloadFresh): Promise<void> {
	return leaving ??= (async () => {
		// Not written (a full disk): the drawing still counts as unsaved, and the browser asks before leaving.
		if (save) await within(save(), SAVE_MS);
		await reloading();
		await new Promise(resolve => { setTimeout(resolve, 4000); });
	})().finally(() => { leaving = null; });
}
