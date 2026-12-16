// «Compartir → Diorame» (v3.31.45). Three places must agree and none imports another: the manifest (where Android sends
// the share), the service worker's script (public/share-target.js, a classic script) and the viewer's reader
// (src/utils/sharedDior.ts). Here the REAL script runs, as text, against real multipart requests built from what the
// manifest declares, and the REAL reader reads what it left: a wrong address, field, cache or key on any side fails.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SHARED_DIOR, forgetSharedDior, isSharedLaunch, readSharedDior } from '../src/utils/sharedDior';
import { isViewerAddress, viewerSceneNameOf } from '../src/constants/viewerScenes';

const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://diorame.test';
const SCRIPT = fs.readFileSync(path.join(ROOT, 'public/share-target.js'), 'utf8');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8'));
const TARGET = MANIFEST.share_target;
const EXAMPLE = fs.readFileSync(path.join(ROOT, 'public/examples/diorame_onboarding.dior'));

/** Cache storage as the script and the reader use it: open, put, match, delete. `full` = no room for another put. */
function fakeCaches(broken = false) {
	const stores = new Map<string, Map<string, Response>>();
	const state = { full: false };
	const storage = {
		async open(name: string) {
			if (broken) throw new Error('no storage');
			let store = stores.get(name);
			if (!store) stores.set(name, store = new Map());
			const kept = store;
			return {
				async put(key: string, res: Response) { if (state.full) throw new Error('QuotaExceededError'); kept.set(key, res); },
				async match(key: string) { return kept.get(key)?.clone(); },
				async delete(key: string) { return kept.delete(key); },
			};
		},
	};
	return { storage: storage as unknown as CacheStorage, stores, state };
}

/** The service worker's script, run as it is served, with the page's globals it uses. */
function worker(caches: CacheStorage) {
	let onFetch: ((event: { request: Request; respondWith(answer: Promise<Response>): void }) => void) | null = null;
	const self = { location: { origin: ORIGIN }, addEventListener: (type: string, handler: typeof onFetch) => { if (type === 'fetch') onFetch = handler; } };
	vm.runInNewContext(SCRIPT, { self, caches, Response, URL });
	/** The answer to a request, or null when the script leaves it to the network. */
	return async (request: Request): Promise<Response | null> => {
		let answer: Promise<Response> | null = null;
		onFetch!({ request, respondWith(p) { answer = p; } });
		return answer;
	};
}

/** A share as the browser sends it: a form POST to the manifest's action. */
function share(parts: [string, string | File][], address: string = TARGET.action): Request {
	const body = new FormData();
	for (const [name, value] of parts) body.append(name, value);
	return new Request(ORIGIN + address, { method: 'POST', body });
}
const diorFile = (name = 'dibujo.dior', bytes: Uint8Array<ArrayBuffer> = new Uint8Array(EXAMPLE)) => new File([bytes], name, { type: 'application/octet-stream' });

describe('the manifest, the script and the viewer name the same share', () => {
	it('the manifest sends a file by POST to the address the viewer opens with', () => {
		expect(TARGET.action).toBe(SHARED_DIOR.action);
		expect(TARGET.method).toBe('POST');
		expect(TARGET.enctype).toBe('multipart/form-data');
		expect(TARGET.params.files).toHaveLength(1);
		// A .dior has no type of its own: file managers hand it over as a generic binary file.
		expect(TARGET.params.files[0].accept).toContain('application/octet-stream');
		expect(TARGET.params.files[0].accept).not.toContain('*/*');
	});
	it('that address opens the viewer, names no scene and is told apart from a link', () => {
		const search = new URL(ORIGIN + TARGET.action).search;
		expect(isViewerAddress(search)).toBe(true);   // what App.tsx opens the viewer on
		expect(viewerSceneNameOf(search)).toBeNull();
		expect(isSharedLaunch(search)).toBe(true);
		expect(isSharedLaunch('?ver=1')).toBe(false);
		expect(isSharedLaunch('?ver=diorama-3d')).toBe(false);
		expect(new URL(ORIGIN + TARGET.action).pathname).toBe(MANIFEST.scope);
	});
});

describe('a .dior shared to the app reaches the viewer', () => {
	it('the bytes the viewer reads are the ones that were shared, whatever the file is called', async () => {
		const { storage } = fakeCaches();
		const answer = await worker(storage)(share([[TARGET.params.files[0].name, diorFile('Bosque 森 de niebla ñ.dior')]]));
		expect(answer!.status).toBe(303);
		expect(answer!.headers.get('location')).toBe(ORIGIN + SHARED_DIOR.action);
		const got = await readSharedDior(storage);
		expect(got.kind).toBe('file');
		if (got.kind !== 'file') return;
		expect(Buffer.from(got.bytes).equals(EXAMPLE)).toBe(true);
	});
	it('reading does not use the file up: a reload opens the same drawing', async () => {
		const { storage } = fakeCaches();
		await worker(storage)(share([['dior', diorFile()]]));
		expect((await readSharedDior(storage)).kind).toBe('file');
		expect((await readSharedDior(storage)).kind).toBe('file');
	});
	it('the file is found whatever its field is called, among text fields', async () => {
		const { storage } = fakeCaches();
		await worker(storage)(share([['title', 'dibujo.dior'], ['otro', diorFile()]]));
		expect((await readSharedDior(storage)).kind).toBe('file');
	});
	it('a new share replaces the one before', async () => {
		const { storage } = fakeCaches();
		const send = worker(storage);
		await send(share([['dior', diorFile('uno.dior')]]));
		await send(share([['dior', diorFile('dos.dior', new Uint8Array([1, 2, 3]))]]));
		const got = await readSharedDior(storage);
		expect(got.kind === 'file' && got.bytes.byteLength).toBe(3);
	});
	it('of several files shared at once, the first opens', async () => {
		const { storage } = fakeCaches();
		await worker(storage)(share([['dior', diorFile('uno.dior', new Uint8Array([7]))], ['dior', diorFile('dos.dior', new Uint8Array([8, 9]))]]));
		const got = await readSharedDior(storage);
		expect(got.kind === 'file' && [...new Uint8Array(got.bytes)]).toEqual([7]);
	});
});

describe('a share that brings no file never shows the previous drawing', () => {
	it('only text arrives (Chrome for Android dropped the file for a while): the window still opens, with nothing kept', async () => {
		const { storage } = fakeCaches();
		const send = worker(storage);
		await send(share([['dior', diorFile()]]));
		const answer = await send(share([['title', 'dibujo.dior']]));
		expect(answer!.status).toBe(303);
		expect(await readSharedDior(storage)).toEqual({ kind: 'none' });
	});
	it('a multipart body with no parts at all (the 75 bytes Android sent)', async () => {
		const { storage } = fakeCaches();
		const send = worker(storage);
		await send(share([['dior', diorFile()]]));
		const empty = new Request(ORIGIN + TARGET.action, { method: 'POST', headers: { 'Content-Type': 'multipart/form-data; boundary=----x' }, body: '------x--\r\n' });
		const answer = await send(empty);
		expect(answer!.status).toBe(303);
		expect(await readSharedDior(storage)).toEqual({ kind: 'none' });
	});
	it('a body that is not a form at all (desktop Chrome throws on one with no parts)', async () => {
		const { storage } = fakeCaches();
		const send = worker(storage);
		await send(share([['dior', diorFile()]]));
		const broken = new Request(ORIGIN + TARGET.action, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'x' });
		await expect(broken.clone().formData()).rejects.toThrow();
		const answer = await send(broken);
		expect(answer!.status).toBe(303);
		expect(await readSharedDior(storage)).toEqual({ kind: 'none' });
	});
	it('a share that does not fit: the window opens with nothing, not with the drawing shared before', async () => {
		const { storage, state } = fakeCaches();
		const send = worker(storage);
		await send(share([['dior', diorFile('uno.dior')]]));
		state.full = true;
		const answer = await send(share([['dior', diorFile('dos.dior', new Uint8Array([1, 2, 3]))]]));
		expect(answer!.status).toBe(303);
		expect(await readSharedDior(storage)).toEqual({ kind: 'none' });
	});
	it('an empty file is nothing', async () => {
		const { storage } = fakeCaches();
		await worker(storage)(share([['dior', diorFile('vacio.dior', new Uint8Array(0))]]));
		expect(await readSharedDior(storage)).toEqual({ kind: 'none' });
	});
});

describe('limits and refusals', () => {
	it('a file over the viewer\'s limit is not kept, and the viewer is told why', async () => {
		const { storage, stores } = fakeCaches();
		const send = worker(storage);
		await send(share([['dior', diorFile('justo.dior', new Uint8Array(SHARED_DIOR.maxBytes))]]));
		expect((await readSharedDior(storage)).kind).toBe('file');
		await send(share([['dior', diorFile('grande.dior', new Uint8Array(SHARED_DIOR.maxBytes + 1))]]));
		expect(await readSharedDior(storage)).toEqual({ kind: 'tooBig' });
		const kept = await stores.get(SHARED_DIOR.cache)!.get(SHARED_DIOR.key)!.clone().arrayBuffer();
		expect(kept.byteLength).toBe(0);
	});
	it('no cache storage: the window still opens, and the viewer has nothing', async () => {
		const { storage } = fakeCaches(true);
		const answer = await worker(storage)(share([['dior', diorFile()]]));
		expect(answer!.status).toBe(303);
		expect(await readSharedDior(storage)).toEqual({ kind: 'none' });
		expect(await readSharedDior(undefined)).toEqual({ kind: 'none' });
	});
	it('a file that turned out not to be a drawing is dropped, and dropping never throws', async () => {
		const { storage } = fakeCaches();
		await worker(storage)(share([['dior', diorFile('foto.bin', new Uint8Array([1, 2, 3]))]]));
		expect((await readSharedDior(storage)).kind).toBe('file');
		await forgetSharedDior(storage);
		expect(await readSharedDior(storage)).toEqual({ kind: 'none' });
		await expect(forgetSharedDior(fakeCaches(true).storage)).resolves.toBeUndefined();
		await expect(forgetSharedDior(undefined)).resolves.toBeUndefined();
	});
	it('nothing else is intercepted: the page, other addresses and other sites go to the network', async () => {
		const { storage, stores } = fakeCaches();
		const send = worker(storage);
		expect(await send(new Request(ORIGIN + TARGET.action))).toBeNull();
		expect(await send(share([['dior', diorFile()]], '/?ver'))).toBeNull();
		expect(await send(share([['dior', diorFile()]], '/'))).toBeNull();
		expect(await send(share([['dior', diorFile()]], '/otra?ver&compartido'))).toBeNull();
		expect(await send(new Request('https://otro.test' + TARGET.action, { method: 'POST', body: 'x' }))).toBeNull();
		expect(stores.size).toBe(0);
	});
});
