import { createStore, get, set, entries, delMany } from 'idb-keyval';
import { readDiorThumb, GALLERY_MAX_BYTES, THUMB_MAX, type ThumbOutcome } from './diorThumbCore';
import { thumbKeysToPrune } from './thumbCachePrune';
import { readStoredImage, toStoredImage, type StoredImage } from './storedImage';

// Gallery thumbnails (v3.27.0). Order of the sources for one card:
//   1. the IndexedDB cache (key: relative path or name + size + lastModified): reopening a folder is instant;
//   2. the worker (workers/diorThumb.worker.ts), at most WORKER_SLOTS files in flight: reads the .dior and takes the
//      thumbnail the save embedded. Cards ask ahead of the scroll (preload) and again once on screen (`urgent`): an
//      on-screen card goes before every preloaded one still waiting;
//   3. a .dior without one (saved before v3.21.0): rendered on the main thread with the app's own renderer
//      (canvas/diorRender.ts — never the public dior-render.js), ONE at a time, in idle time.
// A result is memoised for the session; only images go to the cache (a failure is retried next session). Each cache entry
// carries the day it was last used; pruneThumbCacheWhenIdle() trims the cache (utils/thumbCachePrune.ts).
// The image is stored as bytes since v3.31.42 (utils/storedImage.ts): touching the date rewrote the record with the Blob
// it had just read, the pattern that makes Safari mix up its Blob files.

export type ThumbResult = { kind: 'ok'; url: string } | { kind: 'empty' } | { kind: 'big' } | { kind: 'read' };

/** What the cache holds per key: the image as bytes since v3.31.42; `blob` before it; a bare Blob before the last-use date. */
type CacheValue = { image: StoredImage; used: number } | { blob: Blob; used: number } | Blob;

const usedOf = (v: CacheValue, now: number) => v instanceof Blob ? now : v.used;
async function writeCache(key: string, blob: Blob, used: number): Promise<void> {
	await set(key, { image: await toStoredImage(blob), used }, thumbStore);
}

const thumbStore = createStore('diorame-gallery-thumbs', 'thumbs');
const memo = new Map<string, Promise<ThumbResult>>();
/** 3 measured without long tasks on 40 files of 5.7 MB (v3.27.0); 2 until then. */
const WORKER_SLOTS = 3;
/** The last-use date is rewritten at most once a day per entry: a read is not a write every time. */
const TOUCH_MS = 86_400_000;

export const thumbKey = (path: string, size: number, lastModified: number) => `${path}|${size}|${lastModified}`;

// ── worker queue ──────────────────────────────────────────────────────────────
type Job = { key: string; file: File; urgent: boolean; resolve: (o: ThumbOutcome) => void };
let worker: Worker | null | undefined;
let nextId = 1;
let inFlight = 0;
const waiting: Job[] = [];
const urgentKeys = new Set<string>();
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
		urgentKeys.delete(job.key);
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

/** Urgent jobs go after the urgent ones already waiting (first seen, first served), before every preloaded one. */
function enqueue(job: Job): void {
	if (!job.urgent) { waiting.push(job); return; }
	const firstNormal = waiting.findIndex(j => !j.urgent);
	waiting.splice(firstNormal < 0 ? waiting.length : firstNormal, 0, job);
}

function readInWorker(key: string, file: File): Promise<ThumbOutcome> {
	return new Promise(resolve => { enqueue({ key, file, urgent: urgentKeys.has(key), resolve }); pump(); });
}

/** The card is on screen: its job, if still waiting, moves ahead of the preloaded ones (or will, once it is queued). */
function bump(key: string): void {
	urgentKeys.add(key);
	const i = waiting.findIndex(j => j.key === key);
	if (i < 0 || waiting[i].urgent) return;
	const [job] = waiting.splice(i, 1);
	enqueue({ ...job, urgent: true });
}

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

// ── cache ─────────────────────────────────────────────────────────────────────
async function readCache(key: string): Promise<Blob | null> {
	const v = await get<CacheValue>(key, thumbStore).catch(() => undefined);
	if (!v) return null;
	const blob = await readStoredImage(v instanceof Blob ? v : 'image' in v ? v.image : v.blob);
	if (!blob) return null;
	const now = Date.now();
	if (!('image' in v) || now - v.used > TOUCH_MS) writeCache(key, blob, now).catch(() => {});
	return blob;
}

let lastPrune = 0;
/** Called when the panel opens: in idle time, drops what thumbKeysToPrune says. Never more than once a minute. */
export function pruneThumbCacheWhenIdle(): void {
	const now = Date.now();
	if (now - lastPrune < 60_000) return;
	lastPrune = now;
	idle()
		.then(async () => {
			const all = await entries<IDBValidKey, CacheValue>(thumbStore);
			// An entry from before the last-use date counts as used now: it gets its date at its next read.
			const list = all.map(([key, v]) => ({ key: String(key), used: usedOf(v, now) }));
			const drop = thumbKeysToPrune(list, Date.now());
			if (drop.length) await delMany(drop, thumbStore);
		})
		.catch(err => console.warn('[gallery] thumbnail cache not pruned:', err));
}

// ── public ────────────────────────────────────────────────────────────────────
async function load(key: string, getFile: () => Promise<File>): Promise<ThumbResult> {
	const cached = await readCache(key);
	if (cached) return { kind: 'ok', url: URL.createObjectURL(cached) };
	let file: File;
	try { file = await getFile(); } catch { return { kind: 'read' }; }
	if (file.size > GALLERY_MAX_BYTES) return { kind: 'big' };
	const out = await readInWorker(key, file);
	let blob: Blob | null;
	if (out.kind === 'thumb') blob = out.thumb;
	else if (out.kind === 'noThumb') {
		try { blob = await renderDiorThumb(file); } catch { return { kind: 'read' }; }
		if (!blob) return { kind: 'empty' };
	} else return { kind: out.kind };
	writeCache(key, blob, Date.now()).catch(() => {});
	return { kind: 'ok', url: URL.createObjectURL(blob) };
}

/** The card's thumbnail, memoised for the session. `getFile` is called only on a cache miss. `urgent`: the card is on
 *  screen (not just near it), so its read goes before the preloaded ones. */
export function thumbFor(key: string, getFile: () => Promise<File>, urgent = false): Promise<ThumbResult> {
	if (urgent) bump(key);
	let p = memo.get(key);
	if (!p) { p = load(key, getFile).finally(() => urgentKeys.delete(key)); memo.set(key, p); }
	return p;
}

/** A thumbnail already in hand (a recent's own image): shown through the same memo. */
export function thumbFromBlob(key: string, blob: Blob): Promise<ThumbResult> {
	let p = memo.get(key);
	if (!p) { p = Promise.resolve({ kind: 'ok', url: URL.createObjectURL(blob) }); memo.set(key, p); }
	return p;
}
