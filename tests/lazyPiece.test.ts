// The pieces of the editor that load after it (utils/lazyPiece.ts, v3.36.2): what is asked twice loads once, what is
// loaded is used in the same turn, and what fails can be asked for again.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toast = vi.hoisted(() => ({ error: vi.fn(), loading: vi.fn(), dismiss: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

import { lazyPiece, pieces, withPiece } from '../src/utils/lazyPiece';
import { ChunkError } from '../src/utils/loadChunk';
import { reloadOrStay, setSaveBeforeReload } from '../src/utils/reloadFresh';

const t = (key: string) => key;
const settle = () => new Promise(resolve => { setTimeout(resolve, 0); });

beforeEach(() => { vi.clearAllMocks(); vi.spyOn(console, 'error').mockImplementation(() => {}); });

describe('lazyPiece', () => {
	it('is asked for once however many ask, and tells whoever waits', async () => {
		const load = vi.fn(async () => 'piece');
		const piece = lazyPiece(load);
		const arrived = vi.fn();
		piece.subscribe(arrived);
		expect(piece.now()).toBeNull();
		await Promise.all([piece.ask(), piece.ask()]);
		expect(load).toHaveBeenCalledTimes(1);
		expect(arrived).toHaveBeenCalledTimes(1);
		expect(piece.now()).toBe('piece');
		expect(pieces).toContain(piece);
	});

	it('tries again after a failure', async () => {
		const load = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('no')).mockResolvedValue('piece');
		const piece = lazyPiece(load);
		await expect(piece.ask()).rejects.toBeInstanceOf(ChunkError);
		expect(piece.now()).toBeNull();
		await expect(piece.ask()).resolves.toBe('piece');
	});
});

describe('withPiece', () => {
	it('uses a loaded piece in the same turn: a save dialog needs the press of the button', async () => {
		const piece = lazyPiece(async () => 'piece');
		await piece.ask();
		const use = vi.fn();
		withPiece(piece, t, use);
		expect(use).toHaveBeenCalledTimes(1);
	});

	it('says that it failed and does not use it; pressing the button tries again', async () => {
		vi.useFakeTimers();
		try {
			const piece = lazyPiece(vi.fn<() => Promise<string>>().mockRejectedValueOnce(new ChunkError(false)).mockResolvedValue('piece'));
			const ask = piece.ask;
			// As the network leaves it: no answer, not a missing file.
			piece.ask = () => ask().catch(() => { throw new ChunkError(false); });
			const use = vi.fn();
			withPiece(piece, t, use);
			await vi.advanceTimersByTimeAsync(0);
			expect(use).not.toHaveBeenCalled();
			const [title, options] = toast.error.mock.calls[0];
			expect(title).toBe('toast.piece.title');
			expect(options).toMatchObject({ description: 'toast.piece.offlineDesc', action: { label: 'toast.piece.retry' } });
			options.action.onClick({ preventDefault: () => {} });
			await vi.advanceTimersByTimeAsync(1000);
			expect(use).toHaveBeenCalledTimes(1);
		} finally { vi.useRealTimers(); }
	});

	it('pressing the button when the background has brought it meanwhile uses it, and takes the notice away', async () => {
		vi.useFakeTimers();
		try {
			const piece = lazyPiece(vi.fn<() => Promise<string>>().mockRejectedValueOnce(new ChunkError(false)).mockResolvedValue('piece'));
			const ask = piece.ask;
			piece.ask = () => ask().catch(() => { throw new ChunkError(false); });
			const use = vi.fn();
			withPiece(piece, t, use);
			await vi.advanceTimersByTimeAsync(0);
			await piece.ask();
			toast.error.mock.calls[0][1].action.onClick({ preventDefault: () => {} });
			toast.dismiss.mockClear();
			await vi.advanceTimersByTimeAsync(1000);
			expect(use).toHaveBeenCalledTimes(1);
			expect(toast.dismiss).toHaveBeenCalledWith('piece-failed');
		} finally { vi.useRealTimers(); }
	});

	it('offers to reload when the file is no longer on the server', async () => {
		withPiece(lazyPiece(async () => { throw new Error('404'); }), t, () => {});
		await settle();
		expect(toast.error.mock.calls[0][1]).toMatchObject({ description: 'toast.piece.goneDesc', action: { label: { props: { children: 'pwa.update.reload' } } } });
	});

	it('the page is not reloaded until the drawing is written, nor held by a write that fails', async () => {
		const order: string[] = [];
		const reload = async () => { order.push('reload'); };
		vi.useFakeTimers();
		try {
			setSaveBeforeReload(async () => { await settle(); order.push('written'); });
			void reloadOrStay(reload);
			void reloadOrStay(reload);  // the new worker taking over asks for it too: one reload
			await vi.advanceTimersByTimeAsync(5000);
			expect(order).toEqual(['written', 'reload']);
			setSaveBeforeReload(async () => { throw new Error('disk full'); });
			void reloadOrStay(reload);
			await vi.advanceTimersByTimeAsync(5000);
			expect(order).toEqual(['written', 'reload', 'reload']);
		} finally { setSaveBeforeReload(null); vi.useRealTimers(); }
	});
});
