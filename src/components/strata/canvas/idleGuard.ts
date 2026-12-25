import type { RenderContext } from './renderContext';
import { IMAGE_DECODED_EVENT } from '../../../utils/imageAssets';
import { cinemaMoment } from './cinemaTick';
import { timelapseProgress } from './timelapseProgress';

/**
 * Idle-skip. The rAF loop keeps ticking; this decides whether a tick repaints.
 * At rest a DRAW canvas is identical frame after frame (nothing in the DRAW render depends on time:
 * wiggle, particles, handheld, the POI marker and the camera tick are CINEMA-only), so repainting it
 * is pure battery and heat during an hours-long live session. So is a CINEMA view that stands still (Plana, Libre with
 * nobody moving it, any camera at speed 0) without effects that move by themselves: `cinemaMoment` (cinemaTick.ts) says
 * what a frame takes from the clocks, and only when that differs from the last one painted is there something to paint.
 *
 * A tick repaints when, in the last GRACE_MS:
 *   - the state object changed (zoom, pan, layers, undo, palette, theme, frame, load, UI…), or the mode;
 *   - the canvas size or devicePixelRatio changed;
 *   - an async asset arrived (paper, grunge, riso grain, an imported picture) or a web font finished loading;
 *   - any input happened (pointer, touch, wheel, key): the live stroke and the Move preview live in refs;
 *   - the live stroke grew, or a drawing gesture is on;
 *   - the page came back (visibilitychange, pageshow) or the 2D context was restored;
 * and always while exporting (except the timelapse), while the flipbook plays, and while CINEMA moves.
 * While the CINEMA video renders (progress kind `video`, set once the export has begun its
 * frames) nothing repaints, in CINEMA too: the video renders off the loop into its own canvases and the live view
 * would only compete with it. The view resumes on its own when the progress ends.
 * The grace keeps painting ~500 ms past the last change, so nothing is cut mid-transition, and a change newer
 * than the last painted tick always paints at least once (frames slower than the grace included).
 *
 * Kill switch without a deploy: ?idle=0 turns it off (persisted in localStorage), ?idle=1 back on.
 */
const GRACE_MS = 500;

// A PNG being encoded (exportHandlers.ts). canvas.toBlob encodes in the browser's idle time, and in CINEMA the view
// repaints every tick and leaves none: Chrome then waits a full second before encoding, or starts and crawls for up
// to 7 (measured 13 Dec 2026: ~1.15 s per PNG, 70 ms of it encoding). Nothing repaints while one is pending; the
// view resumes by itself. ?pngpause=0 keeps it painting, as before. GO Moisés, 13 Dec 2026.
const PNG_PAUSE = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('pngpause') !== '0';
let pngEncodes = 0;
/** Call right before canvas.toBlob; call what it returns as soon as the blob (or the failure) is back. */
export function pauseLiveViewForEncode(): () => void {
	if (!PNG_PAUSE) return () => {};
	pngEncodes++;
	let done = false;
	return () => { if (!done) { done = true; pngEncodes--; } };
}
// The diorama viewer over the editor (Moisés: the viewer «parece estar afectada por la carga de cinema»). The
// viewer covers the whole screen with its own canvas; underneath, CINEMA kept repainting every tick, FX and all, and
// the two fought for the GPU. Nothing repaints while it is open; the view resumes by itself when it closes.
let covers = 0;
/** Call when a full-screen layer hides the editor; call what it returns when it goes. */
export function pauseLiveViewWhileCovered(): () => void {
	covers++;
	let done = false;
	return () => { if (!done) { done = true; covers--; } };
}
const FLAG_KEY = 'diorame_idle_off';

function readEnabled(): boolean {
	try {
		const param = new URLSearchParams(window.location.search).get('idle');
		if (param === '0') localStorage.setItem(FLAG_KEY, '1');
		else if (param === '1') localStorage.removeItem(FLAG_KEY);
		const off = localStorage.getItem(FLAG_KEY) === '1';
		if (off) console.warn('[idle] idle-skip OFF in this browser (?idle=1 turns it back on)');
		return !off;
	} catch {
		return true;
	}
}

export const IDLE_SKIP_ENABLED = typeof window !== 'undefined' && readEnabled();

// renderFrame calls since load, for the ?perf=1 HUD ("renders/s"), and what woke the last one.
export const renderStats = { count: 0, reason: '' };

/** What a tick of the loop does: paint; nothing at all; or, in a CINEMA view that stands still, only move its clocks, so that
 *  whatever comes next finds the camera where it would have been. */
export type Tick = 'paint' | 'rest' | 'advance';

const isSame = (a: number[] | null, b: number[] | null): boolean => !!a && !!b && a.every((v, i) => v === b[i]);

export function createIdleGuard() {
	let lastChange = performance.now();
	// Last tick that painted. A change newer than it always paints once, whatever the frame time: with the
	// grace alone, a frame slower than GRACE_MS (a huge scene on a slow iPad, a throttled tab) would skip it.
	let lastRender = -Infinity;
	// The moment of CINEMA on the canvas.
	let painted: number[] | null = null;
	let wake = 'start';
	const touch = (e?: Event) => { lastChange = performance.now(); wake = e?.type ?? 'dirty'; };
	let prev: { state: unknown; w: number; h: number; dpr: number; paper: unknown; riso: unknown; grunge: unknown; points: number; drawing: boolean } | null = null;

	const opts = { capture: true, passive: true } as const;
	const inputs = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'wheel', 'keydown', 'keyup'];
	inputs.forEach(t => window.addEventListener(t, touch, opts));
	document.addEventListener('visibilitychange', touch);
	window.addEventListener('pageshow', touch);
	window.addEventListener('resize', touch);
	const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
	fonts?.addEventListener?.('loadingdone', touch);
	// An imported picture finished decoding: it paints nothing until then.
	window.addEventListener(IMAGE_DECODED_EVENT, touch);

	return {
		/** Something outside the render context changed (e.g. the 2D context was restored). */
		markDirty: touch,
		tick(rc: RenderContext): Tick {
			const s = rc.state;
			const now = performance.now();
			const snap = {
				state: s, w: rc.w, h: rc.h, dpr: window.devicePixelRatio || 1,
				paper: rc.paperImg, riso: rc.risoGrain, grunge: rc.grungeImg,
				points: rc.currentPoints.length, drawing: rc.isDrawing,
			};
			const p = prev;
			const changed = !p ? 'start'
				: p.state !== snap.state ? 'state'
				: p.w !== snap.w || p.h !== snap.h || p.dpr !== snap.dpr ? 'size'
				: p.paper !== snap.paper || p.riso !== snap.riso || p.grunge !== snap.grunge ? 'asset'
				: p.points !== snap.points || p.drawing !== snap.drawing || snap.drawing ? 'stroke'
				: '';
			prev = snap;
			if (changed) { lastChange = now; wake = changed; }
			// Exporting repaints every tick (the MP4 of DRAW records this live canvas) — except the timelapse:
			// it renders off the loop into its own canvases, so the live canvas stays idle while it encodes
			// (one repaint on REQUEST_EXPORT and one on FINISH_EXPORT, both state changes).
			// The CINEMA video: same reason as the timelapse, and the live view stays frozen even in CINEMA.
			if (timelapseProgress.get()?.kind === 'video') { renderStats.reason = 'video'; return 'rest'; }
			if (pngEncodes > 0) { renderStats.reason = 'png'; return 'rest'; }
			if (covers > 0) { renderStats.reason = 'covered'; return 'rest'; }
			const exporting = (s.isExporting || s.exportRequest) && s.exportRequest !== 'timelapse';
			const isCinema = s.mode === 'cinematic';
			const moment = isCinema ? cinemaMoment(rc) : null;
			const moves = isCinema && !isSame(moment, painted);
			const always = !IDLE_SKIP_ENABLED || exporting || (s.isAnimationMode && s.isAnimationPlaying);
			if (always || moves || lastChange > lastRender || now - lastChange < GRACE_MS) {
				lastRender = now;
				painted = moment;
				renderStats.reason = always || moves ? 'always' : wake;
				return 'paint';
			}
			return isCinema ? 'advance' : 'rest';
		},
		dispose() {
			inputs.forEach(t => window.removeEventListener(t, touch, opts));
			document.removeEventListener('visibilitychange', touch);
			window.removeEventListener('pageshow', touch);
			window.removeEventListener('resize', touch);
			fonts?.removeEventListener?.('loadingdone', touch);
			window.removeEventListener(IMAGE_DECODED_EVENT, touch);
		},
	};
}
