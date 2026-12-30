import { useEffect, useMemo, useState } from 'react';
import { useStrataCamera } from '../StrataContext';
import { ExportHelper, ExportPrimary, ExportSetting } from './exportConfigParts';
import { ExportGroupHeader, ExportSeparator } from './exportMenuParts';
import { useTranslation } from '../../../i18n';
import { setNextCinemaVideo, type VideoFraming } from '../canvas/cinemaVideoExport';
import { isFlatView, flatViewCamera } from '../../../utils/flatView';
import { frameInView } from '../../../utils/formatFrame';
import { setNextRecordingSeconds } from '../canvas/exportHandlers';
import { largestVideoLong, pixelVideoSize, videoFrameCount, videoSize, videoRate, PIXEL_VIDEO_FACTORS, VIDEO_DURATIONS, VIDEO_LONG_SIDES, VIDEO_LOOPS, VIDEO_RATES, type VideoQuality, type VideoStart } from '../canvas/cinemaVideo';
import { isHeavyVideo, tourSeconds } from '../canvas/cinemaTour';
import { cameraWaypoints } from '../canvas/cameraWaypoints';
import { timelapseCodec } from '../canvas/timelapseEncode';
import { isTouchDevice } from '../../../utils/formatExport';
import { fitsInstagram, socialVideoFactor, socialVideoSize } from '../../../utils/socialExport';
import { flatExportState } from '../../../utils/formatGate';
import { pixelGridOf } from '../../../utils/pixelGrid';
import { toast } from 'sonner';
import { orbitTake, isOrbitView, TAKE_MAX_SECONDS } from '../canvas/orbitTake';

// Remembered between exports (per-viewer convenience, like the timelapse's choices).
const PREFS_KEY = 'diorame-video-prefs';
type Prefs = { duration: number; tour: boolean; loops: number; start: VideoStart; fps: number; long: number; quality: VideoQuality; factor: number };
// Touch devices: up to 1920 (memory: the MP4 is assembled in RAM, docs/cinema-video-proposal.md §4); 4K on desktop only.
const longSides = (): readonly number[] => (isTouchDevice() ? VIDEO_LONG_SIDES.filter(l => l <= 1920) : VIDEO_LONG_SIDES);
const defaults = (): Prefs => ({ duration: VIDEO_DURATIONS[0], tour: true, loops: VIDEO_LOOPS[0], start: 'start', fps: VIDEO_RATES[0], long: 1920, quality: 'standard', factor: 2 });
// Pixel art: the largest factor offered keeps the long side under the sizes' own cap.
const maxPixelLong = (): number => longSides()[longSides().length - 1];
const readPrefs = (): Prefs => {
	const d = defaults();
	try {
		const p = JSON.parse(window.localStorage.getItem(PREFS_KEY) || '{}');
		return {
			duration: VIDEO_DURATIONS.includes(p.duration) ? p.duration : d.duration,
			tour: p.tour !== false,
			loops: VIDEO_LOOPS.includes(p.loops) ? p.loops : d.loops,
			start: p.start === 'now' ? 'now' : 'start',
			fps: VIDEO_RATES.includes(p.fps) ? p.fps : d.fps,
			long: longSides().includes(p.long) ? p.long : d.long,
			quality: p.quality === 'max' || p.quality === 'social' ? p.quality : 'standard',
			factor: PIXEL_VIDEO_FACTORS.includes(p.factor) ? p.factor : d.factor,
		};
	} catch (_) { return d; }
};
const savePrefs = (p: Prefs) => { try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (_) { /* not remembered */ } };

/**
 * «Vídeo» under «Movimiento» in the CINEMA export menu: the clip rendered frame by frame (canvas/cinemaVideo.ts).
 * Length (seconds, or flipbook loops in animation), start, rate and size (long side, the canvas' aspect), and one primary
 * button with the real size under it. Sizes are probed with VideoEncoder.isConfigSupported (H.264). Where none can be
 * encoded, the section falls back to recording the live canvas (MediaRecorder) for the chosen length.
 */
export function CinemaVideoSection({ dark, close, only }: {
	dark: boolean;
	close: () => void;
	/** The new interface has the clip and the take as two destinations. Without it, one under the other. */
	only?: 'video' | 'take';
}) {
	// With the camera: its speed decides how long «Recorrido» is.
	const { state, dispatch, getState } = useStrataCamera();
	const { t, language } = useTranslation();
	const [prefs, setPrefs] = useState<Prefs>(readPrefs);
	const update = (p: Partial<Prefs>) => setPrefs(prev => { const next = { ...prev, ...p }; savePrefs(next); return next; });
	const isAnim = state.isAnimationMode;
	// Flat view with a frame: «Encuadre» Formato / Vista, as in its PNG (FlatCaptureSection); Formato first.
	const hasFrame = isFlatView(state) && !!state.format;
	const [framingChoice, setFraming] = useState<VideoFraming>('format');
	const framing: VideoFraming = hasFrame ? framingChoice : 'view';
	const frame = framing === 'format' && state.format ? frameInView(state.format, flatViewCamera(state).z, state.isAnimationMode) : null;
	// Pixel art: sizes are the view × k, k whole (the PNG's ×1 / ×2), keyed by k in `long`; any other scale
	// draws art pixels of uneven width. No «Máx.» search: a factor that does not encode is disabled. A frame counts by its
	// cells on screen, as the export does (utils/pixelGrid.ts).
	const cells = pixelGridOf(state, state.viewportSize);
	const isPixel = !!cells;
	const grid = frame ? cells : null;
	const w = grid ? grid.cols * grid.size : frame ? frame.w : state.viewportSize.w;
	const h = grid ? grid.rows * grid.size : frame ? frame.h : state.viewportSize.h;

	const sizes = useMemo(() => {
		if (!(w > 0 && h > 0)) return [];
		if (isPixel) {
			const all = PIXEL_VIDEO_FACTORS.map(k => ({ long: k, ...pixelVideoSize(w, h, k) }));
			const fit = all.filter(s => Math.max(s.width, s.height) <= maxPixelLong());
			return fit.length > 0 ? fit : all.slice(0, 1);
		}
		return longSides().map(long => ({ long, ...videoSize(w, h, long) }));
	}, [w, h, isPixel]);
	// «Redes»: one size, computed as the export will (Plana's frame is what its camera shows in it).
	const isSocial = prefs.quality === 'social';
	const seen = flatExportState(getState());
	const seenFrame = frame && seen.format ? frameInView(seen.format, flatViewCamera(seen).z, seen.isAnimationMode) : { w, h };
	const counted = grid ? { w: grid.cols, h: grid.rows } : seenFrame;
	const socialFactor = isPixel ? socialVideoFactor(counted.w, counted.h) : undefined;
	const socialSize = !(w > 0 && h > 0) ? null : socialFactor ? pixelVideoSize(counted.w, counted.h, socialFactor) : socialVideoSize(seenFrame.w, seenFrame.h);
	const [support, setSupport] = useState<Record<string, boolean>>({});
	const key = (s: { width: number; height: number }, fps: number) => `${s.width}x${s.height}@${fps}`;
	useEffect(() => {
		let alive = true;
		for (const s of isSocial && socialSize ? [...sizes, socialSize] : sizes) {
			const k = key(s, prefs.fps);
			if (support[k] !== undefined) continue;
			timelapseCodec(s.width, s.height, prefs.fps).then(codec => { if (alive) setSupport(prev => ({ ...prev, [k]: codec !== null })); });
		}
		return () => { alive = false; };
	}, [sizes, prefs.fps, isSocial, socialSize?.width, socialSize?.height]); // eslint-disable-line react-hooks/exhaustive-deps

	// The largest choice that will not encode becomes «Máx.», the largest size this browser encodes with this aspect
	// (H.264 caps a frame at ~9.4 Mpx: a 4:5 or 3:2 frame does not fit at 3840); any other that will not encode is disabled.
	const [maxLong, setMaxLong] = useState<Record<string, number | null>>({});
	const top = sizes[sizes.length - 1];
	const topKey = top ? key(top, prefs.fps) : '';
	const topFails = !isPixel && !!top && support[topKey] === false;
	useEffect(() => {
		if (!topFails || maxLong[topKey] !== undefined || sizes.length < 2) return;
		let alive = true;
		largestVideoLong(w, h, sizes[sizes.length - 2].long, top.long, async (width, height) => (await timelapseCodec(width, height, prefs.fps)) !== null)
			.then(l => { if (alive) setMaxLong(prev => ({ ...prev, [topKey]: l })); });
		return () => { alive = false; };
	}, [topFails, topKey]); // eslint-disable-line react-hooks/exhaustive-deps
	const topMax = topFails ? maxLong[topKey] : undefined;
	const choices = sizes.map(s => s === top && topFails && topMax ? { ...s, ...videoSize(w, h, topMax), encodeLong: topMax, isMax: true } : { ...s, encodeLong: s.long, isMax: false });
	const works = (c: typeof choices[number]) => c.isMax || support[key(c, prefs.fps)];

	const probed = sizes.length > 0 && sizes.every(s => support[key(s, prefs.fps)] !== undefined);
	const unsupported = typeof VideoEncoder === 'undefined' || (probed && sizes.every(s => !support[key(s, prefs.fps)]));

	const segment = <V extends string | number,>(label: string, options: { value: V; label: string; tooltip?: string; disabled?: boolean }[], value: V, onChange: (v: V) => void) => (
		<ExportSetting<V> label={label} options={options} value={value} onChange={onChange} dark={dark} />
	);
	// «Recorrido» (canvas/cinemaTour.ts): Narrativa's whole tour as a loop; the live recording cannot make one. Its own
	// choice, so that the seconds the other cameras remember stay as they are.
	const isStory = state.cinematicType === 'storytelling';
	const stops = useMemo(() => (isStory ? cameraWaypoints(getState()).length : 0), [isStory, state.shapes, state.locked3DLayers, state.hiddenLayers]); // eslint-disable-line react-hooks/exhaustive-deps
	const tourLasts = unsupported ? null : tourSeconds(state, stops);
	const isTour = tourLasts !== null && prefs.tour;
	const duration = isTour ? tourLasts : prefs.duration;
	const durations = VIDEO_DURATIONS.map(d => ({ value: d, label: t('topbar.timelapse.seconds', { n: d }) }));
	const length = isAnim
		? segment(t('topbar.video.loops'), VIDEO_LOOPS.map(n => ({ value: n, label: `×${n}` })), prefs.loops, n => update({ loops: n }))
		: tourLasts !== null
		? segment<number | 'tour'>(t('topbar.timelapse.duration'), [{ value: 'tour', label: t('topbar.video.tour') }, ...durations], isTour ? 'tour' : prefs.duration, d => update(d === 'tour' ? { tour: true } : { tour: false, duration: d }))
		: segment(t('topbar.timelapse.duration'), durations, prefs.duration, d => update({ duration: d }));

	// No H.264 encoder here: the live recording of before, with the chosen length.
	if (unsupported) {
		if (only === 'take') return <ExportPrimary label={t('topbar.video.take.record')} summary={t('topbar.timelapse.sizeUnsupported')} disabled dark={dark} onExport={() => {}} />;
		const record = () => {
			if (isAnim) dispatch({ type: 'SET_ANIMATION_EXPORT_LOOPS', payload: prefs.loops });
			else setNextRecordingSeconds(prefs.duration);
			dispatch({ type: 'REQUEST_EXPORT', payload: 'mp4' });
			close();
		};
		return (
			<>
				<ExportHelper dark={dark}>{t('topbar.video.liveFallback')}</ExportHelper>
				{length}
				<ExportPrimary label={t('topbar.video.record')} summary={t('topbar.video.liveSummary')} dark={dark} onExport={record} />
			</>
		);
	}

	const chosenLong = isPixel ? prefs.factor : prefs.long;
	const picked = choices.find(s => s.long === chosenLong);
	const searching = topFails && topMax === undefined;
	const isTop = (c?: { long: number }) => !!c && !!top && c.long === top.long;
	const regular = picked && (works(picked) || (searching && isTop(picked))) ? picked : [...choices].reverse().find(c => works(c)) ?? picked ?? choices[choices.length - 1];
	const chosen = isSocial && socialSize ? { ...socialSize, long: socialFactor ?? Math.max(socialSize.width, socialSize.height), encodeLong: Math.max(socialSize.width, socialSize.height), isMax: false } : regular;
	const sizeSegment = isSocial && chosen ? segment(t('topbar.timelapse.size'), [{ value: 'social', label: `${chosen.width} × ${chosen.height} px` }], 'social', () => {}) : segment(t('topbar.timelapse.size'), choices.map(c => {
		const off = support[key(c, prefs.fps)] === false && !c.isMax && !(c === choices[choices.length - 1] && topMax === undefined);
		if (isPixel) return { value: c.long, label: `×${c.long}`, disabled: off, tooltip: off ? t('topbar.timelapse.sizeUnsupported') : t('topbar.video.pixelFactor.tooltip', { size: `${c.width} × ${c.height}` }) };
		return { value: c.long, label: c.isMax ? t('topbar.video.max') : `${c.long} px`, disabled: off, tooltip: c.isMax ? t('topbar.video.max.tooltip', { size: `${c.width} × ${c.height}` }) : off ? t('topbar.timelapse.sizeUnsupported') : undefined };
	}), chosen?.long ?? chosenLong, l => update(isPixel ? { factor: l } : { long: l }));
	const qualitySegment = segment<VideoQuality>(t('topbar.video.quality'), [
		{ value: 'standard', label: t('topbar.video.quality.standard'), tooltip: t('topbar.video.quality.standard.tooltip') },
		{ value: 'max', label: t('topbar.video.quality.max'), tooltip: t('topbar.video.quality.max.tooltip') },
		{ value: 'social', label: t('topbar.export.social'), tooltip: t('topbar.video.quality.social.tooltip') },
	], prefs.quality, q => update({ quality: q }));
	const ok = !chosen ? false : chosen.isMax ? true : !isSocial && searching && isTop(chosen) ? undefined : support[key(chosen, prefs.fps)];
	const seconds = (videoFrameCount(state, prefs.fps, duration, prefs.loops) / prefs.fps).toLocaleString(language, { maximumFractionDigits: 1 });
	const tourBytes = isTour && chosen ? videoRate(prefs.quality, chosen.width, chosen.height, prefs.fps, isTouchDevice()).bitrate / 8 * duration : 0;
	const sizeText = chosen ? `${chosen.width} × ${chosen.height} px` : '';
	// «Grabar toma» (canvas/orbitTake.ts): in the Free camera the clip is the artist's take, rendered when it stops.
	const isTake = isOrbitView(state);
	const recordTake = () => {
		if (!chosen) return;
		const request = { long: chosen.encodeLong, fps: prefs.fps, duration: prefs.duration, loops: prefs.loops, start: 'start' as const, framing: 'view' as const, quality: prefs.quality, pixelFactor: isPixel ? chosen.long : undefined };
		orbitTake.start((take, reason) => {
			if (!take) { toast(t('toast.take.tooShort'), { duration: 2500 }); return; }
			if (reason === 'limit') toast(t('toast.take.limit', { secs: TAKE_MAX_SECONDS }), { duration: 3000 });
			if (reason === 'left') toast(t('toast.take.left'), { duration: 3000 });
			setNextCinemaVideo({ ...request, take });
			dispatch({ type: 'REQUEST_EXPORT', payload: 'video' });
		});
		close();
	};
	const rateSegment = segment(t('topbar.timelapse.rate'), VIDEO_RATES.map(f => ({ value: f, label: t('topbar.timelapse.fps', { n: f }) })), prefs.fps, f => update({ fps: f }));
	const takeButton = (
			<ExportPrimary
				secondary
				label={t('topbar.video.take.record')}
				summary={ok ? t('topbar.video.take.summary', { size: sizeText, fps: prefs.fps, secs: TAKE_MAX_SECONDS }) : sizeText}
				disabled={!ok || !orbitTake.canRecord() || state.exportRequest !== null}
				dark={dark}
				onExport={recordTake}
			/>
	);
	const takeBlock = isTake && only !== 'video' && (
		<>
			<ExportSeparator dark={dark} />
			<ExportGroupHeader label={t('topbar.video.take.group')} dark={dark} />
			<ExportHelper dark={dark}>{t('topbar.video.take.hint')}</ExportHelper>
			{takeButton}
		</>
	);
	const start = () => {
		if (!chosen) return;
		setNextCinemaVideo({ long: chosen.encodeLong, fps: prefs.fps, duration, tour: isTour, loops: prefs.loops, start: isTour ? 'start' : prefs.start, framing, quality: prefs.quality, pixelFactor: isPixel ? chosen.long : undefined });
		dispatch({ type: 'REQUEST_EXPORT', payload: 'video' });
		close();
	};

	if (only === 'take') {
		return (
			<>
				<ExportHelper dark={dark}>{t('topbar.video.take.hint')}</ExportHelper>
				{rateSegment}
				{sizeSegment}
				{qualitySegment}
				{takeButton}
			</>
		);
	}

	return (
		<>
			<ExportHelper dark={dark}>{t('topbar.video.hint')}</ExportHelper>
			{hasFrame && segment<VideoFraming>(t('topbar.snapshot.framing'), [
				{ value: 'format', label: t('topbar.snapshot.framing.format') },
				{ value: 'view', label: t('topbar.snapshot.framing.view') },
			], framing, setFraming)}
			{length}
			{!isTour && segment<VideoStart>(t('topbar.video.from'), [
				{ value: 'start', label: t('topbar.video.fromStart') },
				{ value: 'now', label: t('topbar.video.fromNow') },
			], prefs.start, s => update({ start: s }))}
			{rateSegment}
			{sizeSegment}
			{qualitySegment}
			{isSocial && chosen && !(grid ? fitsInstagram(seenFrame.w, seenFrame.h, 'video') : fitsInstagram(chosen.width, chosen.height, 'video')) && <ExportHelper dark={dark}>{t('topbar.video.socialAspect')}</ExportHelper>}
			{isHeavyVideo(tourBytes, isTouchDevice()) && <ExportHelper dark={dark}>{t('topbar.video.tourHeavy', { size: Math.round(tourBytes / 1e6).toLocaleString(language) })}</ExportHelper>}
			<ExportPrimary
				label={t('topbar.export.video')}
				summary={ok === undefined ? `${sizeText} · ${t('topbar.timelapse.checking')}`
					: ok ? t('topbar.timelapse.rowDesc', { size: sizeText, fps: prefs.fps, secs: seconds })
					: `${sizeText} · ${t('topbar.timelapse.sizeUnsupported')}`}
				disabled={!ok}
				dark={dark}
				onExport={start}
			/>
			{takeBlock}
		</>
	);
}
