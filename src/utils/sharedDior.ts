// A .dior shared to the installed app («Compartir → Diorame», v3.31.45). The service worker's part
// (public/share-target.js) keeps the file in a cache of its own and sends the window to `/?ver&compartido`; the
// diorama viewer reads it back here. One slot, kept until the next share: reloading the page opens the same drawing.
// The names are also in public/share-target.js and public/manifest.webmanifest: tests/shareTarget.test.ts ties them.
export const SHARED_DIOR = {
	/** The address the share arrives at and the viewer opens with: manifest.share_target.action. */
	action: '/?ver&compartido',
	param: 'compartido',
	cache: 'diorame-shared',
	key: '/__shared.dior',
	maxBytes: 50 * 1024 * 1024,
} as const;

export type SharedDior =
	| { kind: 'file'; bytes: ArrayBuffer }
	| { kind: 'tooBig' }
	/** Nothing kept: the share brought no file, or the page was opened by hand. */
	| { kind: 'none' };

/** True when the page address is the one a share opens. */
export const isSharedLaunch = (search: string): boolean => new URLSearchParams(search).has(SHARED_DIOR.param);

/** What the last share left. Never throws: a browser without cache storage, or one that refuses it, has nothing. */
export async function readSharedDior(storage: CacheStorage | undefined = globalThis.caches): Promise<SharedDior> {
	try {
		const kept = await (await storage!.open(SHARED_DIOR.cache)).match(SHARED_DIOR.key);
		if (!kept) return { kind: 'none' };
		if (kept.headers.get('X-Dior-Too-Big')) return { kind: 'tooBig' };
		const bytes = await kept.arrayBuffer();
		return bytes.byteLength === 0 ? { kind: 'none' } : { kind: 'file', bytes };
	} catch {
		return { kind: 'none' };
	}
}

/** Drops what the last share left: a file that turned out not to be a drawing is not kept for the next visit. */
export async function forgetSharedDior(storage: CacheStorage | undefined = globalThis.caches): Promise<void> {
	try { await (await storage!.open(SHARED_DIOR.cache)).delete(SHARED_DIOR.key); } catch { /* nothing kept, nothing to drop */ }
}
