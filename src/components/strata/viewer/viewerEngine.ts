// The diorama viewer's engine (v3.31.15), shared by the product screen (DioramaViewer) and the measuring page
// (TiltSpike): bakes a project's layers, draws them moved by the eye — the motion sensor plus a drag — and keeps the
// framing (zoom, pan, lens). No React, and it dispatches nothing: a canvas, a frame loop that draws only on change.
import type { DiorProject } from '../canvas/diorRender';
import type { createTiltInput } from '../../../utils/tiltInput';
import { bakeScene, refocus, releaseScene, type BakedScene } from './bakeLayers';
import { drawViewerFrame } from './drawViewerFrame';
import { attachViewerGestures, type ViewerFraming } from './viewerGestures';

export type ViewerSettings = {
	amplitude: number; convergence: number;
	reach: number;                   // the eye's furthest position, in units of the amplitude
	cover: boolean; zoom: number;
	shadow: boolean; fog: number;
	maxDpr: number; maxZoom: number;
};
// Chosen by Moisés on a Pixel 8a and an iPad (v3.31.8–3.31.14): the front nearly still, the back moves; no haze, no shadows.
export const VIEWER_DEFAULTS: Readonly<ViewerSettings> = {
	amplitude: 0.16, convergence: 0.7, reach: 2, cover: true, zoom: 1, shadow: false, fog: 0, maxDpr: 2, maxZoom: 4,
};
/** The viewer's lens, mm: below 100 the layers come apart, 600 with zoom is a pleasure (Moisés, 15 Dec 2026). */
export const VIEWER_FOCAL_MM = { min: 100, max: 600 } as const;

export type ViewerEvents = {
	/** A bake at the current framing landed (also the first one of a project). */
	onBaked?(scene: BakedScene): void;
	onError?(message: string): void;
	/** The framing left, or came back to, the one a project opens with. */
	onFramed?(framed: boolean): void;
	/** The eye moved: someone is looking. */
	onMove?(): void;
	onTap?(): void;
	onDoubleTap?(): void;
};

const SHARP_BUDGET = 160 * 1048576, WHOLE_BUDGET = 64 * 1048576;
const REST: ViewerFraming = { zoom: 1, x: 0, y: 0 };

export type ViewerEngine = ReturnType<typeof createViewerEngine>;

export function createViewerEngine(canvas: HTMLCanvasElement, tilt: ReturnType<typeof createTiltInput>, settings: ViewerSettings, events: ViewerEvents) {
	const ctx = canvas.getContext('2d', { alpha: false })!;
	const buffer = document.createElement('canvas');
	let project: DiorProject | null = null;
	let scene: BakedScene | null = null;
	// Every layer entire, smaller: what is drawn while the framing moves, before the bake at the new framing lands.
	let whole: BakedScene | null = null, wholeKey = '';
	let dark: boolean | null = null, focal: number | null = null;
	let view: ViewerFraming = REST, bakedView: ViewerFraming = REST;
	let bakeId = 0, raf = 0, disposed = false, timer = 0, dirty = true, lastX = 9, lastY = 9, seenAngle = -1;
	let frames = 0, fpsSince = performance.now(), lastFrame = performance.now();
	const drag = { x: 0, y: 0 };
	const stats = { fps: 0, worstGap: 0, drawMs: 0, drawMsMax: 0, draws: 0, bakes: 0, turns: 0, eyeX: 0, eyeY: 0 };

	const bake = async () => {
		const id = ++bakeId;
		const p = project, v = view;
		if (!p) return;
		const dpr = Math.min(window.devicePixelRatio || 1, settings.maxDpr);
		const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
		try {
			const common = {
				width: w, height: h, amplitude: settings.amplitude, convergence: settings.convergence, reach: settings.reach,
				cover: settings.cover, shadow: settings.shadow, fog: settings.fog, dark, focalLength: focal,
			};
			const next = await bakeScene(p, { ...common, zoom: settings.zoom * v.zoom, panX: v.x, panY: v.y, whole: false, budget: SHARP_BUDGET });
			if (disposed || id !== bakeId) { releaseScene(next); return; }
			releaseScene(scene);
			scene = next;
			bakedView = v;
			stats.bakes++;
			canvas.width = w; canvas.height = h;
			dirty = true;
			events.onBaked?.(next);
			const key = `${w}x${h}|${dark}`;
			if (wholeKey !== key) {
				const all = await bakeScene(p, { ...common, zoom: settings.zoom, panX: 0, panY: 0, whole: true, budget: WHOLE_BUDGET });
				if (disposed || id !== bakeId) { releaseScene(all); return; }
				releaseScene(whole);
				whole = all; wholeKey = key;
			}
		} catch (e) {
			if (!disposed && id === bakeId) events.onError?.(e instanceof Error ? e.message : String(e));
		}
	};
	const bakeSoon = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(bake, ms); };

	const tick = (now: number) => {
		raf = requestAnimationFrame(tick);
		frames++;
		stats.worstGap = Math.max(stats.worstGap, now - lastFrame);
		lastFrame = now;
		if (now - fpsSince >= 1000) { stats.fps = frames * 1000 / (now - fpsSince); frames = 0; fpsSince = now; }

		const r = tilt.reading, R = settings.reach;
		const ex = Math.max(-R, Math.min(R, r.eyeX + drag.x)), ey = Math.max(-R, Math.min(R, r.eyeY + drag.y));
		stats.eyeX = ex; stats.eyeY = ey;
		if (r.screenAngle !== seenAngle) { if (seenAngle !== -1) stats.turns++; seenAngle = r.screenAngle; }
		const eyeMoved = Math.abs(ex - lastX) > 1e-4 || Math.abs(ey - lastY) > 1e-4;
		if (!scene || !(dirty || eyeMoved)) return;
		const t0 = performance.now();
		const live = view.zoom / bakedView.zoom, shadowReach = Math.min(canvas.width, canvas.height) * 0.012;
		const moved = view.zoom !== bakedView.zoom || view.x !== bakedView.x || view.y !== bakedView.y;
		if (moved && whole) drawViewerFrame(ctx, buffer, whole, { x: ex, y: ey }, shadowReach, view);
		else drawViewerFrame(ctx, buffer, scene, { x: ex, y: ey }, shadowReach, { zoom: live, x: view.x - bakedView.x * live, y: view.y - bakedView.y * live });
		stats.drawMs = performance.now() - t0;
		stats.drawMsMax = Math.max(stats.drawMsMax, stats.drawMs);
		stats.draws++;
		if (eyeMoved) events.onMove?.();
		lastX = ex; lastY = ey; dirty = false;
	};

	// The picture may leave the screen by what it has beyond it, plus a little: enough to nudge, never to lose it.
	const setView = (zoom: number, x: number, y: number) => {
		const z = Math.max(1, Math.min(settings.maxZoom, zoom));
		if (scene) {
			const f = scene.coverFit * settings.zoom * z, slack = Math.min(canvas.width, canvas.height) * 0.08;
			const lx = Math.max(0, scene.inkW * f / 2 - canvas.width / 2) + slack, ly = Math.max(0, scene.inkH * f / 2 - canvas.height / 2) + slack;
			x = Math.max(-lx, Math.min(lx, x)); y = Math.max(-ly, Math.min(ly, y));
		}
		view = { zoom: z, x, y };
		dirty = true;
	};
	// Drawn scaled while the fingers move; baked at its size when they rest.
	const settle = () => {
		events.onFramed?.(view.zoom !== 1 || view.x !== 0 || view.y !== 0);
		bakeSoon(350);
	};
	const recalibrate = () => { drag.x = drag.y = 0; tilt.recentre(); };
	const resetFraming = () => { setView(1, 0, 0); settle(); };

	const detach = attachViewerGestures(canvas, {
		view: () => view, setView, settle, drag, reach: settings.reach, maxZoom: settings.maxZoom,
		onTap: () => events.onTap?.(), onDoubleTap: () => events.onDoubleTap?.(),
	});
	const onResize = () => bakeSoon(250);
	window.addEventListener('resize', onResize);
	raf = requestAnimationFrame(tick);

	return {
		stats,
		drag,
		get scene() { return scene; },
		get whole() { return whole; },
		get view() { return view; },
		/** A project to look at, from its opening framing. `focalLength`: null = the project's own lens; `theme`: null = its own. */
		load(next: DiorProject, focalLength: number | null = null, theme: boolean | null = dark) {
			project = next;
			focal = focalLength;
			dark = theme;
			releaseScene(scene); releaseScene(whole);
			scene = whole = null; wholeKey = '';
			view = bakedView = REST;
			drag.x = drag.y = 0;
			events.onFramed?.(false);
			void bake();
		},
		// The lens moves at once with the bitmaps there are (drawn scaled), and they are baked again when it rests.
		setFocal(focalLength: number) {
			focal = focalLength;
			if (scene) { scene = refocus(scene, focal); dirty = true; }
			if (whole) whole = refocus(whole, focal);
			bakeSoon(350);
		},
		/** null = the project's own theme. */
		setDark(next: boolean | null) { dark = next; void bake(); },
		recalibrate,
		resetFraming,
		dispose() {
			disposed = true;
			cancelAnimationFrame(raf);
			window.clearTimeout(timer);
			window.removeEventListener('resize', onResize);
			detach();
			releaseScene(scene); releaseScene(whole);
			scene = whole = null;
			buffer.width = buffer.height = 0;
		},
	};
}
