// «Enviar al móvil» from a computer opens a window of its own (v3.31.57, send/sendInWindow.ts): who gets the window,
// what a blocked one does, and a press that lands while another is still being packed.
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

const fake = vi.hoisted(() => ({
	packs: [] as { resolve: (p: unknown) => void; reject: (e: unknown) => void }[],
	shelved: [] as { key: string; at: number }[],
	shelveOk: true,
}));
vi.mock('../src/utils/sendDior', () => ({ packDior: () => new Promise((resolve, reject) => { fake.packs.push({ resolve, reject }); }) }));
vi.mock('../src/utils/sendWindow', async importOriginal => ({
	...(await importOriginal<typeof import('../src/utils/sendWindow')>()),
	shelveSend: async (key: string, entry: { at: number }) => { fake.shelved.push({ key, at: entry.at }); return fake.shelveOk; },
}));

import { keepsSecondWindow, sendInWindow } from '../src/components/strata/send/sendInWindow';

const LOOK = { focalMm: null, framing: null };
let opened: { url: string; name: string; closed: boolean; focused: number; opener: unknown }[] = [];
let blocked = false, now = 1000;
const settle = () => new Promise(done => setTimeout(done, 0));
beforeEach(() => {
	opened = []; blocked = false; fake.packs = []; fake.shelved = []; fake.shelveOk = true;
	vi.stubGlobal('window', {
		location: { origin: 'https://diorame.dumaker.com', pathname: '/' },
		open: (url: string, name: string) => {
			if (blocked) return null;
			const w = { url, name, closed: false, focused: 0, opener: {} as unknown, focus() { w.focused++; }, close() { w.closed = true; } };
			opened.push(w);
			return w;
		},
	});
	vi.spyOn(Date, 'now').mockImplementation(() => (now += 10));
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('who sends from a window of its own', () => {
	const desktop = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/158', maxTouchPoints: 0 };
	it('a computer, also one with a touch screen', () => {
		expect(keepsSecondWindow(desktop, false)).toBe(true);
		expect(keepsSecondWindow({ ...desktop, maxTouchPoints: 10 }, false)).toBe(true);
		expect(keepsSecondWindow({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0 }, false)).toBe(true);
	});
	it('never a phone or a tablet, whatever points at it: there the window is a tab that stops when not in front', () => {
		expect(keepsSecondWindow(desktop, true)).toBe(false);
		expect(keepsSecondWindow({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8a)', maxTouchPoints: 5 }, false)).toBe(false);
		expect(keepsSecondWindow({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', maxTouchPoints: 5 }, false)).toBe(false);
		// iPadOS asking for the desktop site says Macintosh, with touch points.
		expect(keepsSecondWindow({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 5 }, false)).toBe(false);
	});
});

describe('the press that opens it', () => {
	const send = (key: string, onFail = vi.fn()) => ({ ok: sendInWindow({ key, room: 'R'.repeat(22), project: { shapes: [] }, look: LOOK }, onFail), onFail });

	it('a blocked window says so, and nothing is packed', () => {
		blocked = true;
		expect(send('A'.repeat(22)).ok).toBe(false);
		expect(fake.packs).toHaveLength(0);
	});

	it('opens the window with no way back to the editor, and leaves the drawing for it', async () => {
		const { ok, onFail } = send('B'.repeat(22));
		expect(ok).toBe(true);
		expect(opened[0]).toMatchObject({ name: `diorame-send-${'B'.repeat(22)}`, opener: null, focused: 1 });
		expect(opened[0].url).toMatch(/\/\?enviar#B{22}~\d+$/);
		fake.packs[0].resolve({});
		await settle();
		expect(fake.shelved).toEqual([{ key: 'B'.repeat(22), at: Number(opened[0].url.split('~')[1]) }]);
		expect(onFail).not.toHaveBeenCalled();
	});

	it('pressed again before the first is packed, only the last press is left: the window waits for that one', async () => {
		send('C'.repeat(22)); send('C'.repeat(22));
		expect(opened.map(w => w.name)).toEqual([`diorame-send-${'C'.repeat(22)}`, `diorame-send-${'C'.repeat(22)}`]);
		fake.packs[1].resolve({});
		await settle();
		fake.packs[0].resolve({});
		await settle();
		expect(fake.shelved).toEqual([{ key: 'C'.repeat(22), at: Number(opened[1].url.split('~')[1]) }]);
	});

	it('a window that never got its drawing is closed and the panel opens; one already serving is left as it was', async () => {
		fake.shelveOk = false;
		const first = send('D'.repeat(22));
		fake.packs[0].resolve({});
		await settle();
		expect(opened[0].closed).toBe(true);
		expect(first.onFail).toHaveBeenCalledOnce();

		fake.shelveOk = true;
		send('E'.repeat(22));
		fake.packs[1].resolve({});
		await settle();
		fake.shelveOk = false;
		const again = send('E'.repeat(22));
		fake.packs[2].reject(new Error('too much'));
		await settle();
		expect(opened[2].closed).toBe(false);
		expect(again.onFail).not.toHaveBeenCalled();
	});
});
