// «Ponerlo en la mesa» (v3.32.0): who is offered it, the link that carries it to another device and the file Apple's viewer
// opens. The pixels, the camera and WebXR are not here: they need a browser (REFERENCE.md §8, «The table»).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { betterBrowser, isTableLaunch, opensQuickLook, tableWay } from '../src/utils/tableLaunch';
import { rememberedUnder, rememberUnder, readTablePick } from '../src/utils/tablePick';
import { packDior, unpackDior, type Parcel } from '../src/utils/sendDior';
import { forgetSharedDior, keepSharedChoice, keepSharedDior, readSharedDior } from '../src/utils/sharedDior';
import { isReceiveLaunch, receiveLinkUrl, receiveRoomOf } from '../src/utils/sendDior';
import { newSendRoom } from '../src/utils/sendLink';
import { readEntry } from '../src/utils/sendWindow';
import { usdzOf } from '../src/components/strata/table/usdzZip';
import { buildUsdz } from '../src/components/strata/table/usdz';
import { LOOP, moteAt, motesOf, wiggleAt, WIGGLE_FPS } from '../src/components/strata/table/tableFx';
import { standing } from '../src/components/strata/table/tablePlans';
import type { DiorProject } from '../src/components/strata/canvas/diorRender';
import type { Layout } from '../src/components/strata/table/tableLayout';

afterEach(() => { vi.unstubAllGlobals(); });

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const PIXEL = 'Mozilla/5.0 (Linux; Android 15; Pixel 8a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';

describe('who is offered the table', () => {
	it('the address asks for it', () => {
		for (const search of ['?mesa', '?ver&mesa', '?ver&conexion=recibir&mesa']) expect(isTableLaunch(search)).toBe(true);
		for (const search of ['', '?ver', '?ver=mesa', '?ver&conexion=recibir']) expect(isTableLaunch(search)).toBe(false);
	});

	it('Apple: Safari says so; Chrome on an iPad does not, and opens it all the same; a page inside another app does not', () => {
		const iPad = { platform: 'MacIntel', maxTouchPoints: 5 }, phone = { platform: 'iPhone', maxTouchPoints: 5 };
		expect(opensQuickLook({ userAgent: MAC + 'Version/18.0 Safari/605.1.15', ...iPad }, true)).toBe(true);
		expect(opensQuickLook({ userAgent: MAC + 'CriOS/143.0 Safari/604.1', ...iPad }, false)).toBe(true);
		expect(opensQuickLook({ userAgent: IPHONE + 'CriOS/143.0 Mobile/15E148 Safari/604.1', ...phone }, false)).toBe(true);
		expect(opensQuickLook({ userAgent: IPHONE + 'Mobile/15E148 Instagram 350.0', ...phone }, false)).toBe(false);
		// A Mac says it can too: it would only download the file.
		expect(opensQuickLook({ userAgent: MAC + 'Version/18.0 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 0 }, true)).toBe(false);
	});

	it('Android: only with augmented reality; never a computer nor a headset', async () => {
		vi.stubGlobal('document', { createElement: () => ({ relList: { supports: () => false } }) });
		const on = (userAgent: string, xr?: { isSessionSupported: () => Promise<boolean> }) => { vi.stubGlobal('navigator', { userAgent, platform: 'Linux armv81', maxTouchPoints: 5, xr }); return tableWay(); };
		const yes = { isSessionSupported: async () => true };
		expect(await on(PIXEL, yes)).toBe('android');
		expect(await on(PIXEL, { isSessionSupported: async () => false })).toBeNull();
		expect(await on(PIXEL, { isSessionSupported: async () => { throw new Error('blocked'); } })).toBeNull();
		expect(await on(PIXEL)).toBeNull();
		expect(await on('Mozilla/5.0 (Linux; Android 14; Quest 3) OculusBrowser/38.0', yes)).toBeNull();
		expect(await on('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0', yes)).toBeNull();
	});
});

describe('where the table cannot open (v3.32.5)', () => {
	const at = (userAgent: string, platform = 'iPhone', maxTouchPoints = 5) => betterBrowser({ userAgent, platform, maxTouchPoints });
	it('another browser of the same device can: said with its name; where none would, nothing is promised', () => {
		expect(at('Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 400.0')).toBe('safari');
		expect(at('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Instagram 400.0', 'MacIntel')).toBe('safari');
		expect(at('Mozilla/5.0 (Linux; Android 16; Pixel 8a Build/X; wv) Chrome/158.0 Mobile Safari/537.36 Instagram 400.0', 'Linux')).toBe('chrome');
		expect(at('Mozilla/5.0 (Android 16; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0', 'Linux')).toBe('chrome');
		// Chrome itself on a phone without ARCore, and a computer.
		expect(at('Mozilla/5.0 (Linux; Android 10; K) Chrome/158.0 Mobile Safari/537.36', 'Linux')).toBeNull();
		expect(at('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/158.0', 'Win32', 10)).toBeNull();
		expect(at('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 'MacIntel', 0)).toBeNull();
	});
});

describe('what was chosen is there the next time (v3.32.5)', () => {
	const kept = new Map<string, string>();
	const local = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
	afterEach(() => { kept.clear(); vi.unstubAllGlobals(); });

	it('the device keeps what was changed under the drawing, and only that', () => {
		vi.stubGlobal('localStorage', local);
		const usual = { shadow: true, marks: true, spread: 1 };
		expect(rememberedUnder()).toEqual(usual);
		// Somebody sent it without shadow; here only the marks were taken off.
		rememberUnder({ ...usual, shadow: false }, { shadow: false, marks: false, spread: 1 });
		expect(rememberedUnder()).toEqual({ ...usual, marks: false });
		rememberUnder({ ...usual, marks: false }, { ...usual, marks: false, spread: 3 });
		expect(rememberedUnder()).toEqual({ shadow: true, marks: false, spread: 3 });
	});

	it('a browser that keeps nothing, or kept something else, opens as usual', () => {
		expect(rememberedUnder()).toEqual({ shadow: true, marks: true, spread: 1 });
		vi.stubGlobal('localStorage', local);
		for (const raw of ['{', '7', 'null', '{"marks":"no"}', '{"spread":9}']) { kept.set('diorame-table', raw); expect(rememberedUnder()).toEqual({ shadow: true, marks: true, spread: 1 }); }
	});

	it('a drawing that arrived comes back after a reload as it was left; another one does not take its choice', async () => {
		const slot = new Map<string, Response>();
		const storage = { open: async () => ({ put: async (k: string, r: Response) => { slot.set(k, r); }, match: async (k: string) => slot.get(k)?.clone(), delete: async (k: string) => slot.delete(k) }) } as unknown as CacheStorage;
		const bytes = new TextEncoder().encode('{}').buffer as ArrayBuffer, look = { focalMm: null, framing: null, table: null };
		const left = { grunge: false, wiggle: true, particles: false, shadow: true, marks: false, spread: 2 };
		await keepSharedChoice(left, storage);
		expect(slot.size).toBe(0);
		await keepSharedDior(bytes, look, storage);
		expect(await readSharedDior(storage)).toMatchObject({ kind: 'file', choice: null });
		void keepSharedChoice({ ...left, spread: 0 }, storage);
		await keepSharedChoice(left, storage);
		expect(await readSharedDior(storage)).toMatchObject({ kind: 'file', table: null, choice: left });
		await keepSharedDior(bytes, look, storage);
		expect(await readSharedDior(storage)).toMatchObject({ kind: 'file', choice: null });
		await keepSharedChoice(left, storage);
		await forgetSharedDior(storage);
		expect(slot.size).toBe(0);
	});
});

describe('how many layers would stand (v3.32.5)', () => {
	const stroke = (zIndex: number, x = 0) => ({ id: `${zIndex}`, zIndex, color: '#000000', brushThickness: 4, points: [[0, 0], [100, 0], [100, 80], [0, 80]].map(([a, b]) => ({ x: x + a, y: b })) });
	const of = (rest: object) => standing({ totalLayers: 3, shapes: [stroke(0), stroke(-150), stroke(-300, 5000)], ...rest } as unknown as DiorProject);
	it('neither a hidden one nor one left out by the frame; none in an empty drawing', () => {
		expect(of({})).toBe(3);
		expect(of({ hiddenLayers: [1] })).toBe(2);
		expect(of({ hiddenLayers: [0, 1, 2] })).toBe(0);
		expect(of({ format: { type: 'custom', orientation: 'landscape', rect: { x: -10, y: -10, w: 400, h: 300 } } })).toBe(2);
		expect(of({ shapes: [] })).toBe(0);
		expect(standing({ shapes: 7 } as unknown as DiorProject)).toBe(0);
	});
});

describe('from the computer to the table', () => {
	const room = newSendRoom();
	it('the link is the one of «Enviar al móvil» plus the table; without it, the same as ever', () => {
		const link = new URL(receiveLinkUrl('https://diorame.dumaker.com', '/', room, true));
		expect(link.search).toBe('?ver&conexion=recibir&mesa');
		expect(isReceiveLaunch(link.search) && isTableLaunch(link.search)).toBe(true);
		expect(receiveRoomOf(link.hash)).toBe(room);
		expect(receiveLinkUrl('https://diorame.dumaker.com', '/', room)).toBe(`https://diorame.dumaker.com/?ver&conexion=recibir#${room}`);
	});

	it('the window that sends reads what it is for, and an entry from before is «to be looked at»', () => {
		const entry = { room, at: 1, name: null, parcel: 'tooBig' as const };
		expect(readEntry({ ...entry, table: true })?.table).toBe(true);
		expect(readEntry(entry)?.table).toBeUndefined();
		expect(readEntry({ ...entry, table: 'yes' })?.table).toBeUndefined();
	});

	// v3.32.2: the marks could not be taken off, and nothing chosen on the computer reached the table.
	const PICK = { grunge: false, wiggle: true, particles: false, ink: true, shadow: true, marks: false, spread: 3 };
	it('what the computer chose arrives with the drawing, and outlives a reload', async () => {
		const p = await packDior({ shapes: [] }, { focalMm: null, framing: null, table: PICK }) as Parcel, got = await unpackDior(p.bytes, p.meta);
		if (!got.ok) throw new Error(got.why);
		expect(got.table).toEqual(PICK);
		let kept: Response | undefined;
		const storage = { open: async () => ({ put: async (_: string, r: Response) => { kept = r; }, match: async () => kept?.clone() }) } as unknown as CacheStorage;
		await keepSharedDior(got.json, got, storage);
		expect(await readSharedDior(storage)).toMatchObject({ kind: 'file', table: PICK });
	});

	it('a parcel from before, or a choice that is not one, is no choice', async () => {
		const p = await packDior({ shapes: [] }) as Parcel;
		expect(await unpackDior(p.bytes, p.meta)).toMatchObject({ ok: true, table: null });
		for (const raw of [null, 7, 'marks', [], {}, { ...PICK, marks: 'no' }, { ...PICK, shadow: undefined }]) expect(readTablePick(raw)).toBeNull();
	});

	it('one from before «Tinta viva» could be chosen says nothing of it, and the rest stands', () => {
		const { ink, ...before } = PICK;
		expect(readTablePick({ ...before, ink })).toEqual(PICK);
		for (const raw of [before, { ...before, ink: 'yes' }]) expect(readTablePick(raw)).toEqual(before);
	});

	it('one from before the spacing could be chosen, or with one that does not exist, stands as it always did (v3.32.4)', () => {
		const { spread, ...before } = PICK;
		expect(readTablePick({ ...before, spread })?.spread).toBe(3);
		for (const raw of [before, { ...before, spread: 4 }, { ...before, spread: -1 }, { ...before, spread: 1.5 }, { ...before, spread: '2' }]) expect(readTablePick(raw)).toEqual({ ...before, spread: 1 });
	});
});

/** The files of a zip without compression, with where their bytes begin. */
const filesIn = (d: Uint8Array) => {
	const v = new DataView(d.buffer), out: { name: string; at: number; data: Uint8Array; method: number }[] = [];
	for (let at = 0; v.getUint32(at, true) === 0x04034b50;) {
		const size = v.getUint32(at + 18, true), n = v.getUint16(at + 26, true), start = at + 30 + n + v.getUint16(at + 28, true);
		out.push({ name: new TextDecoder().decode(d.subarray(at + 30, at + 30 + n)), at: start, data: d.subarray(start, start + size), method: v.getUint16(at + 8, true) });
		at = start + size;
	}
	return out;
};
const read = async (b: Blob) => filesIn(new Uint8Array(await b.arrayBuffer()));

describe('the file for Apple', () => {
	it('a zip without compression whose files all start at a multiple of 64 bytes: Quick Look refuses any other', async () => {
		const sizes = [1, 63, 64, 65, 4096], files = await read(usdzOf(sizes.map((s, i) => [`f${'x'.repeat(i * 7)}.bin`, new Uint8Array(s).fill(i + 1)])));
		expect(files.map(f => f.data.length)).toEqual(sizes);
		for (const f of files) { expect(f.at % 64).toBe(0); expect(f.method).toBe(0); }
	});

	const LAYOUT: Layout = {
		width: 0.45, height: 0.3, depth: 0.2, foot: 0.1,
		planes: [{ layer: 0, cx: 0, cy: 0.15, z: -0.1, w: 0.45, h: 0.3 }, { layer: 1, cx: 0.05, cy: 0.1, z: 0.1, w: 0.2, h: 0.2 }],
	};
	const pic = (n: number) => new Blob([new Uint8Array(n)]);
	const PLAIN = { wiggle: false, motes: [], buttons: false, opensAt: 1, marks: false, stamp: null, shadow: null, layerIndex: (i: number) => i };

	it('the scene first, then a picture for each layer, and every picture the scene names', async () => {
		const files = await read(await buildUsdz([{ color: pic(10), alpha: null, dirt: [] }, { color: pic(20), alpha: pic(5), dirt: [] }], LAYOUT, PLAIN));
		expect(files.map(f => f.name)).toEqual(['diorama.usda', 'texturas/color0.jpg', 'texturas/color1.jpg', 'texturas/alfa1.png']);
		const usda = new TextDecoder().decode(files[0].data);
		expect(usda.startsWith('#usda 1.0')).toBe(true);
		const named = [...usda.matchAll(/@(?:\.\/)?([^@]+\.(?:jpg|png))@/g)].map(m => m[1]);
		expect(new Set(named)).toEqual(new Set(files.slice(1).map(f => f.name)));
		expect(usda.split('{').length).toBe(usda.split('}').length);
		expect(usda).not.toMatch(/NaN|undefined|Infinity/);
		expect(usda).not.toContain('endTimeCode');      // still: nothing to play
	});

	it('without the marks nothing of them is left (v3.32.2)', async () => {
		const files = await read(await buildUsdz([{ color: pic(10), alpha: null, dirt: [] }, { color: pic(20), alpha: pic(5), dirt: [] }], LAYOUT, PLAIN));
		expect(new TextDecoder().decode(files[0].data)).not.toMatch(/Marcas|Sello/);
	});

	it('the spacing control opens at the chosen one: ring, layers and the one shadow on show (v3.32.4)', async () => {
		const canvas = () => ({ width: 1, height: 1, getContext: () => ({ getImageData: () => ({ data: new Uint8ClampedArray(4) }), putImageData: () => {}, fillRect: () => {} }), toBlob: (done: (b: Blob) => void) => done(pic(3)) });
		vi.stubGlobal('document', { createElement: canvas });
		const shadow = () => ({ canvas: canvas() as unknown as HTMLCanvasElement, x: 0, z: 0, w: 0.4, d: 0.3 });
		const usda = async (opensAt: number) => new TextDecoder().decode((await read(await buildUsdz([{ color: pic(10), alpha: null, dirt: [] }, { color: pic(20), alpha: null, dirt: [] }], LAYOUT, { ...PLAIN, buttons: true, opensAt, shadow })))[0].data);
		const at = (s: string, name: string) => s.match(new RegExp(`def Xform "${name}"[^=]*= \\(([^)]*)\\)`))![1];
		for (const i of [0, 1, 2, 3]) {
			const s = await usda(i);
			expect(at(s, 'Elegido')).toBe(at(s, `Sitio${i}`));
			for (const layer of [0, 1]) expect(at(s, `Capa${layer}`)).toBe(at(s, `Meta${i}_${layer}`));
			const shown = [0, 1, 2, 3].filter(j => /rotateXYZ = \(0, 0, 0\)/.test(s.slice(s.indexOf(`def Xform "Sombra${j}"`)).split('uniform')[0]));
			expect(shown).toEqual([i]);
		}
	});

	it('with wiggle it plays one closed loop', async () => {
		const files = await read(await buildUsdz([{ color: pic(10), alpha: null, dirt: [] }, { color: pic(20), alpha: pic(5), dirt: [] }], LAYOUT, { ...PLAIN, wiggle: true }));
		expect(new TextDecoder().decode(files[0].data)).toMatch(/endTimeCode = \d+/);
		expect(wiggleAt(3, 0)).toEqual(wiggleAt(3, LOOP * WIGGLE_FPS));
	});

	it('the motes never sink under the table, and jump back while they have no size', () => {
		const motes = motesOf(LAYOUT, { intensity: 1, type: 'stroke', size: 1 }, 40);
		for (const m of motes) {
			for (let t = 0; t < LOOP; t += 0.5) expect(moteAt(m, t).y).toBeGreaterThanOrEqual(m.r);
			expect(moteAt(m, (1 - m.phase) * LOOP - 1e-6).size).toBeLessThan(0.001);
		}
	});
});
