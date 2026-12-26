// The diorama viewer's engine, shared by the product screen (DioramaViewer) and the measuring page
// (TiltSpike): bakes a project's layers, draws them moved by the eye — the motion sensor plus a drag — and keeps the
// framing (zoom, pan, lens). No React, and it dispatches nothing: a canvas, a frame loop that draws only on change.
import type { DiorProject } from '../canvas/diorRender';
import type { createTiltInput } from '../../../utils/tiltInput';
import { bakeScene, refocus, releaseScene, type BakedScene } from './bakeLayers';
import { drawViewerFrame } from './drawViewerFrame';
import { attachViewerGestures, type ViewerFraming } from './viewerGestures';
import { VIEWER_PARALLAX } from '../../../constants/viewerParallax';
import { stateOf } from '../canvas/diorRender';
import { initialState } from '../../../constants/initialState';
import type { AppState } from '../../../types/strataTypes';
import { NO_VIEWER_FX, viewerFxPickOf, viewerFxWith, type ViewerFx, type ViewerFxPick } from '../../../utils/viewerFx';
import { createViewerFxRuntime } from './viewerFxDraw';
import { bakeInkPoses, dropPoses, type InkPoses } from './viewerInk';
import { framingOn, panReach, VIEWER_MAX_ZOOM, ZOOM_OUT_AIR, type SentFraming, type ViewerOpening } from '../../../utils/viewerFraming';

export type ViewerSettings = {
	amplitude: number; convergence: number;
	reach: number;                   // the eye's furthest position, in units of the amplitude
	cover: boolean; zoom: number;
	shadow: boolean; fog: number;
	maxDpr: number; maxZoom: number;
	/** A computer without a touch screen: the mouse looks by moving and frames by dragging (`viewerGestures.ts`). */
	mouseLooks?: boolean;
};
// Chosen by Moisés on a Pixel 8a and an iPad: the front nearly still, the back moves; no haze, no shadows.
export const VIEWER_DEFAULTS: Readonly<ViewerSettings> = {
	...VIEWER_PARALLAX, cover: true, zoom: 1, shadow: false, fog: 0, maxDpr: 2, maxZoom: VIEWER_MAX_ZOOM,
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

const WHOLE_SCENE: ViewerOpening = { zoom: 1, x: 0.5, y: 0.5 };

const SHARP_BUDGET = 160 * 1048576, WHOLE_BUDGET = 64 * 1048576;
/** For the poses of the ink that walks: five pictures of each layer that has some. */
const INK_BUDGET = { touch: 192 * 1048576, computer: 512 * 1048576 };
/** A bake that fails (a device out of canvas memory) is tried again at half the bytes, down to this. */
const LEAST_BUDGET = SHARP_BUDGET / 4;
const REST: ViewerFraming = { zoom: 1, x: 0, y: 0 };

export type ViewerEngine = ReturnType<typeof createViewerEngine>;

export function createViewerEngine(canvas: HTMLCanvasElement, tilt: ReturnType<typeof createTiltInput>, settings: ViewerSettings, events: ViewerEvents) {
	const ctx = canvas.getContext('2d', { alpha: false })!;
	const buffer = document.createElement('canvas');
	let project: DiorProject | null = null;
	let scene: BakedScene | null = null;
	// Every layer entire, smaller: what is drawn while the framing moves, before the bake at the new framing lands.
	let whole: BakedScene | null = null, wholeKey = '';
	// The ink that walks, painted for `scene` once it is on screen, and the bake it was painted for.
	let poses: InkPoses | null = null, walkingFor: BakedScene['source'] | null = null, walkId = 0;
	let dark: boolean | null = null, focal: number | null = null;
	// The drawing's own FX that the viewer can play (utils/viewerFx.ts), and whether the person wants them.
	let fxSource: Parameters<typeof viewerFxWith>[0] | null = null, fxPick: ViewerFxPick | null = null, playing: ViewerFx = NO_VIEWER_FX, loadCount = 0;
	const fxRuntime = createViewerFxRuntime(() => { dirty = true; });
	let view: ViewerFraming = REST, bakedView: ViewerFraming = REST;
	let opening = WHOLE_SCENE, opensOn: (screen: number) => ViewerOpening = () => WHOLE_SCENE, opened = false;
	// What the person framed, with the screen it was framed on: a screen that turns and turns back finds it as it was.
	let chosen: SentFraming | null = null;
	let bakeId = 0, raf = 0, disposed = false, timer = 0, dirty = true, lastX = 9, lastY = 9, seenAngle = -1;
	let frames = 0, fpsSince = performance.now(), lastFrame = performance.now();
	let resting = false, blank = true;   // blank: a new size emptied the canvas, and it is painted even at rest
	const drag = { x: 0, y: 0 };
	const stats = { fps: 0, worstGap: 0, drawMs: 0, drawMsMax: 0, draws: 0, bakes: 0, turns: 0, eyeX: 0, eyeY: 0 };

	// A framing in this canvas's pixels, and the one the project opens with.
	const inPixels = (s: BakedScene, o: ViewerOpening): ViewerFraming => {
		const f = s.coverFit * settings.zoom * o.zoom;
		return { zoom: o.zoom, x: (0.5 - o.x) * s.inkW * f, y: (0.5 - o.y) * s.inkH * f };
	};
	const home = (s: BakedScene) => inPixels(s, opening);
	const atHome = () => !scene || (h => Math.abs(view.zoom - h.zoom) < 1e-3 && Math.abs(view.x - h.x) < 1 && Math.abs(view.y - h.y) < 1)(home(scene));

	/** The framing as an opening: what to write down to make a scene open like this. */
	const framingNow = (): ViewerOpening => {
		if (!scene) return opening;
		const f = scene.coverFit * settings.zoom * view.zoom;
		return { zoom: view.zoom, x: 0.5 - view.x / (scene.inkW * f), y: 0.5 - view.y / (scene.inkH * f) };
	};
	const framingHere = (s: BakedScene): SentFraming => ({ ...framingNow(), screen: canvas.width / canvas.height, ink: s.inkW / s.inkH });

	const stopInk = () => { walkId++; dropPoses(poses); poses = walkingFor = null; };
	/** Once there is a picture on screen: until it is ready the ink is seen as it was drawn. */
	const walkInk = async () => {
		const source = scene?.source;
		if (!playing.ink || !project || !scene || !source || resting || walkingFor === source) return;
		const id = ++walkId;
		walkingFor = source;
		try {
			const made = await bakeInkPoses(project, scene, settings.mouseLooks ? INK_BUDGET.computer : INK_BUDGET.touch, () => id === walkId);
			if (made) { poses = made; dirty = true; }
		} catch (e) { console.warn('[viewer] ink', e); }
	};

	const bake = async () => {
		const id = ++bakeId;
		const p = project, first = !opened;
		if (!p) return;
		const dpr = Math.min(window.devicePixelRatio || 1, settings.maxDpr);
		const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
		if (first) opening = opensOn(w / h);
		// The device turned, or the window changed: as the drawing opens on the new shape, or, framed by hand, the
		// same point in the middle and as much of the drawing in sight (utils/viewerFraming.ts).
		const turned = !first && scene !== null && (w !== canvas.width || h !== canvas.height);
		const reopens = turned ? opensOn(w / h) : opening;
		if (turned && !atHome()) chosen ??= framingHere(scene!);
		const place = first ? opening : !turned ? null : chosen ? framingOn(chosen, w / h) : reopens;
		const v = place ? { ...REST, zoom: place.zoom } : view, from = view;
		let landed = false;
		try {
			const common = {
				width: w, height: h, amplitude: settings.amplitude, convergence: settings.convergence, reach: settings.reach,
				cover: settings.cover, shadow: settings.shadow, fog: settings.fog, dark, focalLength: focal,
				isCurrent: () => !disposed && id === bakeId,
			};
			const sharp = async (budget: number): Promise<BakedScene> => {
				try { return await bakeScene(p, { ...common, zoom: settings.zoom * v.zoom, panX: v.x, panY: v.y, centre: place, whole: false, budget }); }
				catch (e) { if (budget <= LEAST_BUDGET || !common.isCurrent()) throw e; return sharp(budget / 2); }
			};
			const next = await sharp(SHARP_BUDGET);
			if (disposed || id !== bakeId) { releaseScene(next); return; }
			// Framed again while this was baking: that wins, and the bake it asks for starts from it (settle).
			if (turned && view !== from) { releaseScene(next); return; }
			releaseScene(scene); stopInk();
			scene = next;
			opening = reopens;
			if (place) { opened = true; view = bakedView = inPixels(next, place); } else bakedView = v;
			stats.bakes++; landed = true;
			canvas.width = w; canvas.height = h; blank = true;
			dirty = true;
			if (turned) { detach.rebase(); events.onFramed?.(!atHome()); }
			events.onBaked?.(next);
			void walkInk();
			const key = `${w}x${h}|${dark}`;
			if (wholeKey !== key) {
				const all = await bakeScene(p, { ...common, zoom: settings.zoom, panX: 0, panY: 0, whole: true, budget: WHOLE_BUDGET });
				if (disposed || id !== bakeId) { releaseScene(all); return; }
				releaseScene(whole);
				whole = all; wholeKey = key;
			}
		} catch (e) {
			// Only a drawing that never got on screen «could not be opened»: a later bake that fails (the device turned, a zoom
			// settled) leaves the picture there is, and the next one tries again.
			if (!disposed && id === bakeId && first && !landed) events.onError?.(e instanceof Error ? e.message : String(e));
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
		const fxDue = fxRuntime.due(playing, now, poses);
		if ((resting && !blank) || !scene || !(dirty || eyeMoved || fxDue)) return;
		const t0 = performance.now();
		const live = view.zoom / bakedView.zoom, shadowReach = Math.min(canvas.width, canvas.height) * 0.012;
		const moved = view.zoom !== bakedView.zoom || view.x !== bakedView.x || view.y !== bakedView.y;
		const frameFx = fxRuntime.frame(playing, now, (moved && whole ? whole : scene).layers.length, (whole ?? scene).layers.length, poses);
		if (moved && whole) drawViewerFrame(ctx, buffer, whole, { x: ex, y: ey }, shadowReach, view, frameFx);
		else drawViewerFrame(ctx, buffer, scene, { x: ex, y: ey }, shadowReach, { zoom: live, x: view.x - bakedView.x * live, y: view.y - bakedView.y * live }, frameFx);
		fxRuntime.grunge(ctx, playing, now);
		stats.drawMs = performance.now() - t0;
		stats.drawMsMax = Math.max(stats.drawMsMax, stats.drawMs);
		stats.draws++;
		if (eyeMoved) events.onMove?.();
		lastX = ex; lastY = ey; dirty = blank = false;
	};

	// Zooming out: past the scene that fills the screen, down to the whole scene with air around it.
	const minZoom = () => {
		if (!scene) return 1;
		const contain = Math.min(canvas.width / scene.inkW, canvas.height / scene.inkH);
		return Math.min(1, contain * ZOOM_OUT_AIR / scene.coverFit);
	};
	// The picture may leave the screen by what it has beyond it, plus a little; zoomed out, it goes anywhere on the screen (utils/viewerFraming.ts panReach).
	const setView = (zoom: number, x: number, y: number) => {
		const z = Math.max(minZoom(), Math.min(settings.maxZoom, zoom));
		if (scene) {
			const f = scene.coverFit * settings.zoom * z, short = Math.min(canvas.width, canvas.height);
			const lx = panReach(scene.inkW * f, canvas.width, short, z), ly = panReach(scene.inkH * f, canvas.height, short, z);
			x = Math.max(-lx, Math.min(lx, x)); y = Math.max(-ly, Math.min(ly, y));
		}
		view = { zoom: z, x, y };
		chosen = null;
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
		view: () => view, setView, settle, drag, reach: settings.reach, mouseLooks: settings.mouseLooks, maxZoom: settings.maxZoom, minZoom,
		onTap: () => events.onTap?.(), onDoubleTap: () => events.onDoubleTap?.(),
	});
	const onResize = () => bakeSoon(250);
	window.addEventListener('resize', onResize);
	raf = requestAnimationFrame(tick);

	return {
		stats,
		drag,
		get project() { return project; },
		get scene() { return scene; },
		get whole() { return whole; },
		get view() { return view; },
		get framing(): ViewerOpening { return framingNow(); },
		/** The framing to send to another screen (utils/viewerFraming.ts); null while it is the one the drawing opens with. */
		get sentFraming(): SentFraming | null {
			return !scene || atHome() ? null : framingHere(scene);
		},
		/** A project to look at. `focalLength`: null = its own lens; `theme`: null = its own; `opens`: null = the whole scene, or the opening for a screen's shape (width ÷ height). */
		load(next: DiorProject, focalLength: number | null = null, theme: boolean | null = dark, opens: ViewerOpening | ((screen: number) => ViewerOpening) | null = null) {
			project = next;
			// stateOf() switches every FX off (it draws as DRAW does): the switches come from the file, the values from the loaded state.
			const saved = next.postProcessingEnabled && typeof next.postProcessingEnabled === 'object' ? next.postProcessingEnabled as Partial<AppState['postProcessingEnabled']> & { grungeOverlay?: boolean } : {};
			// `grungeOverlay`: the switch's name in old files (LOAD_PROJECT migrates it the same way).
			fxSource = { ...stateOf(next), postProcessingEnabled: { ...initialState.postProcessingEnabled, ...saved, grunge: saved.grunge ?? saved.grungeOverlay ?? false } };
			playing = fxPick ? viewerFxWith(fxSource, fxPick) : NO_VIEWER_FX;
			loadCount++;
			focal = focalLength;
			dark = theme;
			opensOn = typeof opens === 'function' ? opens : () => opens ?? WHOLE_SCENE;
			opened = false;
			releaseScene(scene); releaseScene(whole); stopInk();
			scene = whole = null; wholeKey = ''; chosen = null;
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
		/** How strong the vignette plays, 0–1 (null: off). The screen paints it: it is not part of the frame. */
		get vignette(): number | null { return playing.vignette; },
		/** Goes up with every load(): tells a first bake of a project from a bake at a new framing. */
		get loadCount() { return loadCount; },
		/** Which FX play (utils/viewerFx.ts). None until asked: the measuring page (?tilt=1) keeps its baseline. */
		setFxPick(pick: ViewerFxPick | null) { fxPick = pick; playing = pick && fxSource ? viewerFxWith(fxSource, pick) : NO_VIEWER_FX; dirty = true; void walkInk(); },
		/** Draws nothing while the table is up: Chrome encodes a canvas (toBlob) in the page's free time, and with the
		 *  effects repainting it waited over a second for each of the table's pictures. The ink gives its memory back for them. */
		rest(on: boolean) { resting = on; dirty = true; if (on) stopInk(); else void walkInk(); },
		/** null = the project's own theme. */
		setDark(next: boolean | null) { dark = next; void bake(); },
		/**
		 * The canvas took another shape (the viewer's device window): the drawing opens again as it opens there,
		 * with the lens, the theme and the FX there were. The old shape is not left stretched on screen meanwhile.
		 */
		reframe() {
			if (!project) return;
			const paper = scene?.background;
			window.clearTimeout(timer);
			opened = false;
			releaseScene(scene); releaseScene(whole); stopInk();
			scene = whole = null; wholeKey = ''; chosen = null;
			view = bakedView = REST;
			if (paper) {
				ctx.setTransform(1, 0, 0, 1, 0, 0);
				ctx.globalCompositeOperation = 'source-over';
				ctx.globalAlpha = 1;
				ctx.fillStyle = paper;
				ctx.fillRect(0, 0, canvas.width, canvas.height);
			}
			events.onFramed?.(false);
			void bake();
		},
		recalibrate,
		resetFraming,
		dispose() {
			disposed = true;
			cancelAnimationFrame(raf);
			window.clearTimeout(timer);
			window.removeEventListener('resize', onResize);
			detach();
			releaseScene(scene); releaseScene(whole); stopInk();
			scene = whole = null;
			buffer.width = buffer.height = 0;
			fxRuntime.dispose();
		},
	};
}
