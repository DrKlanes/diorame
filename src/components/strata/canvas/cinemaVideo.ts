import type { RenderContext } from './renderContext';
import { renderFrame } from './renderPipeline';
import { computeCinematicTick, CINEMATIC_DEPTH_MULTIPLIER, type OrbitState } from './cinematicCamera';
import { createMp4Writer, timelapseCodec, type Mp4Rate, type Mp4Writer } from './timelapseEncode';
import { getAnimationFrames } from '../../../utils/animationFrames';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { depthPositions, depthSpan, depthZ } from '../../../utils/layerDepth';
import type { AnimationExportRenderOptions } from './animationExportRender';
import type { GizmoHandles } from './drawGizmo';
import type { AppState, UIState, Waypoint } from '../../../types/strataTypes';
import { drawnRect, type Rect } from '../../../utils/formatFrame';
import { cellScale } from '../../../utils/pixelGrid';
import { askWholeCells, type WholeCells } from './wholeCells';
import { isTouchDevice } from '../../../utils/formatExport';
import { takeAt, type OrbitTake } from './orbitTake';
import { particlesInLoop, stateInLoop } from './cinemaTour';

// CINEMA video rendered frame by frame (docs/cinema-video-proposal.md P1): the same renderFrame as the live view,
// in its own canvases and refs, on a virtual clock — no dropped frames, Super Riso at export quality, any size — encoded
// to H.264 MP4 through the timelapse's writer. renderFrame is not touched: the camera tick at its end reads Date.now(), so
// for the length of each (synchronous) render Date.now() answers the virtual time of the frame.

export const VIDEO_DURATIONS: readonly number[] = [5, 15, 30];
export const VIDEO_RATES: readonly number[] = [30, 60];
export const VIDEO_LONG_SIDES: readonly number[] = [1280, 1920, 3840];
export const VIDEO_LOOPS: readonly number[] = [1, 3, 6];

/** «Calidad»: «Estándar», the bitrate of before; «Máxima», near-constant quality (see videoRate); «Redes»,
 * what Instagram takes: a fixed bitrate and the size of utils/socialExport.ts. */
export type VideoQuality = 'standard' | 'max' | 'social';

/** «Redes»: under the 25 Mbit/s Meta publishes, with room for an encoder that overshoots. */
export const SOCIAL_BITRATE = 20e6;

/** Pixel-art sizes: the view × k, k whole, so every art pixel is k × k video pixels (never 4 and 5 alternating). */
export const PIXEL_VIDEO_FACTORS: readonly number[] = [1, 2, 3, 4];

/** Where the camera starts: the beginning of its move (the same file every time) or where the live view is now. */
export type VideoStart = 'start' | 'now';

/** The live camera's clock and orbit, for a video that starts «now». */
export type LiveCameraClock = { accumulatedTime: number; accumulatedHandheldTime: number; orbit: OrbitState };

export type CinemaVideoOptions = {
	width: number;
	height: number;
	fps: number;
	/** Seconds; in animation mode the flipbook decides (loops × its cycle). */
	duration: number;
	loops: number;
	start: VideoStart;
	live: LiveCameraClock;
	quality: VideoQuality;
	/** Pixel art: the exact render scale k (the clip is the view × k, cut to even sides). */
	scale?: number;
	/** Pixel art in the flat view, «Encuadre: Formato»: the live canvas, which is the frame, in whole cells instead of `rect`
	 * (formatSnapshot.ts, renderPixelFrame); width × height are the cells', cut to even sides. */
	cells?: WholeCells;
	/** Flat view, «Encuadre: Formato»: the frame in the active plane (frameInView); width × height has its aspect. */
	rect?: Rect;
	/** «Grabar toma» (orbitTake.ts): the camera and the state of each frame come from the artist's take; `duration`
	 * and `loops` are ignored, the clip lasts the take. */
	take?: OrbitTake;
	/** «Recorrido» (cinemaTour.ts): `duration` is Narrativa's whole tour, and the clip is a loop from its first stop. */
	tour?: boolean;
	signal?: AbortSignal;
	onProgress?: (p: { done: number; total: number; fraction: number; etaMs: number | null }) => void;
};

/**
 * The orbit the clip starts from. Órbita has no move to start from: its pose IS the user's (drag, pan), so both
 * «Desde el inicio» and «Desde ahora» take the live one, settled on its target (the live view eases towards it; a still
 * camera would otherwise drift for its first frames). The other presets ignore the orbit. Before, «Desde el inicio» reset
 * Órbita to the default pose (azimuth 0, elevation 0.2, no pan): the video was another camera than the one on screen.
 */
export function videoOrbit(live: OrbitState): OrbitState {
	return { ...live, azimuth: live.targetAzimuth, elevation: live.targetElevation };
}

/** The view × k (pixel art), each side cut down to even (H.264): at most one video pixel lost on an odd side. */
export function pixelVideoSize(w: number, h: number, k: number): { width: number; height: number } {
	const even = (v: number) => Math.max(2, 2 * Math.floor(v / 2));
	return { width: even(w * k), height: even(h * k) };
}

/** Even sides with the canvas' aspect and this long side (H.264 needs even sides). */
export function videoSize(w: number, h: number, long: number): { width: number; height: number } {
	const even = (v: number) => Math.max(2, 2 * Math.round(v / 2));
	return w >= h ? { width: even(long), height: even(long * h / w) } : { width: even(long * w / h), height: even(long) };
}

/**
 * The largest long side in [lo, hi] whose size (this aspect) `encodes`, or null if none does. H.264 caps a frame
 * at ~9.4 Mpx (36 864 macroblocks, levels 5.1–5.2): 3840 × 2160 fits, a taller 3840 × 2716 does not. Binary search on even sides.
 */
export async function largestVideoLong(w: number, h: number, lo: number, hi: number, encodes: (width: number, height: number) => Promise<boolean>): Promise<number | null> {
	const fits = (long: number) => { const s = videoSize(w, h, long); return encodes(s.width, s.height); };
	if (!(await fits(lo))) return null;
	let a = lo, b = hi;
	while (b - a > 2) {
		const m = 2 * Math.floor((a + b) / 4);
		if (m <= a) break;
		if (await fits(m)) a = m; else b = m;
	}
	return a;
}

/** The flipbook sequence played once (ping-pong: forth and back without repeating the ends), as layer indices. */
export function flipbookCycle(state: UIState): number[] {
	const frames = getAnimationFrames(state);
	if (state.animationPlaybackMode !== 'pingpong' || frames.length < 3) return frames;
	return [...frames, ...frames.slice(1, -1).reverse()];
}

/** How many video frames: the duration, or `loops` whole flipbook cycles in animation mode. */
export function videoFrameCount(state: UIState, fps: number, duration: number, loops: number): number {
	const cycle = state.isAnimationMode ? flipbookCycle(state) : [];
	if (cycle.length > 0) return Math.max(1, Math.round(cycle.length * loops / state.animationFramerate * fps));
	return Math.max(1, Math.round(duration * fps));
}

/** 0.3 bits per pixel and frame (1080p30 ≈ 19 Mbit/s, ~70 MB for 30 s), between 4 and 80 Mbit/s: high for the riso grain, bounded in RAM. */
export const videoBitrate = (width: number, height: number, fps: number): number =>
	Math.round(Math.min(80e6, Math.max(4e6, width * height * fps * 0.3)));

/**
 * Rate control of each «Calidad». Estándar: videoBitrate, variable. Máxima: H.264 QP 18 (16 is Mediabunny's «very high»:
 * ~75 Mbit/s at 1280 × 960) where the encoder offers constant quality; elsewhere 1.2 bits per pixel and frame held
 * constant, up to 120 Mbit/s on desktop and 40 on touch devices (the MP4 is assembled in RAM: 30 s ≈ 150 MB on an iPad).
 */
export function videoRate(quality: VideoQuality, width: number, height: number, fps: number, touch: boolean): Mp4Rate {
	if (quality === 'standard') return { bitrate: videoBitrate(width, height, fps) };
	if (quality === 'social') return { bitrate: SOCIAL_BITRATE, constant: true };
	const bitrate = Math.round(Math.min(touch ? 40e6 : 120e6, Math.max(8e6, width * height * fps * 1.2)));
	return touch ? { bitrate, constant: true } : { bitrate, quantizer: 18, constant: true };
}

const aborted = () => new DOMException('canceled', 'AbortError');
const yieldToPage = () => new Promise<void>(r => setTimeout(r, 0));

/** Renders and encodes the clip; resolves with the MP4. Throws AbortError when `signal` aborts. */
export async function renderCinemaVideo(options: AnimationExportRenderOptions & { waypoints?: Waypoint[] }, o: CinemaVideoOptions): Promise<Blob> {
	// «Máxima» may need a higher level (its bitrate); where that is not encoded, the size's own level and Estándar's rate
	// (Estándar probes as before: at 8 Mbit/s, the level of the size and rate).
	let rate = videoRate(o.quality, o.width, o.height, o.fps, isTouchDevice());
	let codec = o.quality !== 'standard' ? await timelapseCodec(o.width, o.height, o.fps, rate.bitrate) : null;
	if (!codec) {
		if (o.quality !== 'social') rate = videoRate('standard', o.width, o.height, o.fps, false);
		codec = await timelapseCodec(o.width, o.height, o.fps);
	}
	if (!codec) throw new Error(`no H.264 encoder for ${o.width}×${o.height} at ${o.fps} fps here`);
	// «Encuadre: Formato» in the flat view: the PNG Formato's recipe (formatSnapshot.ts), at the zoom of the view so the FX
	// keep the size they have on screen. Without a rect, the view, as before.
	const r = o.rect && drawnRect(o.rect, o.width, o.height, options.state.drawingZoom);
	const scale = o.cells ? cellScale(o.cells.grid, o.cells.cell, options) : r?.scale ?? o.scale ?? o.width / options.w;
	const vw = r?.w ?? options.w;
	const vh = r?.h ?? options.h;
	const take = o.take;
	const asked: AppState = take ? takeAt(take, 0).state : r ? { ...options.state, drawingZoom: r.zoom, drawingPan: r.pan } : options.state;
	const total = take ? Math.max(1, Math.round(take.durationMs / 1000 * o.fps)) : videoFrameCount(asked, o.fps, o.duration, o.loops);
	const base = o.tour ? stateInLoop(asked, options, total / o.fps) : asked;
	// A take keeps the flipbook frame the artist saw in each live frame.
	const cycle = base.isAnimationMode && !take ? flipbookCycle(base) : [];
	const waypoints = options.waypoints ?? [];

	const exportCanvas = document.createElement('canvas');
	const exportCtx = exportCanvas.getContext('2d', { alpha: false })!;
	const offscreen = document.createElement('canvas');
	const helper = document.createElement('canvas');
	const composition = document.createElement('canvas');
	const pixel = document.createElement('canvas');
	pixel.width = 1; pixel.height = 1;
	const pixelLayer = o.cells ? askWholeCells(pixel, o.cells) : null;
	// Pixel art: the art-pixel buffer gets NO context here. processPixelArt asks for willReadFrequently, as in the live
	// view, and that must be its first context: read through a GPU context, Chrome ends up creating every
	// later 2D canvas of the page on the CPU until reload (the next export took 4× as long) and the bytes read differ
	// from the live view's. Measured: docs/ux-debt.md, «Velocidad del vídeo de CINE».
	// The encoder reads a 1:1 copy, never a canvas the pipeline renders into (timelapse.ts, measured in Chrome).
	const feed = document.createElement('canvas');
	feed.width = o.width;
	feed.height = o.height;
	const feedCtx = feed.getContext('2d', { alpha: false })!;

	// Persistent across frames, as in the live loop.
	const fromNow = o.start === 'now' && !take;
	const accumulatedTimeRef = { current: fromNow ? o.live.accumulatedTime : 0 };
	const accumulatedHandheldTimeRef = { current: fromNow ? o.live.accumulatedHandheldTime : 0 };
	const orbitRef = { current: take ? takeAt(take, 0).orbit : videoOrbit(o.live.orbit) };
	const step = 1000 / o.fps;
	let clock = 0;

	// The pose of frame 0: one tick of zero length at the start time, with the arguments renderFrame's phase 5 passes.
	const poi = base.pointOfInterest;
	const positions = depthPositions(base);
	const poseAt = (frame: number) => computeCinematicTick(
		0, clock, accumulatedTimeRef.current, accumulatedHandheldTimeRef.current, base.cinematicSpeed ?? 1.0, base.cinematicType,
		base.camera, depthSpan(positions, base.totalLayers), base.isHandheldEnabled, base.handheldIntensity,
		poi ? poi.x : 0, poi ? poi.y : 0,
		poi ? depthZ(positions, poi.z) * CINEMATIC_DEPTH_MULTIPLIER : ((depthSpan(positions, base.totalLayers) - 1) / 2) * -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER,
		orbitRef.current, waypoints, base.focalLength, base.viewZoomOffset, base.layerSpacingFactor, Math.min(vw, vh),
		o.tour ? { at: frame % total / total, seconds: total / o.fps } : undefined,
	);
	const first = poseAt(0);
	const moveParticles = o.tour
		? particlesInLoop(options.particles, options.sortedZs.filter(z => !base.hiddenLayers.includes(Math.round(Math.abs(z / BASE_DEPTH_STEP)))).length, total)
		: null;
	const cameraRef = { current: fromNow ? { ...options.camera } : first.newCamera };
	const storyFocusRef = { current: first.focusLayerIndex };
	const lastShakeRef = { current: first.newShake };
	const lastTimeRef = { current: 0 };
	const wiggleFrameRef = { current: 0 };
	const shapePatternRef = { current: options.shapePattern };
	const noiseCanvasRef = { current: options.noiseCanvas };
	const tempCanvasRef: { current: HTMLCanvasElement | null } = { current: null };

	let writer: Mp4Writer | null = null;
	const t0 = performance.now();
	let lastYield = t0;
	const realNow = Date.now;
	try {
		for (let i = 0; i < total; i++) {
			if (o.signal?.aborted) throw aborted();
			const seconds = i / o.fps;
			// The camera drawn in frame i is the one the previous render's tick computed: the orbit is set one frame ahead.
			const at = take ? takeAt(take, seconds * 1000) : null;
			if (take) orbitRef.current = takeAt(take, (i + 1) / o.fps * 1000).orbit;
			const frameState: AppState = at
				? (at.state.isAnimationMode ? { ...at.state, isAnimationPlaying: false, isOnionSkinEnabled: false } : at.state)
				: cycle.length > 0
				? { ...base, currentLayerIndex: cycle[Math.floor(seconds * base.animationFramerate) % cycle.length], isAnimationPlaying: false, isOnionSkinEnabled: false }
				: base;
			// The wiggle ticks at 4 Hz in the live view (as animationExportRender does for GIF frames).
			// In a loop its steps are fitted to a whole number, so that the last one is as long as the others.
			wiggleFrameRef.current = o.tour ? Math.floor(i * Math.max(1, Math.round(total / o.fps * 4)) / total) : Math.floor(seconds * 4);
			moveParticles?.(i);
			const transformHandlesRef: { current: GizmoHandles | null } = { current: null };
			const rc: RenderContext = {
				state: frameState,
				isDrawing: false,
				currentPoints: [],
				shapesByZ: options.shapesByZ,
				waypoints,
				sortedZs: options.sortedZs,
				transformState: {
					isActive: false, mode: 'none', startP: { x: 0, y: 0 }, startTransform: { x: 0, y: 0, scale: 1, rotation: 0 },
					centerX: 0, centerY: 0, layerBB: null, currentTransform: { x: 0, y: 0, scale: 1, rotation: 0 }, engaged: false,
				},
				cameraRef,
				storyFocusRef,
				lastShakeRef,
				transformHandlesRef,
				poiMarkerSetAtRef: { current: 0 },
				drawnFrameRef: { current: null },
				lastRenderTimeRef: { current: 0 },
				orbitRef,
				accumulatedTimeRef,
				accumulatedHandheldTimeRef,
				lastTimeRef,
				wiggleFrameRef,
				shapePatternRef,
				offscreenCanvasRef: { current: offscreen },
				helperCanvasRef: { current: helper },
				compositionCanvasRef: { current: composition },
				pixelCanvasRef: { current: pixel },
				tempCanvasRef,
				noiseCanvasRef,
				paperImg: options.paperImg,
				risoGrain: options.risoGrain,
				grungeImg: options.grungeImg,
				particles: options.particles,
				flipButtonsEl: null,
				w: vw,
				h: vh,
				getActiveZ: options.getActiveZ,
				skipLiveStroke: true,
				skipCinematicOverlays: true,
				renderScale: scale,
				exportFrame: { index: i, count: total, fps: o.fps },
			};
			// The tick at the end of this render advances the camera by exactly one frame of the clip.
			clock += step;
			lastTimeRef.current = clock - step;
			Date.now = () => clock;
			try {
				renderFrame(exportCtx, rc);
			} finally {
				Date.now = realNow;
			}
			if (o.tour) {
				const next = poseAt(i + 1);
				cameraRef.current = next.newCamera;
				storyFocusRef.current = next.focusLayerIndex;
				lastShakeRef.current = next.newShake;
			}
			// Pixel art: 1:1, cut to the even sides (scaling it would undo the whole factor); otherwise fitted, as before.
			if (o.scale || o.cells) feedCtx.drawImage(exportCanvas, 0, 0, o.width, o.height, 0, 0, o.width, o.height);
			else feedCtx.drawImage(exportCanvas, 0, 0, o.width, o.height);
			writer ??= await createMp4Writer(feed, codec, o.fps, rate, o.tour);
			await writer.add(i);
			if (o.onProgress) {
				const spent = performance.now() - t0;
				o.onProgress({ done: i + 1, total, fraction: (i + 1) / total, etaMs: i >= 2 ? spent / (i + 1) * (total - i - 1) : null });
			}
			if (performance.now() - lastYield > 32) {
				await yieldToPage();
				lastYield = performance.now();
			}
		}
		if (o.signal?.aborted) throw aborted();
		const blob = await writer!.finish();
		writer = null;
		return blob;
	} finally {
		Date.now = realNow;
		if (writer) await writer.cancel().catch(() => {});
		for (const c of [exportCanvas, offscreen, helper, composition, pixel, pixelLayer, feed, tempCanvasRef.current]) {
			if (c) c.width = c.height = 0;
		}
	}
}
