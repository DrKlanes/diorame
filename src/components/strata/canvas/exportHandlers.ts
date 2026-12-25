import { toast } from 'sonner';
import { exportSuccessToast } from './exportSuccessToast';
import { playSound } from '../../../utils/soundManager';
import { downloadBlob } from '../../../utils/downloadBlob';
import { watchSuperRisoExport } from './superRiso/failure';
import { analytics } from '../../../analytics/analytics';
import { getFilenameBase, UNTITLED_PROJECT_SENTINEL } from '../../../constants/project';
import { projectFileStem } from '../../../utils/projectMeta';
import { exportLayersZip, type LayerRender } from './layersZip';
import type { TranslationParams } from '../../../i18n';
import { renderSnapshot, renderDrawSnapshot } from './drawSnapshot';
import { renderFormatSnapshot, renderPixelFrame, renderRectSnapshot } from './formatSnapshot';
import { drawingBounds } from './drawingBounds';
import { isFlatView, flatViewCamera } from '../../../utils/flatView';
import { canvasFits, sizeForLongSide, viewScale, MAX_DIMENSION } from '../../../utils/formatExport';
import { pauseLiveViewForEncode } from './idleGuard';
import { frameInView } from '../../../utils/formatFrame';
import { pixelGridOf } from '../../../utils/pixelGrid';
import { socialImage, socialJpeg } from '../../../utils/socialExport';
import type { AnimationExportRenderOptions } from './animationExportRender';
import type { Action } from '../../../types/strataActions';
import type { AppMode, ExportBackground } from '../../../types/strataTypes';

// ─── PNG Export quality singleton ────────────────────────────────────────────────────────
// Set from UI before triggering REQUEST_EXPORT. Reset to 'device' after each export.
// 'social' (CINEMA only): «Redes», a JPEG up to 1440 px wide with the framing on screen (utils/socialExport.ts).
export type CaptureQuality = 'device' | 'hq' | 'social';
let _nextPNGQuality: CaptureQuality = 'device';

export function setNextPNGQuality(quality: CaptureQuality): void {
	_nextPNGQuality = quality;
}

// DRAW only (CINEMA ignores it). Set from the UI before REQUEST_EXPORT, like the quality;
// reset to 'paper' after each export.
let _nextPNGBackground: ExportBackground = 'paper';

export function setNextPNGBackground(background: ExportBackground): void {
	_nextPNGBackground = background;
}

// DRAW only: «Encuadre: Formato» — the PNG is the format frame at this size (px). null = the view
// (device / HQ as before). Set from the UI before REQUEST_EXPORT; reset after each export.
let _nextPNGFormatSize: { width: number; height: number } | null = null;

export function setNextPNGFormatSize(size: { width: number; height: number } | null): void {
	_nextPNGFormatSize = size;
}

// DRAW only: «Encuadre: Dibujo completo» — the PNG is the box of all the visible ink (drawingBounds) with
// this long side (px). null = not this mode. Set from the UI before REQUEST_EXPORT; reset after each export.
let _nextPNGDrawingLongSide: number | null = null;

export function setNextPNGDrawingLongSide(long: number | null): void {
	_nextPNGDrawingLongSide = long;
}

// DRAW only: «Capas (ZIP)» — the same framing and size, one transparent PNG per layer, zipped.
let _nextPNGLayersZip = false;

export function setNextPNGLayersZip(on: boolean): void {
	_nextPNGLayersZip = on;
}

/**
 * t function signature. Passed from the caller (a React component that has
 * access to useTranslation) so toast messages translate with the current UI language.
 * Why: exportHandlers are pure functions outside React's component tree.
 */
type TFunction = (key: string, params?: TranslationParams) => string;

const renderSnapshotAtScale = (
	options: AnimationExportRenderOptions,
	scale: number,
): HTMLCanvasElement => renderSnapshot(options, scale).canvas;

// 2× clamped so the physical size never exceeds MAX_DIMENSION.
const hqScale = (options: AnimationExportRenderOptions): number => viewScale(options.w, options.h, 'hq');

/**
 * Exports the current canvas frame as a PNG file.
 *
 * CINEMA —
 * device: upscales the live canvas to device pixels (legacy behavior, unchanged).
 * hq:     re-renders the whole scene at 2× through the pipeline (true detail).
 * social: the same re-render at the scale of «Redes», saved as a JPEG (the flat view too, both framings).
 * DRAW —  always a re-render (see renderDrawSnapshot): device = ×1, hq = ×2, same framing,
 *         with the background chosen via setNextPNGBackground.
 * Flat front view (CINEMA «Plana») — DRAW's framings Vista and Formato, re-rendered like DRAW (the live
 *         canvas carries the Formato frame overlay) through DRAW's camera, always on the paper: the FX live on it (the
 *         post-transfer ones are lost on solid/transparent; Super Riso has no alpha).
 */
export const exportAsPNG = (
	canvas: HTMLCanvasElement,
	options: AnimationExportRenderOptions,
	projectName: string,
	onFinish: () => void,
	t: TFunction,
): void => {
	const quality = _nextPNGQuality;
	_nextPNGQuality = 'device';
	const background = _nextPNGBackground;
	_nextPNGBackground = 'paper';
	const formatSize = _nextPNGFormatSize;
	_nextPNGFormatSize = null;
	const drawingLong = _nextPNGDrawingLongSide;
	_nextPNGDrawingLongSide = null;
	const layersZip = _nextPNGLayersZip;
	_nextPNGLayersZip = false;
	const isDraw = options.state.mode === 'drawing';
	const isFlat = isFlatView(options.state);
	const social = quality === 'social';
	const isPixel = options.state.fxMasterEnabled && options.state.postProcessingEnabled.pixelArt;
	const socialSize = socialImage(options.w, options.h, isPixel);
	const socialView = (o: AnimationExportRenderOptions): AnimationExportRenderOptions => ({ ...o, w: (socialSize.width + 0.5) / socialSize.scale, h: (socialSize.height + 0.5) / socialSize.scale });
	const format = (isDraw || isFlat) && formatSize ? options.state.format : null;
	// Plana with a frame and pixel art: the cells of the live canvas, which is the frame.
	const grid = format && isFlat ? pixelGridOf(options.state, options) : null;
	// The flat view frames through DRAW's camera; the snapshot's camera is the CINEMA tick's.
	const framed = (o: AnimationExportRenderOptions): AnimationExportRenderOptions => (isFlat ? { ...o, camera: flatViewCamera(o.state) } : o);
	// Super Riso failed while rendering: no file without the effect; the notice is SuperRisoHealth's.
	const missedSuperRiso = watchSuperRisoExport();
	let resumeLiveView = () => {};
	try {
		let src: HTMLCanvasElement;
		// DRAW: the framing resolved once into a render function — the single PNG calls it once; «Capas (ZIP)»
		// calls it once per layer, so both share framing, size and projection by construction.
		let renderDraw: LayerRender | null = null;
		if (isDraw && drawingLong) {
			// Measured again here, from the same state the menu measured: the export never trusts a stale box.
			const box = drawingBounds(options.state);
			if (!box) throw new Error('nothing to frame: the visible layers are empty');
			const size = sizeForLongSide(box, drawingLong);
			if (!canvasFits(size.width, size.height)) throw new Error(`canvas ${size.width}×${size.height} too big for this device`);
			renderDraw = (o, bg) => renderRectSnapshot(o, box, size.width, size.height, bg);
		} else if (grid && formatSize) {
			const s = social ? socialImage(grid.cols, grid.rows, true) : formatSize;
			if (!canvasFits(s.width, s.height)) throw new Error(`canvas ${s.width}×${s.height} too big for this device`);
			renderDraw = o => renderPixelFrame(framed(o), grid, s.width, s.height);
		} else if (format && social) {
			const r = frameInView(format, flatViewCamera(options.state).z, options.state.isAnimationMode);
			const s = socialImage(r.w, r.h, false);
			renderDraw = (o, bg) => renderRectSnapshot(framed(o), r, s.width, s.height, bg, options.state.drawingZoom);
		} else if (format && formatSize) {
			// The device may refuse a canvas this big (it comes back blank): say so instead of saving an empty PNG.
			if (!canvasFits(formatSize.width, formatSize.height)) throw new Error(`canvas ${formatSize.width}×${formatSize.height} too big for this device`);
			renderDraw = (o, bg) => renderFormatSnapshot(framed(o), format, formatSize.width, formatSize.height, bg, isFlat ? options.state.drawingZoom : 1);
		} else if (isDraw || isFlat) {
			const scale = quality === 'hq' ? hqScale(options) : 1;
			renderDraw = (o, bg) => (social ? renderDrawSnapshot(socialView(o), socialSize.scale, bg) : renderDrawSnapshot(o, scale, bg));
		}
		const displayName = projectName === UNTITLED_PROJECT_SENTINEL
			? t('topbar.file.untitledProject')
			: projectName;
		if (renderDraw && layersZip) {
			const stem = projectFileStem(displayName);
			exportLayersZip(options, renderDraw, stem, `${stem} ${t('topbar.snapshot.layersZipSuffix')}.zip`).then(n => {
				exportSuccessToast(t, t('toast.export.layersZip.successTitle'), t('toast.export.layersZip.successDesc', { n }), 2500);
				playSound('success');
				analytics.exported('png_layers_zip', options.state.mode, 'transparent');
			}).catch(e => {
				console.error('Export layers ZIP failed', e);
				toast.error(t('toast.export.snapshot.errorTitle'), { description: t('common.pleaseRetry'), duration: 3000 });
			}).finally(onFinish);
			return;
		}
		if (renderDraw) {
			src = renderDraw(options, isFlat ? 'paper' : background);
		} else if (social) {
			src = renderSnapshotAtScale(socialView(options), socialSize.scale);
		} else if (quality === 'hq') {
			// True 2× re-render. Clamp so the physical size never exceeds MAX_DIMENSION.
			let scale = 2;
			const maxByDim = Math.min(
				MAX_DIMENSION / Math.max(1, options.w),
				MAX_DIMENSION / Math.max(1, options.h),
			);
			if (scale > maxByDim) scale = maxByDim;
			src = renderSnapshotAtScale(options, scale);
		} else {
			// device: upscale the live bitmap to device pixels (unchanged behavior).
			const dpr = window.devicePixelRatio || 1;
			const targetW = Math.min(Math.round(canvas.width * dpr), MAX_DIMENSION);
			const targetH = Math.min(Math.round(canvas.height * dpr), MAX_DIMENSION);
			if (targetW !== canvas.width || targetH !== canvas.height) {
				const off = document.createElement('canvas');
				off.width = targetW;
				off.height = targetH;
				off.getContext('2d')!.drawImage(canvas, 0, 0, targetW, targetH);
				src = off;
			} else {
				src = canvas;
			}
		}
		if (missedSuperRiso()) { onFinish(); return; }
		const sanitizedName = getFilenameBase(displayName);
		// toBlob (async) instead of toDataURL: iPadOS WebKit silently drops
		// downloads of large data: URLs. Toasts and onFinish resolve in the callback.
		// The live view stops painting until the blob is back (idleGuard.ts): the encoder runs in idle time.
		resumeLiveView = pauseLiveViewForEncode();
		const save = (blob: Blob | null) => {
			resumeLiveView();
			if (!blob) {
				console.error("Export PNG failed: toBlob returned null");
				toast.error(t('toast.export.snapshot.errorTitle'), {
					description: t('common.pleaseRetry'),
					duration: 3000,
				});
				onFinish();
				return;
			}
			downloadBlob(blob, `${sanitizedName}-${Date.now()}.${social ? 'jpg' : 'png'}`);
			exportSuccessToast(t, t('toast.export.snapshot.successTitle'), t(social ? 'toast.export.snapshot.successDescJpg' : 'toast.export.snapshot.successDesc'), 2000);
			playSound('success');
			analytics.exported(social ? 'jpg_social' : isDraw && drawingLong ? 'png_drawing' : format ? 'png_format' : quality === 'hq' ? 'png_hq' : 'png', options.state.mode, isDraw ? background : undefined);
			onFinish();
		};
		if (social) socialJpeg(src).then(save);
		else src.toBlob(save, 'image/png');
	} catch (e) {
		resumeLiveView();
		console.error("Export PNG failed", e);
		toast.error(t('toast.export.snapshot.errorTitle'), {
			description: t('common.pleaseRetry'),
			duration: 3000,
		});
		onFinish();
	}
};

/**
 * Static-scene recording duration when not exporting an animation.
 */
const STATIC_RECORD_MS = 6000;

// The length chosen in the menu for the live recording (CinemaVideoSection's fallback where no H.264 encoder
// exists). Consumed by the next exportAsMP4 of a static scene; null = STATIC_RECORD_MS, as before.
let _nextRecordingMs: number | null = null;

export function setNextRecordingSeconds(seconds: number): void {
	_nextRecordingMs = seconds * 1000;
}

// An explicit bitrate. Without it the browser chose one too low for the riso grain, which changes every frame.
const RECORD_BITS_PER_SECOND = 16_000_000;

/**
 * Pre-roll before recorder.start in animation mode. Lets React commit the
 * reset-to-first-frame dispatch and the RAF repaint frame[0] before capture
 * begins. This time is HARMLESS to per-frame timing because playback only
 * starts AFTER recorder.start() — frame[0] is simply held static until then.
 */
const ANIMATION_SETTLE_MS = 80;

/**
 * Animation recording context. When provided, exportAsMP4 records the live
 * flipbook for `loops` complete cycles instead of a fixed-length static clip.
 */
export type AnimationRecordOptions = {
	dispatch: (action: Action) => void;
	framerate: number;       // fps preset (4 | 6 | 8)
	frameCount: number;      // number of real animation frames in the sequence
	firstFrameIndex: number; // layer index of the first frame (for a clean loop start)
	loops: number;           // complete loops to record (1 | 2 | 3)
};

/**
 * Records the canvas and downloads it as WebM or MP4.
 *
 * Without `animation`: records a fixed STATIC_RECORD_MS clip of the live canvas
 * (legacy behavior — cinematic scene, no flipbook).
 *
 * With `animation`: records exactly `loops` complete cycles of the flipbook.
 * Timing sequence (see ANIMATION_SETTLE_MS for the pre-roll rationale):
 *   1. Stop any current playback + jump to frame[0] (stable, clean loop start).
 *   2. Wait ANIMATION_SETTLE_MS so frame[0] is committed + painted.
 *   3. recorder.start() captures frame[0]; THEN start playback so frame[0]
 *      gets its full period before the first ADVANCE.
 *   4. Stop after durationMs = period × frameCount × loops — exactly when the
 *      next wrap to frame[0] would occur, so loops are clean and we never
 *      capture an extra frame.
 *   5. recorder.onstop stops playback and downloads the blob.
 *
 * onFinish is called inside recorder.onstop (async) and on error.
 *
 * `watchSuperRiso` (superRiso/exportWait.ts): the recording is of the live canvas, so if Super Riso fails while it
 * lasts the rest would go out without the effect — the recording stops there and no file is written (the notice is
 * SuperRisoHealth's). It returns «stop watching».
 */
export const exportAsMP4 = (
	canvas: HTMLCanvasElement,
	projectName: string,
	recordedChunksRef: { current: Blob[] },
	onFinish: () => void,
	t: TFunction,
	mode: AppMode,
	animation?: AnimationRecordOptions,
	watchSuperRiso?: (onFail: () => void) => () => void,
): void => {
	let unwatch: (() => void) | undefined;
	const recordMs = _nextRecordingMs ?? STATIC_RECORD_MS;
	_nextRecordingMs = null;
	try {
		const stream = canvas.captureStream(60);
		let mimeType = 'video/webm;codecs=vp9';
		let ext = 'webm';
		if (MediaRecorder.isTypeSupported('video/mp4;codecs=h264')) {
			mimeType = 'video/mp4;codecs=h264'; ext = 'mp4';
		} else if (MediaRecorder.isTypeSupported('video/mp4')) {
			mimeType = 'video/mp4'; ext = 'mp4';
		}

		const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: RECORD_BITS_PER_SECOND });
		recordedChunksRef.current = [];
		let failed = false;
		let timer: ReturnType<typeof setTimeout> | null = null;
		unwatch = watchSuperRiso?.(() => {
			failed = true;
			if (timer) clearTimeout(timer);
			if (recorder.state !== 'inactive') { recorder.stop(); return; }
			// not recording yet (the pre-roll, or it had failed before starting): nothing to stop
			if (animation) animation.dispatch({ type: 'SET_ANIMATION_PLAYING', payload: false });
			onFinish();
		});
		if (failed) return;
		recorder.ondataavailable = (e) => {
			if (e.data.size > 0) recordedChunksRef.current.push(e.data);
		};
		recorder.onstop = () => {
			// Stop the playback we started for the recording (animation mode only).
			if (animation) {
				animation.dispatch({ type: 'SET_ANIMATION_PLAYING', payload: false });
			}
			unwatch?.();
			if (failed) { recordedChunksRef.current = []; onFinish(); return; }
			const blob = new Blob(recordedChunksRef.current, { type: mimeType });
			const displayName = projectName === UNTITLED_PROJECT_SENTINEL
				? t('topbar.file.untitledProject')
				: projectName;
			const sanitizedName = getFilenameBase(displayName);
			downloadBlob(blob, `${sanitizedName}-${Date.now()}.${ext}`);
			exportSuccessToast(t, t('toast.export.animation.successTitle'), t('toast.export.animation.successDesc'), 2000);
			playSound('success');
			analytics.exported(animation ? 'mp4_animation' : 'mp4', mode);
			onFinish();
		};

		if (animation) {
			const period = 1000 / animation.framerate;
			const durationMs = period * animation.frameCount * animation.loops;
			// 1. Stable start: stop any current playback, jump to frame[0].
			animation.dispatch({ type: 'SET_ANIMATION_PLAYING', payload: false });
			animation.dispatch({ type: 'SET_CURRENT_LAYER', payload: animation.firstFrameIndex });
			// 2-4. Pre-roll, then record + start playback, then stop after `loops` cycles.
			timer = setTimeout(() => {
				recorder.start();
				// Start playback AFTER capture begins: the first ADVANCE fires one
				// period later, so frame[0] is captured for its full period.
				animation.dispatch({ type: 'SET_ANIMATION_PLAYING', payload: true });
				timer = setTimeout(() => { recorder.stop(); }, durationMs);
			}, ANIMATION_SETTLE_MS);
		} else {
			recorder.start();
			timer = setTimeout(() => { recorder.stop(); }, recordMs);
		}
	} catch (e) {
		console.error("Export MP4 failed", e);
		unwatch?.();
		// On error, ensure playback doesn't keep running.
		if (animation) {
			animation.dispatch({ type: 'SET_ANIMATION_PLAYING', payload: false });
		}
		toast.error(t('toast.export.animation.errorTitle'), {
			description: t('common.pleaseRetry'),
			duration: 3000,
		});
		onFinish();
	}
};
