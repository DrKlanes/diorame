// The diorama viewer's engine (v3.31.15), shared by the product screen (DioramaViewer) and the measuring page
// (TiltSpike): bakes a project's layers, draws them moved by the eye — the motion sensor plus a drag — and keeps the
// framing (zoom, pan, lens). No React, and it dispatches nothing: a canvas, a frame loop that draws only on change.
import type { DiorProject } from '../canvas/diorRender';
import type { createTiltInput } from '../../../utils/tiltInput';
import { bakeScene, refocus, releaseScene, type BakedScene } from './bakeLayers';
import { drawViewerFrame } from './drawViewerFrame';
import { softenScene } from './viewerDofBake';
import { viewerDofRadius, viewerDofStart } from '../../../utils/viewerDof';
import { attachViewerGestures, type ViewerFraming } from './viewerGestures';
import { VIEWER_PARALLAX } from '../../../constants/viewerParallax';
import { stateOf } from '../canvas/diorRender';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { initialState } from '../../../constants/initialState';
import type { AppState } from '../../../types/strataTypes';
import { NO_VIEWER_FX, viewerFxPickOf, viewerFxWith, type ViewerFx, type ViewerFxPick } from '../../../utils/viewerFx';
import { createViewerFxRuntime } from './viewerFxDraw';

export type ViewerSettings = {
	amplitude: number; convergence: number;
	reach: number;                   // the eye's furthest position, in units of the amplitude
	cover: boolean; zoom: number;
	shadow: boolean; fog: number;
	maxDpr: number; maxZoom: number;
};
// Chosen by Moisés on a Pixel 8a and an iPad (v3.31.8–3.31.14): the front nearly still, the back moves; no haze, no shadows.
export const VIEWER_DEFAULTS: Readonly<ViewerSettings> = {
	...VIEWER_PARALLAX, cover: true, zoom: 1, shadow: false, fog: 0, maxDpr: 2, maxZoom: 4,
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

/** How a scene opens: a zoom, and the point of its ink (0–1 across its box) in the middle of the screen. */
export type ViewerOpening = { zoom: number; x: number; y: number };
const WHOLE_SCENE: ViewerOpening = { zoom: 1, x: 0.5, y: 0.5 };

const SHARP_BUDGET = 160 * 1048576, WHOLE_BUDGET = 64 * 1048576;
/** Zoomed all the way out, the whole scene takes this share of the screen's tight side. */
const ZOOM_OUT_AIR = 0.8;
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
	// The drawing's own FX that the viewer can play (utils/viewerFx.ts), and whether the person wants them.
	let fxSource: Parameters<typeof viewerFxWith>[0] | null = null, fxPick: ViewerFxPick | null = null, playing: ViewerFx = NO_VIEWER_FX, loadCount = 0;
	let dofChosen: number | null = null, dofPoi: number | null = null;
	const layersOf = (s: BakedScene | null) => s ? s.layers.map(b => b.layer.index) : [];
	const focusOf = (s: BakedScene | null) => dofChosen ?? viewerDofStart(layersOf(s), dofPoi);
	const fxRuntime = createViewerFxRuntime(() => { dirty = true; });
	let view: ViewerFraming = REST, bakedView: ViewerFraming = REST;
	let opening = WHOLE_SCENE, opened = false;
	let bakeId = 0, raf = 0, disposed = false, timer = 0, dirty = true, lastX = 9, lastY = 9, seenAngle = -1;
	let frames = 0, fpsSince = performance.now(), lastFrame = performance.now();
	const drag = { x: 0, y: 0 };
	const stats = { fps: 0, worstGap: 0, drawMs: 0, drawMsMax: 0, draws: 0, bakes: 0, turns: 0, eyeX: 0, eyeY: 0 };

	// The opening framing in this canvas's pixels.
	const home = (s: BakedScene): ViewerFraming => {
		const f = s.coverFit * settings.zoom * opening.zoom;
		return { zoom: opening.zoom, x: (0.5 - opening.x) * s.inkW * f, y: (0.5 - opening.y) * s.inkH * f };
	};
	const atHome = () => !scene || (h => Math.abs(view.zoom - h.zoom) < 1e-3 && Math.abs(view.x - h.x) < 1 && Math.abs(view.y - h.y) < 1)(home(scene));

	// The soft copies of the layers, made only while the depth of field is on: each layer's own blur for the layer in
	// focus (utils/viewerDof.ts). A new bake gets them before it goes on screen (no sharp flash); turning the FX on or
	// moving the focus makes them for the scenes there are, layer by layer.
	const blurOf = (s: BakedScene, w: number, h: number) => {
		const focus = focusOf(whole ?? s), inFocus = s.layers.find(b => b.layer.index === focus) ?? s.layers[0];
		// The blur belongs to the scene, like the parallax: zooming in magnifies it with everything else.
		const side = Math.min(w, h) * s.fit / (s.coverFit * settings.zoom);
		return (b: BakedScene['layers'][number]) => inFocus ? viewerDofRadius(b.layer.scale, inFocus.layer.scale, side) : 0;
	};
	const soften = () => {
		if (playing.dof === null) return;
		for (const s of [scene, whole]) if (s) void softenScene(s, blurOf(s, canvas.width, canvas.height)).then(() => { dirty = true; });
	};

	const bake = async () => {
		const id = ++bakeId;
		const p = project, first = !opened, v = first ? { ...REST, zoom: opening.zoom } : view;
		if (!p) return;
		const dpr = Math.min(window.devicePixelRatio || 1, settings.maxDpr);
		const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
		try {
			const common = {
				width: w, height: h, amplitude: settings.amplitude, convergence: settings.convergence, reach: settings.reach,
				cover: settings.cover, shadow: settings.shadow, fog: settings.fog, dark, focalLength: focal,
				isCurrent: () => !disposed && id === bakeId,
			};
			const next = await bakeScene(p, { ...common, zoom: settings.zoom * v.zoom, panX: v.x, panY: v.y, centre: first ? opening : null, whole: false, budget: SHARP_BUDGET });
			if (playing.dof !== null) await softenScene(next, blurOf(next, w, h));
			if (disposed || id !== bakeId) { releaseScene(next); return; }
			releaseScene(scene);
			scene = next;
			if (first) { opened = true; view = bakedView = home(next); } else bakedView = v;
			stats.bakes++;
			canvas.width = w; canvas.height = h;
			dirty = true;
			events.onBaked?.(next);
			const key = `${w}x${h}|${dark}`;
			if (wholeKey !== key) {
				const all = await bakeScene(p, { ...common, zoom: settings.zoom, panX: 0, panY: 0, whole: true, budget: WHOLE_BUDGET });
				if (playing.dof !== null) await softenScene(all, blurOf(all, w, h));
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
		const fxDue = fxRuntime.due(playing, now);
		if (!scene || !(dirty || eyeMoved || fxDue)) return;
		const t0 = performance.now();
		const live = view.zoom / bakedView.zoom, shadowReach = Math.min(canvas.width, canvas.height) * 0.012;
		const moved = view.zoom !== bakedView.zoom || view.x !== bakedView.x || view.y !== bakedView.y;
		const frameFx = fxRuntime.frame(playing, now, (moved && whole ? whole : scene).layers.length, (whole ?? scene).layers.length);
		if (moved && whole) drawViewerFrame(ctx, buffer, whole, { x: ex, y: ey }, shadowReach, view, frameFx);
		else drawViewerFrame(ctx, buffer, scene, { x: ex, y: ey }, shadowReach, { zoom: live, x: view.x - bakedView.x * live, y: view.y - bakedView.y * live }, frameFx);
		fxRuntime.grunge(ctx, playing, now);
		stats.drawMs = performance.now() - t0;
		stats.drawMsMax = Math.max(stats.drawMsMax, stats.drawMs);
		stats.draws++;
		if (eyeMoved) events.onMove?.();
		lastX = ex; lastY = ey; dirty = false;
	};

	// Zooming out (v3.31.20): past the scene that fills the screen, down to the whole scene with air around it.
	const minZoom = () => {
		if (!scene) return 1;
		const contain = Math.min(canvas.width / scene.inkW, canvas.height / scene.inkH);
		return Math.min(1, contain * ZOOM_OUT_AIR / scene.coverFit);
	};
	// The picture may leave the screen by what it has beyond it, plus a little: enough to nudge, never to lose it.
	const setView = (zoom: number, x: number, y: number) => {
		const z = Math.max(minZoom(), Math.min(settings.maxZoom, zoom));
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
		events.onFramed?.(!atHome());
		bakeSoon(350);
	};
	const recalibrate = () => { drag.x = drag.y = 0; tilt.recentre(); };
	const resetFraming = () => { if (scene) { const h = home(scene); setView(h.zoom, h.x, h.y); } settle(); };

	const detach = attachViewerGestures(canvas, {
		view: () => view, setView, settle, drag, reach: settings.reach, maxZoom: settings.maxZoom, minZoom,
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
		/** The framing as an opening: what to write down to make a scene open like this. */
		get framing(): ViewerOpening {
			if (!scene) return opening;
			const f = scene.coverFit * settings.zoom * view.zoom;
			return { zoom: view.zoom, x: 0.5 - view.x / (scene.inkW * f), y: 0.5 - view.y / (scene.inkH * f) };
		},
		/** A project to look at. `focalLength`: null = its own lens; `theme`: null = its own; `opens`: null = the whole scene. */
		load(next: DiorProject, focalLength: number | null = null, theme: boolean | null = dark, opens: ViewerOpening | null = null) {
			project = next;
			// stateOf() switches every FX off (it draws as DRAW does): the switches come from the file, the values from the loaded state.
			const saved = next.postProcessingEnabled && typeof next.postProcessingEnabled === 'object' ? next.postProcessingEnabled as Partial<AppState['postProcessingEnabled']> & { grungeOverlay?: boolean } : {};
			// `grungeOverlay`: the switch's name in old files (LOAD_PROJECT migrates it the same way).
			fxSource = { ...stateOf(next), postProcessingEnabled: { ...initialState.postProcessingEnabled, ...saved, grunge: saved.grunge ?? saved.grungeOverlay ?? false } };
			playing = fxPick ? viewerFxWith(fxSource, fxPick) : NO_VIEWER_FX;
			loadCount++;
			// The focus starts where the drawing looks: the layer of its point of interest, else the middle one.
			const poi = stateOf(next).pointOfInterest;
			dofChosen = null; dofPoi = poi ? Math.round(poi.z / -BASE_DEPTH_STEP) : null;
			focal = focalLength;
			dark = theme;
			opening = opens ?? WHOLE_SCENE;
			opened = false;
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
		/** What the project on screen has on in its own FX panel, of the FX the viewer plays (null: no project yet). */
		get fxPick(): ViewerFxPick | null { return fxSource && viewerFxPickOf(fxSource); },
		/** The depth of field's focus: the layers it can rest on (their indices, back to front) and the one it is on. */
		get dofLayers(): readonly number[] { return layersOf(whole ?? scene); },
		get dofFocus() { return focusOf(whole ?? scene); },
		setDofFocus(layerIndex: number) { if (layerIndex === focusOf(whole ?? scene)) return; dofChosen = layerIndex; soften(); },
		/** Goes up with every load(): tells a first bake of a project from a bake at a new framing. */
		get loadCount() { return loadCount; },
		/** Which FX play (utils/viewerFx.ts). None until asked: the measuring page (?tilt=1) keeps its baseline. */
		setFxPick(pick: ViewerFxPick | null) { fxPick = pick; playing = pick && fxSource ? viewerFxWith(fxSource, pick) : NO_VIEWER_FX; dirty = true; soften(); },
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
			fxRuntime.dispose();
		},
	};
}
