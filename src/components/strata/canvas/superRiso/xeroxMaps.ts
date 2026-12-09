// Super Riso · Fotocopia — zone maps on the CPU (low resolution, whole frame). Ported 1:1 from the lab
// (engine.studio.js regionMaps):
//   ids  which marker paints each zone (only in "white gaps": the zones closed by the line, as a person colours)
//   ori  stroke direction per colour patch (principal axis), to colour along elongated shapes; since lab v23.18 one row per
//        marker at half resolution (the nearest patch of ITS colour, the next one and the distance to the seam between both)
// They are EXPENSIVE (getImageData + flood fills): never per live frame. Policy (xeroxMaps below):
//   export   computed synchronously from the export frame, every frame (GIF / sequence included).
//   live     computed at once when what they depend on changes (markers, mode, gaps, seed); otherwise the last result
//            is reused and refreshed at most every THROTTLE_MS, only if the image changed, from a copy of the frame.
//            v3.29.4: that refresh is computed in a worker (xeroxMaps.worker.ts, same core: xeroxMapsCore.ts); up to v3.29.3
//            it ran in an idle callback on the main thread, 65–117 ms each ~300 ms in motion on desktop (340 ms with the CPU
//            ×4): Fotocopia stuttered with the camera moving. The main thread only reads the small copy (getImageData) and
//            puts the result into canvases. ?srdebug=1&srmapsync=1: the old main-thread refresh, to compare.
//            Colour itself is identified in the XID shader each frame: only orientation and gaps lag.
// version(): bumps with every new live result; frame.ts puts it in the key so held / refined frames pick it up.

import type { XeroxSettings } from '../../../../types/strataTypes';
import type { RGB } from './inks';
import type { XeroxMarkers } from './xeroxMarkers';
import { regionCore, mapSize, type MapOpts, type MapsData } from './xeroxMapsCore';
import { DEBUG } from './runtimeConfig';

/** The orientation map (lab v23.18): one row of 3 columns per marker; __srOriRows = rows (XCOLOR's uOriRows). */
export type OriMap = HTMLCanvasElement & { __srOriRows?: number };
export type XeroxMaps = { ori: OriMap; ids: HTMLCanvasElement | null };

/** The frame at map size over white, as RGBA (what the lab's regionMaps read). */
function readPixels(src: HTMLCanvasElement, fill: boolean): { d: Uint8ClampedArray; w: number; h: number } {
	const [w, h] = mapSize(src.width, src.height, fill);
	const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(src, 0, 0, w, h);
	return { d: x.getImageData(0, 0, w, h).data, w, h };
}
const canvasOf = (data: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement => {
	const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0); return c;
};
function toMaps(r: MapsData): XeroxMaps {
	const ori: OriMap = canvasOf(r.ori, r.oriW, r.oriH); ori.__srOriRows = r.rows;
	return { ori, ids: r.ids ? canvasOf(r.ids, r.w, r.h) : null };
}
function regionMaps(src: HTMLCanvasElement, o: MapOpts): XeroxMaps {
	const { d, w, h } = readPixels(src, o.fill);
	return toMaps(regionCore(d, w, h, o));
}

// ── Worker ─────────────────────────────────────────────────────────────────────────────────────
type Reply = { id: number; r: MapsData | null; ms: number; noOffscreen?: boolean };
type Pixels = { d: Uint8ClampedArray } | { bmp: ImageBitmap };
let worker: Worker | null = null, workerOk = typeof Worker !== 'undefined' && !(DEBUG && new URLSearchParams(location.search).get('srmapsync') === '1');
let nextId = 0;
const waiting = new Map<number, (r: Reply) => void>();
function inWorker(px: Pixels, w: number, h: number, o: MapOpts): Promise<Reply> | null {
	if (!workerOk) return null;
	try {
		if (!worker) {
			worker = new Worker(new URL('../../../../workers/xeroxMaps.worker.ts', import.meta.url), { type: 'module' });
			worker.onmessage = (e: MessageEvent<Reply>) => { const cb = waiting.get(e.data.id); waiting.delete(e.data.id); cb?.(e.data); };
			// a worker that cannot start: the pending refreshes come back empty and the next ones go the main-thread way
			worker.onerror = () => { workerOk = false; worker?.terminate(); worker = null; waiting.forEach(cb => cb({ id: -1, r: null, ms: 0 })); waiting.clear(); };
		}
		const id = ++nextId;
		return new Promise(res => { waiting.set(id, res); worker!.postMessage({ id, ...px, w, h, o }, ['d' in px ? px.d.buffer : px.bmp]); });
	} catch { workerOk = false; return null; }
}

/** srdebug overlay (perfOverlay.ts): main-thread ms of each live refresh, worker ms, and when each one finished. */
export const mapsStats = { main: [] as number[], worker: [] as number[], at: [] as number[], mode: () => workerOk ? (bitmapOk ? 'worker, lectura en el worker' : 'worker') : 'hilo principal' };
// v3.29.5: the worker also READS the copy (an ImageBitmap of the stage drawn on its OffscreenCanvas): on the iPad (v3.29.4) the main
// thread still paid 33–39 ms per refresh, mostly getImageData waiting for the GPU. A worker without OffscreenCanvas 2D answers
// noOffscreen and the next refreshes read on the main thread again (v3.29.4).
let bitmapOk = typeof createImageBitmap === 'function' && typeof OffscreenCanvas !== 'undefined';
const note = (arr: number[], v: number) => { arr.push(v); if (arr.length > 60) arr.shift(); };

// ── Live policy ────────────────────────────────────────────────────────────────────────────────
const THROTTLE_MS = 300;
type Sig = { motion: readonly number[] | undefined; scene: unknown };
let live: { key: string; maps: XeroxMaps; at: number; sig: Sig } | null = null;
let version = 0;
let job = false;
const stage = document.createElement('canvas');
const idle = (cb: () => void) => { if (typeof requestIdleCallback === 'function') requestIdleCallback(cb, { timeout: THROTTLE_MS }); else setTimeout(cb, 0); };
const sameSig = (a: Sig, b: Sig) => !!a.motion && !!b.motion && a.scene === b.scene && a.motion.length === b.motion.length && a.motion.every((v, i) => v === b.motion![i]);

export const xeroxMapsVersion = (): number => version;

/** flat: the frame flattened for the engine. motion / scene: live only (what moves the image, the state object). */
export function xeroxMaps(flat: HTMLCanvasElement, mk: XeroxMarkers, x: XeroxSettings, srcPaper: RGB, isLive: boolean, motion?: readonly number[], scene?: unknown): XeroxMaps {
	const fill = mk.what === 'fill';
	const o: MapOpts = { keys: fill ? [] : (mk.keys ?? mk.paint), srcPaper, fill, nk: mk.paint.length, cover: x.fillCover, seed: x.fillSeed, stable: fill && x.rv >= 2, boxHex: fill ? mk.paint : null };
	if (!isLive) return regionMaps(flat, o);
	const key = JSON.stringify([fill, o.keys, o.nk, fill ? o.cover : 0, fill ? o.seed : 0, srcPaper, o.stable, o.boxHex]);
	const now = performance.now(), sig: Sig = { motion: motion && [...motion], scene };
	if (!live || live.key !== key) {
		live = { key, maps: regionMaps(flat, o), at: now, sig };
		version++;
		return live.maps;
	}
	if (!job && now - live.at >= THROTTLE_MS && !sameSig(sig, live.sig)) {
		// The flatten canvas is overwritten next frame: copy it now at map size (a plain 2D draw), analyse it when idle.
		const [w, h] = mapSize(flat.width, flat.height, fill);
		if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
		stage.getContext('2d')!.drawImage(flat, 0, 0, w, h);
		job = true; live.at = now; live.sig = sig;
		idle(() => {
			const t0 = performance.now();
			const done = (r: MapsData | null) => {
				job = false;
				if (!r || !live || live.key !== key) return;
				live.maps = toMaps(r); version++; note(mapsStats.at, performance.now());
			};
			const after = (p: Promise<Reply>, t: number) => {
				note(mapsStats.main, t);
				void p.then(a => { const t1 = performance.now(); if (a.noOffscreen) bitmapOk = false; note(mapsStats.worker, a.ms); done(a.r); mapsStats.main[mapsStats.main.length - 1] += performance.now() - t1; });
			};
			if (bitmapOk && workerOk) {
				const ok = (bmp: ImageBitmap) => { const t1 = performance.now(); const p = inWorker({ bmp }, w, h, o); if (p) after(p, sync + performance.now() - t1); else { bmp.close(); job = false; } };
				const p0 = createImageBitmap(stage); const sync = performance.now() - t0;
				void p0.then(ok, () => { bitmapOk = false; job = false; });
				return;
			}
			const px = readPixels(stage, fill);
			const p = inWorker({ d: px.d }, px.w, px.h, o);
			if (p) { after(p, performance.now() - t0); return; }
			done(regionCore(px.d, px.w, px.h, o));
			note(mapsStats.main, performance.now() - t0);
		});
	}
	return live.maps;
}
