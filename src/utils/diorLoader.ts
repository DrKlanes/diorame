import { createDiorAssembler, diorLoadMessages, type DiorLoadMsg, type DiorLoadOutcome } from './diorLoadCore';
import { startCanvasWait, type CanvasWaitHandle } from './canvasWait';

// Opening a .dior without holding the main thread (v3.27.4). One load at a time for the whole app, whatever opened it
// (gallery, «Abrir archivo…», welcome, drop, double click): the file is read, parsed and validated in a worker
// (workers/diorLoad.worker.ts) and arrives in pieces (utils/diorLoadCore.ts), each asked for when the one before has landed. Starting another load DROPS the one in
// flight: its worker is terminated and its result is `aborted`. While a load is in flight the canvas wait is up
// (utils/canvasWait.ts: it only shows after 1 s) and, from that same second, `isDiorLoadSlow()` is true, so whatever
// covers the canvas (the welcome) steps aside. A load that replaces another inherits both: no blink in between.
// No worker (it cannot start, or it fails) → the same core on the main thread, as before v3.27.4.

export type DiorLoadResult = DiorLoadOutcome | { kind: 'read' } | { kind: 'aborted' };
export type DiorLoad = {
	result: Promise<DiorLoadResult>;
	/** The load is over for the user (applied, refused, or waiting for an answer). `atOnce`: the wait goes with no fade. */
	done(opts?: { atOnce?: boolean }): void;
};

type WorkerLike = {
	postMessage(msg: unknown): void;
	terminate(): void;
	onmessage: ((e: { data: DiorLoadMsg | { kind: 'read' } }) => void) | null;
	onerror: ((e: unknown) => void) | null;
};
type Spawn = () => WorkerLike;

const realSpawn: Spawn = () => new Worker(new URL('../workers/diorLoad.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;
let spawn = realSpawn;
/** Tests: a stand-in worker. null → the real one. */
export function setDiorLoadSpawn(fn: Spawn | null): void { spawn = fn ?? realSpawn; }

/** As CanvasWaitHost's SHOW_MS: the welcome steps aside when the wait appears, not before (a quick load changes nothing). */
export const SLOW_MS = 1000;

let current: { abort(): void } | null = null;
let flight: { wait: CanvasWaitHandle; timer: ReturnType<typeof setTimeout> } | null = null;
let slow = false;
const listeners = new Set<() => void>();
const setSlow = (v: boolean) => { if (slow !== v) { slow = v; listeners.forEach(cb => cb()); } };

export const isDiorLoadSlow = (): boolean => slow;
export function subscribeDiorLoadSlow(cb: () => void): () => void {
	listeners.add(cb);
	return () => { listeners.delete(cb); };
}

async function readOnMainThread(file: File): Promise<DiorLoadResult> {
	let text: string;
	try { text = await file.text(); } catch { return { kind: 'read' }; }
	const add = createDiorAssembler();
	for (const msg of diorLoadMessages(text)) { const out = add(msg); if (out) return out; }
	return { kind: 'invalid' };
}

export function startDiorLoad(file: File): DiorLoad {
	// The load in flight is dropped; the wait it raised stays up for this one.
	const prev = current;
	current = null;
	prev?.abort();
	if (!flight) flight = { wait: startCanvasWait({ title: 'viewport.opening.title', hint: 'viewport.opening.hint' }), timer: setTimeout(() => setSlow(true), SLOW_MS) };

	let settled = false;
	let worker: WorkerLike | null = null;
	let resolve!: (r: DiorLoadResult) => void;
	const result = new Promise<DiorLoadResult>(r => { resolve = r; });
	const settle = (r: DiorLoadResult) => {
		if (settled) return;
		settled = true;
		worker?.terminate();
		worker = null;
		resolve(r);
	};
	const me = { abort: () => settle({ kind: 'aborted' }) };
	current = me;

	const onMainThread = (err: unknown) => {
		if (settled) return;
		console.warn('[load] no worker, reading on the main thread:', err);
		worker?.terminate();
		worker = null;
		void readOnMainThread(file).then(settle);
	};
	try {
		const w = spawn();
		worker = w;
		const add = createDiorAssembler();
		w.onmessage = e => {
			if (settled || worker !== w) return;
			if (e.data.kind === 'read') { settle({ kind: 'read' }); return; }
			const out = add(e.data);
			if (out) settle(out); else w.postMessage({ more: true });
		};
		w.onerror = onMainThread;
		w.postMessage({ file });
	} catch (err) {
		onMainThread(err);
	}

	return {
		result,
		done({ atOnce = false } = {}) {
			// Replaced by a newer load: the wait is that one's now.
			if (current !== me) return;
			current = null;
			if (!flight) return;
			clearTimeout(flight.timer);
			flight.wait.end({ atOnce });
			flight = null;
			setSlow(false);
		},
	};
}
