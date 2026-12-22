// «Enviar al móvil» in a window of its own (v3.31.57, utils/sendWindow.ts): the address the viewer opens, and the shelf
// where it leaves the drawing for that window, here a map instead of IndexedDB.
import { describe, expect, it } from 'vitest';
import { entryToServe, isSendWindowLaunch, readEntry, sendStillComing, SEND_WINDOW, sendWindowOf, sendWindowUrl, shelvePick, shelveSend, takePick, takeSend, type SendEntry, type SendShelf } from '../src/utils/sendWindow';
import { packDior, PARCEL_VERSION } from '../src/utils/sendDior';

const KEY = 'K'.repeat(22), ROOM = 'R'.repeat(22), DAY = 86_400_000;
const shelfOf = (fail: { set?: boolean; get?: boolean } = {}) => {
	const map = new Map<IDBValidKey, unknown>();
	const shelf: SendShelf = {
		get: async k => { if (fail.get) throw new Error('no'); return map.get(k); },
		set: async (k, v) => { if (fail.set) throw new Error('quota'); map.set(k, v); },
		entries: async () => [...map.entries()],
		delMany: async keys => { keys.forEach(k => map.delete(k)); },
	};
	return { shelf, map };
};
const entry = async (at: number, room = ROOM): Promise<SendEntry> => ({ room, at, name: 'bosque', parcel: await packDior({ name: 'x', shapes: [] }) as SendEntry['parcel'] });

describe('the address of the window that sends', () => {
	it('is ?enviar, with its key and the time of its entry after the #', () => {
		const url = sendWindowUrl('https://diorame.dumaker.com', '/', KEY, 1_700_000_000_000);
		expect(url).toBe(`https://diorame.dumaker.com/?enviar#${KEY}~1700000000000`);
		const at = new URL(url);
		expect(isSendWindowLaunch(at.search)).toBe(true);
		expect(sendWindowOf(at.hash)).toEqual({ key: KEY, at: 1_700_000_000_000 });
	});

	it('reads nothing from an address it did not make: a bare room (a phone link), a short key, no time', () => {
		for (const hash of [`#${ROOM}`, '#abc~1', `#${KEY}~`, `#${KEY}~x`, `#${KEY}~1~2`, '', `#${KEY.slice(1)}!~1`]) expect(sendWindowOf(hash)).toBeNull();
		expect(isSendWindowLaunch('?ver&conexion=recibir')).toBe(false);
	});
});

describe('the shelf the viewer leaves the drawing on', () => {
	it('gives the window the entry it was opened for, or a later one; never an older one', async () => {
		const { shelf } = shelfOf();
		expect(await shelveSend(KEY, await entry(2000), shelf)).toBe(true);
		expect((await takeSend(KEY, 2000, shelf))?.room).toBe(ROOM);
		expect(await takeSend(KEY, 1000, shelf)).not.toBeNull();
		expect(await takeSend(KEY, 3000, shelf)).toBeNull();
	});

	it('is keyed by the window, not the room: the phones\' link leads to nothing here', async () => {
		const { shelf } = shelfOf();
		await shelveSend(KEY, await entry(2000), shelf);
		expect(await takeSend(ROOM, 0, shelf)).toBeNull();
	});

	it('keeps the newest windows and the last days only, and never drops the one just left', async () => {
		const { shelf, map } = shelfOf();
		const now = 100 * DAY;
		for (let i = 0; i < SEND_WINDOW.keep + 3; i++) await shelveSend(`W${String(i).padStart(21, '0')}`, await entry(now - (i + 1) * 1000), shelf);
		map.set('old', await entry(now - (SEND_WINDOW.days + 1) * DAY));
		map.set('junk', { room: 1 });
		await shelveSend(KEY, await entry(now), shelf);
		expect(map.has(KEY)).toBe(true);
		const stamps = [...map.keys()].filter(k => String(k).endsWith('~at'));
		expect(map.size - stamps.length).toBe(SEND_WINDOW.keep);
		// The time kept beside each entry (v3.31.65) goes with it.
		expect(stamps.map(k => String(k).slice(0, -3)).every(k => map.has(k))).toBe(true);
		expect(map.has('old')).toBe(false);
		expect(map.has('junk')).toBe(false);
	});

	it('what was changed for the table after sending it is read beside the entry, and goes with it (v3.32.5)', async () => {
		const { shelf, map } = shelfOf(), table = { grunge: true, wiggle: false, particles: true, shadow: true, marks: false, spread: 2 };
		await shelveSend(KEY, await entry(2000), shelf);
		expect(await takePick(KEY, 2000, shelf)).toBeNull();
		await shelvePick(KEY, table, 2500, shelf);
		expect(await takePick(KEY, 2000, shelf)).toEqual(table);
		// The entry was sent again since: it carries its own.
		await shelveSend(KEY, await entry(3000), shelf);
		expect(await takePick(KEY, 3000, shelf)).toBeNull();
		const other = 'W'.repeat(22);
		await shelveSend(other, await entry(3000 + 2 * DAY), shelf);
		expect([...map.keys()].sort()).toEqual([other, `${other}~at`]);
	});

	it('says so when the browser keeps nothing, and reading never throws', async () => {
		expect(await shelveSend(KEY, await entry(1), shelfOf({ set: true }).shelf)).toBe(false);
		expect(await takeSend(KEY, 0, shelfOf({ get: true }).shelf)).toBeNull();
	});

	it('serves nothing it cannot vouch for: another version, a size that does not match, odd fields', async () => {
		const good = await entry(5);
		const parcel = good.parcel as Exclude<SendEntry['parcel'], 'tooBig'>;
		expect(readEntry(good)).not.toBeNull();
		expect(readEntry({ ...good, parcel: 'tooBig' })?.parcel).toBe('tooBig');
		for (const bad of [
			null, 'x', { ...good, room: 'short' }, { ...good, at: Infinity },
			{ ...good, parcel: { ...parcel, meta: { ...parcel.meta, v: PARCEL_VERSION + 1 } } },
			{ ...good, parcel: { ...parcel, meta: { ...parcel.meta, bytes: parcel.meta.bytes + 1 } } },
			{ ...good, parcel: { bytes: [1, 2], meta: parcel.meta } },
		]) expect(readEntry(bad)).toBeNull();
		expect(readEntry({ ...good, name: 'n'.repeat(500) })?.name).toHaveLength(120);
		expect(readEntry({ ...good, name: 7 })?.name).toBeNull();
	});
});

describe('the window that sends, pressed again or opened late (v3.31.63)', () => {
	it('takes a newer entry at once when nothing is crossing, and holds it while the one on screen is being sent', () => {
		expect(entryToServe(null, 'new', false)).toBe('new');
		expect(entryToServe('old', 'new', false)).toBe('new');
		expect(entryToServe('old', 'new', true)).toBe('old');
		expect(entryToServe('old', null, false)).toBe('old');
		// Nothing on screen yet: there is no transfer to cut, whatever the flag says.
		expect(entryToServe(null, 'new', true)).toBe('new');
	});

	it('waits for its drawing from the press, not from when it asks: reloaded the day after, it is over at once', () => {
		const at = 1_700_000_000_000;
		expect(sendStillComing(at, at + 3000)).toBe(true);
		expect(sendStillComing(at, at + SEND_WINDOW.waitMs - 1)).toBe(true);
		expect(sendStillComing(at, at + SEND_WINDOW.waitMs)).toBe(false);
		expect(sendStillComing(at, at + DAY)).toBe(false);
	});
});

describe('a window waiting for a newer entry (v3.31.65)', () => {
	const watched = () => {
		const { shelf, map } = shelfOf();
		const read: string[] = [];
		return { map, read, shelf: { ...shelf, get: async (k: string) => { read.push(k); return shelf.get(k); } } as SendShelf };
	};

	it('asks for the time of the entry, not for the packed drawing it already has, until the new one is there', async () => {
		const { shelf, read } = watched();
		await shelveSend(KEY, await entry(2000), shelf);
		for (let i = 0; i < 5; i++) expect(await takeSend(KEY, 3000, shelf)).toBeNull();
		expect(read).not.toContain(KEY);
		await shelveSend(KEY, await entry(3000), shelf);
		expect((await takeSend(KEY, 3000, shelf))?.at).toBe(3000);
	});

	it('still serves an entry left without its time (by a tab on an earlier version), and never trusts the time alone', async () => {
		const { shelf, map } = watched();
		map.set(KEY, await entry(2000));
		expect((await takeSend(KEY, 2000, shelf))?.at).toBe(2000);
		expect(await takeSend(KEY, 3000, shelf)).toBeNull();
		// The time of a newer entry that never got written: the old entry is not passed off as it.
		map.set(`${KEY}~at`, 3000);
		expect(await takeSend(KEY, 3000, shelf)).toBeNull();
	});

	it('a time whose entry is gone is dropped, and the one of the window just left is kept', async () => {
		const { shelf, map } = watched();
		map.set(`${ROOM}~at`, 5);
		await shelveSend(KEY, await entry(100 * DAY), shelf);
		expect([...map.keys()].sort()).toEqual([KEY, `${KEY}~at`].sort());
	});
});
