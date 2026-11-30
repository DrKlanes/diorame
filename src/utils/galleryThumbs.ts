import { createStore, get, set } from 'idb-keyval';
import { readDiorThumb, GALLERY_MAX_BYTES, THUMB_MAX, type ThumbOutcome } from './diorThumbCore';

// Gallery thumbnails (v3.27.0). Order of the sources for one card:
//   1. the IndexedDB cache (key: relative path or name + size + lastModified): reopening a folder is instant;
//   2. the worker (workers/diorThumb.worker.ts), at most WORKER_SLOTS files in flight: reads the .dior and takes the
//      thumbnail the save embedded;
//   3. a .dior without one (saved before v3.21.0): rendered on the main thread with the app's own renderer
//      (canvas/diorRender.ts — never the public dior-render.js), ONE at a time, in idle time.
// A result is memoised for the session; only images go to the cache (a failure is retried next session).

export type ThumbResult = { kind: 'ok'; url: string } | { kind: 'empty' } | { kind: 'big' } | { kind: 'read' };

const thumbStore = createStore('diorame-gallery-thumbs', 'thumbs');
const memo = new Map<string, Promise<ThumbResult>>();
const WORKER_SLOTS = 2;

export const thumbKey = (path: string, size: number, lastModified: number) => `${path}|${size}|${lastModified}`;

// ── worker queue ──────────────────────────────────────────────────────────────
type Job = { file: File; resolve: (o: ThumbOutcome) => void };
let worker: Worker | null | undefined;
let nextId = 1;
let inFlight = 0;
const waiting: Job[] = [];
const pending = new Map<number, (o: ThumbOutcome) => void>();

function getWorker(): Worker | null {
	if (worker !== undefined) return worker;
	try {
		worker = new Worker(new URL('../workers/diorThumb.worker.ts', import.meta.url), { type: 'module' });
		worker.onmessage = (e: MessageEvent<{ id: number; outcome: ThumbOutcome }>) => {
			const done = pending.get(e.data.id);
			pending.delete(e.data.id);
			inFlight--;
			done?.(e.data.outcome);
			pump();
		};
		worker.onerror = err => {
			console.warn('[gallery] worker failed, reading on the main thread:', err);
			worker?.terminate();
			worker = null;
			const lost = [...pending.values()];
			pending.clear();
			inFlight = 0;
			lost.forEach(r => r({ kind: 'read' }));
			pump();
		};
	} catch (err) {
		console.warn('[gallery] no worker, reading on the main thread:', err);
		worker = null;
	}
	return worker;
}

function pump(): void {
	while (inFlight < WORKER_SLOTS && waiting.length) {
		const job = waiting.shift()!;
		const w = getWorker();
		inFlight++;
		if (!w) {
			setTimeout(() => readDiorThumb(job.file).catch((): ThumbOutcome => ({ kind: 'read' })).then(o => { inFlight--; job.resolve(o); pump(); }), 0);
			continue;
		}
		const id = nextId++;
		pending.set(id, job.resolve);
		w.postMessage({ id, file: job.file });
	}
}

const readInWorker = (file: File) => new Promise<ThumbOutcome>(resolve => { waiting.push({ file, resolve }); pump(); });

// ── main-thread render of a .dior without an embedded thumbnail ───────────────
let renderChain: Promise<unknown> = Promise.resolve();
const idle = () => new Promise<void>(resolve => {
	const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
	if (ric) ric(() => resolve(), { timeout: 2000 }); else setTimeout(resolve, 50);
});

function canvasBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
	return new Promise(resolve => canvas.toBlob(resolve, type, 0.85));
}

/** The drawing rendered at THUMB_MAX px long side; null for an empty drawing. Throws if the file cannot be read. */
export function renderDiorThumb(file: File): Promise<Blob | null> {
	const run = async () => {
		await idle();
		const { parseDior, frameOf, renderDior } = await import('../components/strata/canvas/diorRender');
		const project = await parseDior(await file.arrayBuffer());
		let f: { width: number; height: number };
		try { f = frameOf(project); } catch { return null; }
		const width = f.width >= f.height ? THUMB_MAX : Math.max(1, Math.round(THUMB_MAX * f.width / f.height));
		const canvas = await renderDior(project, { width });
		let blob = await canvasBlob(canvas, 'image/webp');
		if (!blob || blob.type !== 'image/webp') blob = await canvasBlob(canvas, 'image/jpeg');
		return blob;
	};
	const p = renderChain.then(run, run);
	renderChain = p.catch(() => {});
	return p;
}

// ── public ────────────────────────────────────────────────────────────────────
async function load(key: string, getFile: () => Promise<File>): Promise<ThumbResult> {
	const cached = await get<Blob>(key, thumbStore).catch(() => undefined);
	if (cached) return { kind: 'ok', url: URL.createObjectURL(cached) };
	let file: File;
	try { file = await getFile(); } catch { return { kind: 'read' }; }
	if (file.size > GALLERY_MAX_BYTES) return { kind: 'big' };
	const out = await readInWorker(file);
	let blob: Blob | null;
	if (out.kind === 'thumb') blob = out.thumb;
	else if (out.kind === 'noThumb') {
		try { blob = await renderDiorThumb(file); } catch { return { kind: 'read' }; }
		if (!blob) return { kind: 'empty' };
	} else return { kind: out.kind };
	set(key, blob, thumbStore).catch(() => {});
	return { kind: 'ok', url: URL.createObjectURL(blob) };
}

/** The card's thumbnail, memoised for the session. `getFile` is called only on a cache miss. */
export function thumbFor(key: string, getFile: () => Promise<File>): Promise<ThumbResult> {
	let p = memo.get(key);
	if (!p) { p = load(key, getFile); memo.set(key, p); }
	return p;
}

/** A thumbnail already in hand (a recent's own image): shown through the same memo. */
export function thumbFromBlob(key: string, blob: Blob): Promise<ThumbResult> {
	let p = memo.get(key);
	if (!p) { p = Promise.resolve({ kind: 'ok', url: URL.createObjectURL(blob) }); memo.set(key, p); }
	return p;
}
