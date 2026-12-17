import { SHARED_DIOR } from './sharedDior';

/** The small service worker that receives the files shared to the installed app (public/share-sw.js, v3.31.50), apart from
 *  the app's own: ready seconds after the first visit, instead of after the whole offline copy. Only in a real build. */
export function registerShareWorker(): void {
	if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
	navigator.serviceWorker.register('/share-sw.js', { scope: SHARED_DIOR.sharePath }).catch(() => { /* the app's own worker receives them too */ });
}
