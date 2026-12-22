// A .dior shared to the installed app («Compartir → Diorame», v3.31.45). The manifest sends it to `/compartir/`; a service
// worker (public/share-target.js) keeps the file in a cache of its own and sends the window to `/?ver&compartido`; the
// diorama viewer reads it back here. One slot, kept until the next share: reloading the page opens the same drawing.
// The names are also in public/share-target.js and public/manifest.webmanifest: tests/shareTarget.test.ts ties them.
import { readTablePick } from './tablePick';
import { readFraming, type SentLook } from './viewerFraming';

export const SHARED_DIOR = {
	/** Where the manifest sends a share (share_target.action), and the scope of the worker that answers it (v3.31.50). */
	target: '/compartir/?compartido',
	sharePath: '/compartir/',
	/** The address the viewer opens it at. Until v3.31.49, also the one shares were sent to: old installs still use it. */
	action: '/?ver&compartido',
	param: 'compartido',
	cache: 'diorame-shared',
	key: '/__shared.dior',
	maxBytes: 50 * 1024 * 1024,
} as const;

const FOCAL_HEADER = 'X-Dior-Focal-Mm', FRAMING_HEADER = 'X-Dior-Framing', TABLE_HEADER = 'X-Dior-Table';

export type SharedDior =
	/** With the lens and the framing it was sent with («Enviar al móvil»); null for a shared file, which opens with its own. */
	| ({ kind: 'file'; bytes: ArrayBuffer } & SentLook)
	| { kind: 'tooBig' }
	/** Nothing kept: the share brought no file, or the page was opened by hand. */
	| { kind: 'none' };

/** True when the page address is the one a share opens. */
export const isSharedLaunch = (search: string): boolean => new URLSearchParams(search).has(SHARED_DIOR.param);

const readIn = <V>(header: string | null, read: (raw: unknown) => V | null): V | null => { try { return header ? read(JSON.parse(header)) : null; } catch { return null; } };

/** What the last share left. Never throws: a browser without cache storage, or one that refuses it, has nothing. */
export async function readSharedDior(storage: CacheStorage | undefined = globalThis.caches): Promise<SharedDior> {
	try {
		const kept = await (await storage!.open(SHARED_DIOR.cache)).match(SHARED_DIOR.key);
		if (!kept) return { kind: 'none' };
		if (kept.headers.get('X-Dior-Too-Big')) return { kind: 'tooBig' };
		const bytes = await kept.arrayBuffer();
		const mm = Number(kept.headers.get(FOCAL_HEADER));
		return bytes.byteLength === 0 ? { kind: 'none' } : { kind: 'file', bytes, focalMm: Number.isFinite(mm) && mm > 0 ? mm : null, framing: readIn(kept.headers.get(FRAMING_HEADER), readFraming), table: readIn(kept.headers.get(TABLE_HEADER), readTablePick) };
	} catch {
		return { kind: 'none' };
	}
}

/** Keeps a drawing that arrived another way («Enviar al móvil», v3.31.49) in the same slot, with the lens and the
 *  framing it was sent with: reloading the page, or coming back to a tab the phone had dropped, opens it again at `SHARED_DIOR.action`, as it
 *  was. False when the browser keeps nothing. */
export async function keepSharedDior(bytes: ArrayBuffer, look: SentLook, storage: CacheStorage | undefined = globalThis.caches): Promise<boolean> {
	try {
		if (bytes.byteLength === 0 || bytes.byteLength > SHARED_DIOR.maxBytes) return false;
		const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' };
		if (look.focalMm !== null) headers[FOCAL_HEADER] = String(look.focalMm);
		if (look.framing !== null) headers[FRAMING_HEADER] = JSON.stringify(look.framing);
		if (look.table) headers[TABLE_HEADER] = JSON.stringify(look.table);
		await (await storage!.open(SHARED_DIOR.cache)).put(SHARED_DIOR.key, new Response(bytes, { headers }));
		return true;
	} catch {
		return false;
	}
}

/** Drops what the last share left: a file that turned out not to be a drawing is not kept for the next visit. */
export async function forgetSharedDior(storage: CacheStorage | undefined = globalThis.caches): Promise<void> {
	try { await (await storage!.open(SHARED_DIOR.cache)).delete(SHARED_DIOR.key); } catch { /* nothing kept, nothing to drop */ }
}
