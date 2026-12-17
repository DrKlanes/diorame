// «Recargar» onto the newest version (v3.31.48, utils/reloadFresh.ts): the error screen's button and the PSD toast's.
// A plain reload brings back the precached shell of the version that just failed; these tests fix the order — the new
// worker takes over BEFORE the reload — and that nothing (no worker, no network, a worker that never answers) leaves the
// button without its reload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadFresh, reloadOrStay } from '../src/utils/reloadFresh';

type Listener = () => void;
function emitter() {
	const listeners = new Map<string, Set<Listener>>();
	return {
		addEventListener: (type: string, fn: Listener) => { (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn); },
		removeEventListener: (type: string, fn: Listener) => { listeners.get(type)?.delete(fn); },
		fire: (type: string) => { for (const fn of [...(listeners.get(type) ?? [])]) fn(); },
		count: (type: string) => listeners.get(type)?.size ?? 0,
	};
}

function fakeWorker(state: ServiceWorkerState) {
	const e = emitter();
	const worker = { ...e, state, messages: [] as unknown[], postMessage(m: unknown) { worker.messages.push(m); }, become(s: ServiceWorkerState) { worker.state = s; e.fire('statechange'); } };
	return worker;
}
type FakeWorker = ReturnType<typeof fakeWorker>;

function fakeWorkers(start: { waiting?: FakeWorker; installing?: FakeWorker; update?: () => Promise<void> }) {
	const e = emitter();
	const registration = { waiting: start.waiting ?? null, installing: start.installing ?? null, updates: 0, update: () => { registration.updates++; return start.update ? start.update() : Promise.resolve(); } };
	return { ...e, registration, getRegistration: async () => registration };
}

const run = (workers: unknown) => {
	const reload = vi.fn();
	const done = reloadFresh(workers as Parameters<typeof reloadFresh>[0], reload);
	return { reload, done };
};
const SKIP = [{ type: 'SKIP_WAITING' }];

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('reloadFresh · a newer version is there', () => {
	it('a waiting worker is told to take over, and the reload comes after it has', async () => {
		const waiting = fakeWorker('installed');
		const workers = fakeWorkers({ waiting });
		const { reload, done } = run(workers);
		await vi.advanceTimersByTimeAsync(0);
		expect(waiting.messages).toEqual(SKIP);
		expect(reload).not.toHaveBeenCalled();
		expect(workers.registration.updates).toBe(0);
		workers.fire('controllerchange');
		await done;
		expect(reload).toHaveBeenCalledTimes(1);
		expect(workers.count('controllerchange')).toBe(0);
	});

	it('a worker still installing is waited for, then told to take over', async () => {
		const installing = fakeWorker('installing');
		const workers = fakeWorkers({ installing });
		const { reload, done } = run(workers);
		await vi.advanceTimersByTimeAsync(2000);
		expect(installing.messages).toEqual([]);
		expect(reload).not.toHaveBeenCalled();
		installing.become('installed');
		await vi.advanceTimersByTimeAsync(0);
		expect(installing.messages).toEqual(SKIP);
		expect(reload).not.toHaveBeenCalled();
		workers.fire('controllerchange');
		await done;
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('an install that takes 20 s (mobile data, Safari) is waited for: before v3.31.50 the old version came back', async () => {
		const installing = fakeWorker('installing');
		const workers = fakeWorkers({ installing });
		const { reload, done } = run(workers);
		await vi.advanceTimersByTimeAsync(20000);
		expect(reload).not.toHaveBeenCalled();
		installing.become('installed');
		await vi.advanceTimersByTimeAsync(0);
		expect(installing.messages).toEqual(SKIP);
		workers.fire('controllerchange');
		await done;
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('with nothing waiting it looks for a new version, and uses the one it finds', async () => {
		const found = fakeWorker('installing');
		const workers = fakeWorkers({ update: async () => { workers.registration.installing = found; } });
		const { reload, done } = run(workers);
		await vi.advanceTimersByTimeAsync(0);
		expect(workers.registration.updates).toBe(1);
		found.become('installed');
		await vi.advanceTimersByTimeAsync(0);
		expect(found.messages).toEqual(SKIP);
		workers.fire('controllerchange');
		await done;
		expect(reload).toHaveBeenCalledTimes(1);
	});
});

describe('reloadFresh · the reload always comes', () => {
	it('no newer version: one check, no message, a plain reload', async () => {
		const workers = fakeWorkers({});
		const { reload, done } = run(workers);
		await vi.advanceTimersByTimeAsync(0);
		await done;
		expect(workers.registration.updates).toBe(1);
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('a new worker that fails to install is not told to take over', async () => {
		const installing = fakeWorker('installing');
		const { reload, done } = run(fakeWorkers({ installing }));
		await vi.advanceTimersByTimeAsync(0);
		installing.become('redundant');
		await done;
		expect(installing.messages).toEqual([]);
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('a browser with no service worker, no registration, or one that cannot be read', async () => {
		for (const workers of [undefined, { ...emitter(), getRegistration: async () => undefined }, { ...emitter(), getRegistration: async () => { throw new Error('insecure'); } }]) {
			const { reload, done } = run(workers);
			await done;
			expect(reload).toHaveBeenCalledTimes(1);
		}
	});

	it('no network: the check fails and the reload still comes', async () => {
		const { reload, done } = run(fakeWorkers({ update: async () => { throw new TypeError('Failed to update a ServiceWorker'); } }));
		await vi.advanceTimersByTimeAsync(0);
		await done;
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('a check, an install or a takeover that never ends is not waited for ever', async () => {
		const never = () => new Promise<void>(() => { /* hangs */ });
		const hungCheck = run(fakeWorkers({ update: never }));
		const hungInstall = run(fakeWorkers({ installing: fakeWorker('installing') }));
		const waiting = fakeWorker('installed');
		const hungTakeover = run(fakeWorkers({ waiting }));
		await vi.advanceTimersByTimeAsync(1000);
		for (const r of [hungCheck, hungInstall, hungTakeover]) expect(r.reload).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(30000);
		await Promise.all([hungCheck.done, hungInstall.done, hungTakeover.done]);
		for (const r of [hungCheck, hungInstall, hungTakeover]) expect(r.reload).toHaveBeenCalledTimes(1);
		expect(waiting.messages).toEqual(SKIP);
	});

	it('the button comes back only if the page is still here a while after (v3.31.50)', async () => {
		let stayed = false;
		void reloadOrStay(async () => undefined).then(() => { stayed = true; });
		await vi.advanceTimersByTimeAsync(3000);
		expect(stayed).toBe(false);
		await vi.advanceTimersByTimeAsync(1500);
		expect(stayed).toBe(true);
	});
});
