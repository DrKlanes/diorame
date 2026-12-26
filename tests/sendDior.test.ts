// «Enviar al móvil» (v3.31.49): the parcel and the link. The REAL example drawing is packed and unpacked; the link the
// QR code carries is held against the REAL denylist of the service worker (vite.config.ts) and the app's own routes.
import { describe, expect, it, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { isReceiveLaunch, packDior, PARCEL_MAX_BYTES, PARCEL_VERSION, receiveLinkUrl, receiveRoomOf, unpackDior, type Parcel } from '../src/utils/sendDior';
import { diorText } from '../src/utils/diorFile';
import { inkSeedFor } from '../src/utils/strokeGenerators';
import { checksum, newSendRoom } from '../src/utils/sendLink';
import { isSharedLaunch, keepSharedDior, readSharedDior, SHARED_DIOR } from '../src/utils/sharedDior';
import { OWN_LOOK, type SentFraming } from '../src/utils/viewerFraming';
import { isConnectionTestLaunch, isViewerAddress } from '../src/constants/viewerScenes';

const ROOT = path.resolve(__dirname, '..');
const EXAMPLE = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/examples/diorame_onboarding.dior'), 'utf8'));
const SMALL = { name: 'ñandú', shapes: [{ id: 1, points: [{ x: 0, y: 0 }, { x: 10, y: 10 }] }] };
const text = (json: ArrayBuffer) => new TextDecoder().decode(json);
const FRAMING: SentFraming = { zoom: 2.4, x: 0.31, y: 0.7, screen: 0.46, ink: 1.3 };
const look = (focalMm: number | null) => ({ focalMm, framing: FRAMING });
const packed = async (project: unknown, focalMm: number | null = 35) => {
	const parcel = await packDior(project, look(focalMm));
	if (parcel === 'tooBig') throw new Error('too big');
	return parcel;
};

afterEach(() => { vi.unstubAllGlobals(); });

describe('the drawing, packed and unpacked', () => {
	it('the example scene arrives as its .dior would hold it, in under a third of its size, with the lens it was looked through', async () => {
		const parcel = await packed(EXAMPLE, 50);
		const raw = diorText(EXAMPLE);
		expect(raw.length).toBeLessThan(JSON.stringify(EXAMPLE).length);
		expect(parcel.meta).toMatchObject({ v: PARCEL_VERSION, gz: true, bytes: parcel.bytes.length, focalMm: 50 });
		expect(parcel.meta.raw).toBe(Buffer.byteLength(raw));
		expect(parcel.bytes.length).toBeLessThan(parcel.meta.raw / 3);
		const got = await unpackDior(parcel.bytes, parcel.meta);
		if (!got.ok) throw new Error(got.why);
		expect(got.focalMm).toBe(50);
		expect(got.framing).toEqual(FRAMING);
		expect(text(got.json)).toBe(raw);
	});

	it('the drawing that is open keeps its decimals, and an older Ink stroke leaves with the seed of its own line', async () => {
		const line = [{ x: 0.123456789, y: 1 / 3, pressure: 0.123456 }, { x: 20.987654321, y: 5 / 7, pressure: 0.5 }];
		const project = { shapes: [{ id: 'a', type: 'stroke', brushMode: 'ink', thickness: 8, zIndex: 0, color: '#000000', points: line, originalPoints: line }] };
		const was = structuredClone(project), parcel = await packed(project), got = await unpackDior(parcel.bytes, parcel.meta);
		expect(project).toEqual(was);
		const [stroke] = JSON.parse(got.ok ? text(got.json) : '{}').shapes;
		expect(stroke.inkSeed).toBe(inkSeedFor(line));
		expect(stroke.points[0]).toEqual({ x: 0.123, y: 0.333, pressure: 0.123 });
		expect(stroke.originalPoints[0]).toEqual({ x: 0.123457, y: 0.333333, pressure: 0.123 });
	});

	it('a browser that cannot compress sends it as it is, and it still arrives', async () => {
		vi.stubGlobal('CompressionStream', undefined);
		const parcel = await packed(SMALL);
		expect(parcel.meta.gz).toBe(false);
		expect(parcel.meta.bytes).toBe(parcel.meta.raw);
		const got = await unpackDior(parcel.bytes, parcel.meta);
		expect(got.ok && text(got.json)).toBe(JSON.stringify(SMALL));
	});

	it('what crosses the wire as JSON (a copy of the metadata, not the object) unpacks the same', async () => {
		const parcel = await packed(SMALL, null);
		const got = await unpackDior(parcel.bytes.slice(), JSON.parse(JSON.stringify(parcel.meta)));
		expect(got).toMatchObject({ ok: true, focalMm: null });
	});

	it('a drawing over the viewer\'s limit is not packed, and neither is one the browser cannot turn into text', async () => {
		expect(await packDior({ shapes: [], blob: 'x'.repeat(PARCEL_MAX_BYTES) })).toBe('tooBig');
		const loop: Record<string, unknown> = { shapes: [] };
		loop.self = loop;
		expect(await packDior(loop)).toBe('tooBig');
	});
});

describe('what arrives wrong is refused, and never thrown', () => {
	const refused = async (change: (parcel: Parcel) => [unknown, unknown]) => {
		const [bytes, meta] = change(await packed(SMALL));
		return unpackDior(bytes, meta);
	};

	it('one byte changed on the way', async () => {
		expect(await refused(p => { const b = p.bytes.slice(); b[b.length - 3] ^= 1; return [b, p.meta]; })).toEqual({ ok: false, why: 'damaged' });
	});
	it('one byte changed in a parcel that went uncompressed: only its checksum can tell', async () => {
		vi.stubGlobal('CompressionStream', undefined);
		expect(await refused(p => { const b = p.bytes.slice(); b[5] ^= 1; return [b, p.meta]; })).toEqual({ ok: false, why: 'damaged' });
	});
	it('cut short', async () => {
		expect(await refused(p => [p.bytes.slice(0, -1), p.meta])).toEqual({ ok: false, why: 'damaged' });
	});
	it('a parcel of a later Diorame says «newer», whatever else it brings', async () => {
		expect(await refused(p => [p.bytes, { v: PARCEL_VERSION + 1, shape: 'unknown' }])).toEqual({ ok: false, why: 'newer' });
	});
	it('no metadata, or not a parcel\'s, or not bytes', async () => {
		expect(await refused(p => [p.bytes, null])).toEqual({ ok: false, why: 'damaged' });
		expect(await refused(p => [p.bytes, 'hello'])).toEqual({ ok: false, why: 'damaged' });
		expect(await refused(p => [p.bytes, { ...p.meta, gz: 'yes' }])).toEqual({ ok: false, why: 'damaged' });
		expect(await refused(p => ['not bytes', p.meta])).toEqual({ ok: false, why: 'damaged' });
	});
	it('bytes that say they are compressed and are not', async () => {
		expect(await refused(p => { const b = new TextEncoder().encode('plain text'); return [b, { ...p.meta, bytes: b.length, sum: checksum(b) }]; })).toEqual({ ok: false, why: 'damaged' });
	});
	it('a few kilobytes that unpack into far more than they said: not read to the end', async () => {
		const bomb = new Uint8Array(gzipSync(Buffer.alloc(64 * 1024 * 1024)));
		expect(bomb.length).toBeLessThan(100_000);
		const meta = { v: PARCEL_VERSION, gz: true, bytes: bomb.length, sum: checksum(bomb), raw: 1000, focalMm: null };
		expect(await unpackDior(bomb, meta)).toEqual({ ok: false, why: 'damaged' });
		// And one that says the truth about a size over the limit is not even opened.
		expect(await unpackDior(bomb, { ...meta, raw: 64 * 1024 * 1024 })).toEqual({ ok: false, why: 'damaged' });
	});
	it('a stream that never ends is left as soon as it passes what the parcel said', async () => {
		let made = 0;
		vi.stubGlobal('DecompressionStream', class {
			writable = new WritableStream();
			readable = new ReadableStream({ pull(controller) { made++; controller.enqueue(new Uint8Array(65536)); } });
		});
		const p = await packed(SMALL);
		expect(await unpackDior(p.bytes, p.meta)).toEqual({ ok: false, why: 'damaged' });
		expect(made).toBeLessThan(8);
	});
	it('a lens that is not a number is no lens', async () => {
		const p = await packed(SMALL);
		for (const focalMm of ['35', -5, 0, Number.NaN, undefined]) expect(await unpackDior(p.bytes, { ...p.meta, focalMm })).toMatchObject({ ok: true, focalMm: null });
	});
	it('a framing that is not one, or a parcel from before there were any, is no framing', async () => {
		const p = await packed(SMALL), { framing: _, ...before } = p.meta;
		expect(await unpackDior(p.bytes, before)).toMatchObject({ ok: true, focalMm: 35, framing: null });
		for (const framing of ['2', 7, [], {}, { ...FRAMING, zoom: 0 }, { ...FRAMING, zoom: '2' }, { ...FRAMING, x: Number.NaN }, { ...FRAMING, y: 1e9 }, { ...FRAMING, screen: Infinity }, { ...FRAMING, ink: -1 }]) {
			expect(await unpackDior(p.bytes, { ...p.meta, framing }), JSON.stringify(framing)).toMatchObject({ ok: true, framing: null });
		}
	});
});

describe('the link of the QR code', () => {
	const room = newSendRoom();
	const link = new URL(receiveLinkUrl('https://diorame.dumaker.com', '/', room));
	/** What the service worker never answers with the precached shell: the real list, as vite.config.ts has it. */
	const config = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
	const denylist: RegExp[] = new Function(`return [${config.match(/navigateFallbackDenylist:\s*\[(.*)\],/)![1]}]`)();
	const offShell = (url: URL) => denylist.some(re => re.test(url.pathname + url.search));
	/** The rule of the viewer's pages (v3.31.50): from the network, with the precached shell only when there is none. */
	const rule = config.match(/urlPattern: (\(\{ request, url \}\) => .*),\r?\n\s*handler: 'NetworkOnly',\r?\n\s*options: \{[\s\S]{0,500}?cache: 'no-cache'[\s\S]{0,120}?precacheFallback: \{ fallbackURL: '\/index\.html' \}/)![1];
	const withSpare: (asked: { request: { mode: string }; url: URL }) => boolean = new Function(`return ${rule}`)();

	it('opens the viewer asked to receive, with the room after the #, and not the connection test', () => {
		expect(isViewerAddress(link.search)).toBe(true);
		expect(isReceiveLaunch(link.search)).toBe(true);
		expect(receiveRoomOf(link.hash)).toBe(room);
		expect(link.search).not.toContain(room);
		expect(isConnectionTestLaunch(link.search)).toBe(false);
		expect(isConnectionTestLaunch('?conexion=1')).toBe(true);
		expect(isSharedLaunch(link.search)).toBe(false);
	});

	it('always comes whole from the network: a phone with an older Diorame kept would open a viewer that cannot receive', () => {
		expect(denylist.length).toBeGreaterThan(0);
		expect(offShell(link)).toBe(true);
		expect(withSpare({ request: { mode: 'navigate' }, url: link })).toBe(false);
	});

	it('the viewer\'s other addresses are not asked to receive; they come from the network and still open without it (v3.31.50)', () => {
		for (const search of ['?ver=1', '?ver', '?ver&compartido', '?ver=diorama-3d']) {
			expect(isReceiveLaunch(search)).toBe(false);
			const url = new URL(`https://diorame.dumaker.com/${search}`);
			expect(offShell(url)).toBe(true);
			expect(withSpare({ request: { mode: 'navigate' }, url })).toBe(true);
		}
		// The editor opens on what is kept, as always.
		const editor = new URL('https://diorame.dumaker.com/');
		expect(offShell(editor)).toBe(false);
		expect(withSpare({ request: { mode: 'navigate' }, url: editor })).toBe(false);
		// The connection test is not the viewer.
		expect(isReceiveLaunch('?conexion=recibir')).toBe(false);
		expect(isReceiveLaunch('?conexion=1')).toBe(false);
	});

	it('a link that lost its room has none', () => {
		expect(receiveRoomOf('')).toBeNull();
		expect(receiveRoomOf('#short')).toBeNull();
	});
});

describe('a drawing that arrived is kept as a shared one is', () => {
	function fakeCaches() {
		const kept = new Map<string, Response>();
		const state = { full: false };
		const storage = { async open(name: string) {
			return {
				async put(key: string, res: Response) { if (state.full) throw new Error('QuotaExceededError'); kept.set(`${name}|${key}`, res); },
				async match(key: string) { return kept.get(`${name}|${key}`)?.clone(); },
			};
		} };
		return { storage: storage as unknown as CacheStorage, kept, state };
	}

	it('the viewer reads it back at the address a share opens: reloading shows the same drawing', async () => {
		const { storage, kept } = fakeCaches();
		const parcel = await packed(SMALL);
		const got = await unpackDior(parcel.bytes, parcel.meta);
		if (!got.ok) throw new Error(got.why);
		expect(await keepSharedDior(got.json, got, storage)).toBe(true);
		expect([...kept.keys()]).toEqual([`${SHARED_DIOR.cache}|${SHARED_DIOR.key}`]);
		const back = await readSharedDior(storage);
		expect(back.kind === 'file' && text(back.bytes)).toBe(JSON.stringify(SMALL));
		// With the lens and the framing it was sent with: a reload shows it as it was, not as the file opens.
		expect(back).toMatchObject({ kind: 'file', focalMm: 35, framing: FRAMING });
		await keepSharedDior(got.json, OWN_LOOK, storage);
		expect(await readSharedDior(storage)).toMatchObject({ kind: 'file', focalMm: null, framing: null });
		expect(isSharedLaunch(new URL(SHARED_DIOR.action, 'https://diorame.dumaker.com').search)).toBe(true);
	});

	it('a browser that keeps nothing says so, and nothing is thrown', async () => {
		const { storage, state } = fakeCaches();
		state.full = true;
		expect(await keepSharedDior(new ArrayBuffer(8), OWN_LOOK, storage)).toBe(false);
		expect(await keepSharedDior(new ArrayBuffer(8), OWN_LOOK, undefined)).toBe(false);
		expect(await keepSharedDior(new ArrayBuffer(0), OWN_LOOK, fakeCaches().storage)).toBe(false);
	});
});
