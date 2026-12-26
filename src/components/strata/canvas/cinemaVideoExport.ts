import { toast } from 'sonner';
import { exportSuccessToast } from './exportSuccessToast';
import { playSound } from '../../../utils/soundManager';
import { downloadBlob } from '../../../utils/downloadBlob';
import { analytics } from '../../../analytics/analytics';
import { UNTITLED_PROJECT_SENTINEL } from '../../../constants/project';
import { projectFileStem } from '../../../utils/projectMeta';
import { pixelVideoSize, renderCinemaVideo, videoSize, type LiveCameraClock, type VideoQuality, type VideoStart } from './cinemaVideo';
import { timelapseProgress } from './timelapseProgress';
import { keepScreenAwake, type WakeLockLike } from './timelapseExport';
import type { AnimationExportRenderOptions } from './animationExportRender';
import type { TranslationParams } from '../../../i18n';
import type { Waypoint } from '../../../types/strataTypes';
import { isFlatView, flatViewCamera } from '../../../utils/flatView';
import { frameInView } from '../../../utils/formatFrame';
import type { OrbitTake } from './orbitTake';
import { socialVideoFactor, socialVideoSize } from '../../../utils/socialExport';
import { pixelGridOf } from '../../../utils/pixelGrid';

type TFunction = (key: string, params?: TranslationParams) => string;

/** What the menu chose (CinemaVideoSection): set before REQUEST_EXPORT 'video', consumed by the export. */
export type CinemaVideoRequest = {
	long: number; fps: number; duration: number; loops: number; start: VideoStart; framing: VideoFraming; quality: VideoQuality;
	/** Pixel art: the clip is the view (or the frame) × this whole factor, not `long`. */
	pixelFactor?: number;
	/** «Grabar toma» (orbitTake.ts): the artist's take; the clip lasts the take. */
	take?: OrbitTake;
	/** «Recorrido» (cinemaTour.ts): `duration` is Narrativa's whole tour, closed as a loop. */
	tour?: boolean;
};

/** Flat view with a frame: the clip is the Formato frame or the view, like the PNG's «Encuadre». */
export type VideoFraming = 'format' | 'view';

let _next: CinemaVideoRequest | null = null;

export function setNextCinemaVideo(request: CinemaVideoRequest): void {
	_next = request;
}

/**
 * «Vídeo» of CINEMA: the clip rendered frame by frame (cinemaVideo.ts) into an MP4, with the progress modal of the
 * timelapse (kind 'video') and the screen kept awake. Whatever happens — done, canceled, failed — the lock is released, the
 * progress closes and onFinish runs. `missedSuperRiso`: Super Riso failed on a frame → no file (SuperRisoHealth says why).
 */
export async function exportAsCinemaVideo(
	options: AnimationExportRenderOptions & { waypoints?: Waypoint[] },
	live: LiveCameraClock,
	projectName: string,
	onFinish: () => void,
	t: TFunction,
	missedSuperRiso: () => boolean,
): Promise<void> {
	const request = _next;
	_next = null;
	const controller = new AbortController();
	let lock: WakeLockLike | null = null;
	try {
		if (!request) throw new Error('video: no request');
		// «Encuadre: Formato» (flat view only: in the 3D presets the canvas already is the format gate, formatGate.ts).
		const s = options.state;
		const rect = request.framing === 'format' && isFlatView(s) && s.format ? frameInView(s.format, flatViewCamera(s).z, s.isAnimationMode) : undefined;
		const w = rect ? rect.w : options.w, h = rect ? rect.h : options.h;
		const social = request.quality === 'social';
		// The frame with pixel art: the live canvas, counted in cells (utils/pixelGrid.ts).
		const grid = rect && request.pixelFactor ? pixelGridOf(s, options) : null;
		const cell = !grid ? 0 : social ? socialVideoFactor(grid.cols, grid.rows) : grid.size * request.pixelFactor!;
		const k = grid ? undefined : request.pixelFactor && social ? socialVideoFactor(w, h) : request.pixelFactor;
		const size = grid ? pixelVideoSize(grid.cols, grid.rows, cell)
			: k ? pixelVideoSize(w, h, k)
			: social ? socialVideoSize(w, h)
			: rect ? videoSize(rect.w, rect.h, request.long) : videoSize(options.w, options.h, request.long);
		timelapseProgress.start(controller, 'video');
		lock = await keepScreenAwake();
		const blob = await renderCinemaVideo(options, {
			...size,
			fps: request.fps,
			duration: request.duration,
			loops: request.loops,
			start: request.start,
			quality: request.quality,
			scale: k,
			cells: grid ? { grid, cell } : undefined,
			live,
			rect: grid ? undefined : rect,
			take: request.take,
			tour: request.tour,
			signal: controller.signal,
			onProgress: info => timelapseProgress.update(info),
		});
		if (missedSuperRiso()) return;
		const displayName = projectName === UNTITLED_PROJECT_SENTINEL ? t('topbar.file.untitledProject') : projectName;
		downloadBlob(blob, `${projectFileStem(displayName)}.mp4`);
		exportSuccessToast(t, t('toast.export.video.successTitle'), t('toast.export.video.successDesc'), 2500);
		playSound('success');
		const kind = request.take ? 'video_take' : options.state.isAnimationMode ? 'video_animation' : 'video';
		analytics.exported(social ? `${kind}_social` : kind, options.state.mode);
	} catch (e) {
		if (e instanceof DOMException && e.name === 'AbortError') {
			toast(t('toast.export.video.canceled'), { duration: 2000 });
		} else {
			console.error('Export video failed', e);
			toast.error(t('toast.export.video.errorTitle'), { description: t('common.pleaseRetry'), duration: 3000 });
		}
	} finally {
		if (lock) await lock.release().catch(() => {});
		timelapseProgress.end();
		onFinish();
	}
}
