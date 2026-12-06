// Super Riso — exports (PNG HQ, GIF, PNG-sequence). Their own engine instance, so an HQ ×2 or a GIF never reallocates the live
// engine's textures nor leaves its result in the live canvas. Always synchronous, always at the full level (decision 5), on
// their own flatten canvas.
//
// v3.26.116: ONE export engine, kept for the session. Up to v3.26.115 each export created a WebGL context and destroyed it at
// its last frame; its compile hit the program cache the live view had filled with its blocking first use. Since the live view
// waits for its programs without blocking (engine.ready, Lab v23.31), nothing fills that cache within the session: the first
// export of a technique in a browser that never compiled it blocked for the whole compile (~15 s measured on the dev server).
// Now the export engine is created and its programs issued in the background once the live view has the technique ready
// (prewarmExport, from applySuperRiso: after, so the two compiles do not compete — measured: issued at the same time as the live
// view's it was not done any earlier, the GPU process ran about two heavy batches at once), and between exports it only keeps its
// programs and fixed textures (Engine.trim frees the frame-size targets). An export that starts before its programs are done
// still waits for them (the blocking first use): it is never exported without the effect.
// v3.27.4: that wait no longer freezes the page — the export handlers ask exportReady() until it is true before rendering
// (exportWait.ts). The blocking first use stays as the last resort (no KHR_parallel_shader_compile, or the wait gave up).
// v3.27.4: a frame that cannot carry the effect (a program that does not compile, a lost context, no textures) reports it
// (failure.ts, `inExport`): the export handler does not write the file, and the UI says why.
//   PNG HQ: no exportFrame → one frame, trimmed after it.
//   GIF / PNG-sequence: exportFrame { index, count, fps } → trimmed after count − 1.

import { createEngine, type Engine, type EngineAssets } from './engine';
import { fullMode, prepare, engineParams, seedOf, seedTickFor, opts, type SuperRisoInput } from './frame';
import { flatten, exportFlat, drawBack } from './bridge';
import { DEBUG } from './runtimeConfig';
import { reportSuperRisoFailure, getSuperRisoFailure, failureKind } from './failure';
import { handOf } from './preparing';
import type { SuperRisoSettings } from '../../../../types/strataTypes';

let kept: Engine | null = null;
const warmed = new Set<string>();

function engineFor(assets: EngineAssets): Engine {
	if (kept && kept.gl.isContextLost()) { kept = null; warmed.clear(); }
	return kept ??= createEngine(document.createElement('canvas'), assets, { preserveDrawingBuffer: true });
}

/** Live side (applySuperRiso), once the live view has this technique ready: issue the export engine's programs, once per technique
 *  (and, in Fotocopia, per medium: Lab v23.41). */
export function prewarmExport(s: SuperRisoSettings, assets: EngineAssets): void {
	const key = s.technique + handOf(s);
	if (warmed.has(key) && kept && !kept.gl.isContextLost()) return;
	warmed.add(key);
	try { engineFor(assets).ready(s.technique, handOf(s), opts(fullMode())); } catch (e) { console.warn('[SuperRiso] export engine prewarm failed', e); }
}

/**
 * Exports (exportWait.ts): can a frame of this technique render without waiting for a compile? Never waits; issues the export
 * engine's programs the first time it is asked. An engine that cannot be created answers yes: the frame reports why.
 */
export function exportReady(s: SuperRisoSettings, assets: EngineAssets): boolean {
	try { warmed.add(s.technique + handOf(s)); return engineFor(assets).ready(s.technique, handOf(s), opts(fullMode())); } catch { return true; }
}

/** @returns true when offCtx now holds the opaque Super Riso frame */
export function renderExportFrame(offCtx: CanvasRenderingContext2D, w: number, h: number, inp: SuperRisoInput, assets: EngineAssets | null): boolean {
	const t0 = performance.now();
	const pendingFailure = getSuperRisoFailure();
	if (pendingFailure) { reportSuperRisoFailure(pendingFailure.kind, 'export frame after a failure', undefined, true); return false; }
	if (!assets) { reportSuperRisoFailure('load', 'export before the textures arrived', undefined, true); return false; }
	const ef = inp.exportFrame;
	const last = !ef || ef.index >= ef.count - 1;
	let eng: Engine | null = null;
	try {
		eng = engineFor(assets);
		const m = fullMode();
		const fr = prepare(w, h, inp, m);
		const flat = flatten(exportFlat, offCtx.canvas, fr.fw, fr.fh, fr.base, inp.isDarkMode);
		eng.setSource(flat, true);
		eng.render({ ...engineParams(fr), seed: seedOf(seedTickFor(inp)) }, opts(m));
		if (eng.gl.isContextLost()) { reportSuperRisoFailure('context', 'the export engine lost its context', undefined, true); return false; }
		drawBack(offCtx, eng.canvas, eng.width, eng.height, w, h, !!fr.style.crisp);
		if (DEBUG) console.info(`[SuperRiso] export frame ${ef ? `${ef.index + 1}/${ef.count}` : 'single'} ${w}×${h} → sim ${eng.width}×${eng.height}: ${(performance.now() - t0).toFixed(1)} ms · ${eng.lastVariants}`);
		return true;
	} catch (e) {
		// a failed export engine is dropped (a fresh one next time)
		const lost = !!eng?.gl.isContextLost();
		kept?.destroy(); kept = null; warmed.clear(); eng = null;
		reportSuperRisoFailure(failureKind(e, lost), 'exception in an export frame', e, true);
		return false;
	} finally {
		if (last && eng && !eng.gl.isContextLost()) eng.trim();
	}
}
