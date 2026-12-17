// Reading a PSD when its reader cannot be loaded (v3.31.48, utils/psdImport.ts). The reader's chunks are out of the
// offline precache and are asked from the network under the names of the running version: after a deploy, a tab that was
// already open asks for files that are gone. Until v3.31.47 that came out as «No se pudo leer el PSD», which blames the
// file; now it is its own outcome, and the caller offers to reload. Node has no Worker, so these run the main-thread path.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readPsdFile } from '../src/utils/psdImport';

type Reader = Awaited<typeof import('../src/utils/psdCompose')>;
const psd = (bytes = [56, 66, 80, 83]) => new File([new Uint8Array(bytes)], 'dibujo.psd');
const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/psdCompose-C3ZqbiHC.js'));

afterEach(() => { vi.unstubAllGlobals(); });

describe('readPsdFile · the reader', () => {
	it('a reader that cannot be loaded is «unavailable», not an unreadable file', async () => {
		vi.stubGlobal('OffscreenCanvas', class {});
		expect(await readPsdFile(psd(), gone)).toEqual({ kind: 'unavailable' });
	});

	it('a reader that loads gets the file\'s bytes, and its answer comes back as it is', async () => {
		vi.stubGlobal('OffscreenCanvas', class {});
		let seen: number[] = [];
		const reader = { composePsd: async (buffer: ArrayBuffer) => { seen = [...new Uint8Array(buffer)]; return { kind: 'empty' as const }; } } as unknown as Reader;
		expect(await readPsdFile(psd([1, 2, 3]), async () => reader)).toEqual({ kind: 'empty' });
		expect(seen).toEqual([1, 2, 3]);
	});

	it('a file the reader gives up on is still «read»: only the missing reader is «unavailable»', async () => {
		vi.stubGlobal('OffscreenCanvas', class {});
		const reader = { composePsd: async () => ({ kind: 'read' as const }) } as unknown as Reader;
		expect(await readPsdFile(psd(), async () => reader)).toEqual({ kind: 'read' });
	});

	it('a PSD over the size it can open, with the reader gone: the version is blamed, not the file (v3.31.50)', async () => {
		const heavy = { name: 'pesado.psd', size: 400 * 1024 ** 2 } as File;
		expect(await readPsdFile(heavy, gone)).toEqual({ kind: 'unavailable' });
		expect(await readPsdFile(heavy, async () => ({}) as Reader)).toEqual({ kind: 'tooBig' });
	});

	it('what never reaches the reader does not ask for it: a file over the limit, a browser without OffscreenCanvas', async () => {
		const load = vi.fn(gone);
		expect(await readPsdFile({ name: 'enorme.psd', size: 2 * 1024 ** 3 } as File, load)).toEqual({ kind: 'tooBig' });
		expect(await readPsdFile(psd(), load)).toEqual({ kind: 'read' });
		expect(load).not.toHaveBeenCalled();
	});
});
