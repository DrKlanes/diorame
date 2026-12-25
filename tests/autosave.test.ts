// Which copies of closed tabs are offered, and which go (utils/autosave.ts). The rest, in a real browser: e2e/tabs.spec.ts.
import { describe, expect, it, vi } from 'vitest';
vi.mock('idb-keyval', () => ({ createStore: () => async () => {}, get: vi.fn(), getMany: vi.fn(), promisifyRequest: vi.fn() }));
import { byWorth, finished, firstToGo, tooMany, type CopyInfo } from '../src/utils/autosave';

const copy = (at: number, downloaded = false): CopyInfo => ({ id: `${at}`, at, downloaded });
const times = (copies: CopyInfo[]) => copies.map(c => c.at);

describe('the copies of closed tabs', () => {
	it('what was never saved is offered before what was downloaded, and then the latest', () => {
		expect(times(byWorth([copy(1), copy(4, true), copy(2), copy(3, true)]))).toEqual([2, 1, 4, 3]);
	});

	it('ten unsaved and three downloaded stay, the latest of each', () => {
		const closed = [...Array.from({ length: 12 }, (_, i) => copy(i)), ...Array.from({ length: 5 }, (_, i) => copy(100 + i, true))];
		expect(times(tooMany(closed)).sort((a, b) => a - b)).toEqual([0, 1, 100, 101]);
		expect(tooMany(closed.slice(0, 10))).toEqual([]);
	});

	it('to make room, the oldest downloaded one goes first, and never the latest nor the latest unsaved', () => {
		let closed = [copy(1), copy(2), copy(3, true), copy(4, true)];
		const gone = [];
		for (let next = firstToGo(closed); next; next = firstToGo(closed)) { gone.push(next.at); closed = closed.filter(c => c !== next); }
		expect(gone).toEqual([3, 1]);
		expect(times(closed)).toEqual([2, 4]);
		expect(firstToGo([])).toBeUndefined();
		expect(firstToGo([copy(1)])).toBeUndefined();
	});
});

describe('a transaction that fails', () => {
	const failing = (error: DOMException | null) => {
		const t = { error: null } as { -readonly [K in keyof IDBTransaction]: IDBTransaction[K] };
		const done = finished(t as IDBTransaction);
		t.onerror?.call(t as IDBTransaction, { target: { error: 'no space' } } as unknown as Event);
		t.error = error;
		t.onabort?.call(t as IDBTransaction, {} as Event);
		return done;
	};
	it('says why, also in WebKit, where only the request that failed knows', async () => {
		await expect(failing('no space' as unknown as DOMException)).rejects.toBe('no space');
		await expect(failing(null)).rejects.toBe('no space');
	});
});
