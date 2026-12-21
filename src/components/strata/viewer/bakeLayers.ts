// Phone viewer spike (v3.31.6, ?tilt=1): each visible layer painted ONCE by the app's renderer into its own bitmap, so
// a frame of the viewer is only a handful of drawImage calls. The render is the DRAW PNG's (drawSnapshot.ts, transparent
// background) with every other layer hidden — «Capas (ZIP)»'s route — at the size the layer has on the phone's screen.
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { DRAW_FOCAL_LENGTH } from '../../../constants/renderConstants';
import { decodeImages } from '../../../utils/imageAssets';
import { byZ, stateOf, type DiorProject } from '../canvas/diorRender';
import { createDrawSnapshotSession } from '../canvas/drawSnapshot';
import { backgroundBaseColor } from '../canvas/drawBackground';
import { getLayerBoundingBox } from '../canvas/transformUtils';
import { buildParallax, frameOnProjection, layerCentreOf, restCameraZ, type Parallax, type ParallaxBox, type ParallaxLayer, type ParallaxLayerIn, type ParallaxOptics } from '../../../utils/parallaxFrame';
import { ORBIT_DISTANCE, headOnFraming, orbitFraming, sanitizeCinemaStage } from '../../../utils/orbitView';
import type { AppState, Shape } from '../../../types/strataTypes';

export type BakedLayer = {
	layer: ParallaxLayer;
	canvas: HTMLCanvasElement;
	/** The layer's outline, small and soft: its shadow on what lies behind. null when shadows are off. */
	shadow: HTMLCanvasElement | null;
	/** Drawing coordinates of the bitmap's top-left corner, and bitmap pixels per drawing unit. */
	x: number; y: number; ppu: number;
};

export type BakedScene = {
	layers: BakedLayer[];            // back to front
	parallax: Parallax;
	/** Where CINEMA's camera looks (the point of interest, or the origin). */
	cx: number; cy: number;
	/** What puts a layer fixed in 3D back in a drawing opened on Órbita's window (parallaxFrame.ts: layerCentreOf). */
	pin: { x: number; y: number };
	/** How much a layer fixed in 3D is drawn larger, about the middle of the window, so its edge stays out while it moves. */
	grow: ReadonlyMap<number, number>;
	/** The point of the projection plane shown in the middle of the screen. */
	viewX: number; viewY: number;
	/** Screen pixels per projection unit. */
	fit: number;
	/** The ink at rest (projection units, project's lens) and the fit that fills the screen with it at zoom 1. */
	inkW: number; inkH: number; coverFit: number;
	/** The lens this layout is for, and what `refocus` needs to lay the same bitmaps out for another. */
	focalLength: number;
	frame: Frame;
	dark: boolean;
	background: string;
	bytes: number;
	seconds: number;
};

export type BakeOptions = {
	width: number; height: number;   // the canvas, in device pixels
	amplitude: number; convergence: number;
	reach: number;                   // the eye's furthest position, in units of the amplitude
	cover: boolean; zoom: number;
	panX: number; panY: number;      // the framing's shift on screen, device pixels at this zoom
	/** Instead of the shift: the point of the ink at rest (0–1 across its box) that goes in the middle of the screen. */
	centre?: { x: number; y: number } | null;
	shadow: boolean; fog: number;
	dark: boolean | null;            // null = the project's own theme
	focalLength: number | null;      // null = the project's own lens
	whole: boolean;                  // every layer entire, not just what this framing shows: what is drawn while the framing moves
	/** Asked between layers: false = a newer bake replaced this one, so it stops and frees what it made (v3.31.28). */
	isCurrent?: () => boolean;
	budget: number;                  // bytes for all the bitmaps; past it they are baked smaller and drawn scaled
};

type Box = { minX: number; minY: number; maxX: number; maxY: number };
type Frame = { inputs: ParallaxLayerIn[]; boxes: Map<number, Box>; optics: ParallaxOptics; cx: number; cy: number; o: BakeOptions; rest: ParallaxBox | null; window: ParallaxBox | null; pin: { x: number; y: number } };

const INK_PAD = 48;                  // drawing units around a layer's box: stroke width and ink texture
/** Device px baked beyond the window on every side: the most the stop-motion wiggle moves a layer (viewerFxDraw.ts). */
const WIGGLE_PAD = 5;
const MAX_SIDE = 4096;
const MAX_GROW = 1.15;

const layerIndexOf = (z: number) => Math.round(Math.abs(z / BASE_DEPTH_STEP));

function softShadow(src: HTMLCanvasElement): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = Math.max(1, Math.round(src.width / 8)); c.height = Math.max(1, Math.round(src.height / 8));
	const x = c.getContext('2d')!;
	x.imageSmoothingQuality = 'high';
	x.drawImage(src, 0, 0, c.width, c.height);
	x.globalCompositeOperation = 'source-in';
	x.fillStyle = '#000000';
	x.fillRect(0, 0, c.width, c.height);
	return c;
}

/**
 * Where everything goes for a lens. With the project's own lens: the ink at rest fills the screen. With another, a
 * dolly zoom from there: the convergence plane keeps its size and place on screen and the eye keeps its travel, so a
 * long lens brings the layers together (and their parallax with them) and a short one pulls them apart.
 */
type Layout = { parallax: Parallax; fit: number; viewX: number; viewY: number; inkW: number; inkH: number; coverFit: number; pin: { x: number; y: number }; grow: ReadonlyMap<number, number> };

/**
 * A layer fixed in 3D that covers the window at rest (a solid background, a frame in front) would show its edge as it
 * moves (v3.31.66): it is drawn larger, about the middle of the window, just enough to keep that edge out at the eye's
 * furthest. A layer whose edge already shows at rest keeps its size.
 */
export function growPinned(l: Omit<Layout, 'grow'>, f: Frame): ReadonlyMap<number, number> {
	const grow = new Map<number, number>();
	const hx = f.o.width / 2 / l.fit, hy = f.o.height / 2 / l.fit, tol = 1 / l.fit;
	const need = (lo: number, hi: number, c: number, h: number, shift: number) => {
		let k = 1;
		if (lo <= c - h + tol && lo > c - h - shift && c - lo > 0) k = Math.max(k, (h + shift) / (c - lo));
		if (hi >= c + h - tol && hi < c + h + shift && hi - c > 0) k = Math.max(k, (h + shift) / (hi - c));
		return k;
	};
	for (const p of l.parallax.layers) {
		if (!p.locked) continue;
		const bb = f.boxes.get(p.index * -BASE_DEPTH_STEP)!;
		const shift = l.parallax.margin(p) * p.scale * f.o.reach;
		const k = Math.max(need(bb.minX * p.scale - l.pin.x, bb.maxX * p.scale - l.pin.x, l.viewX, hx, shift), need(bb.minY * p.scale - l.pin.y, bb.maxY * p.scale - l.pin.y, l.viewY, hy, shift));
		if (k > 1) grow.set(p.index, Math.min(k, MAX_GROW));
	}
	return grow;
}

function layoutFor(f: Frame, focalLength: number): Layout {
	const l = layoutAt(f, focalLength);
	return { ...l, grow: growPinned(l, f) };
}

function layoutAt(f: Frame, focalLength: number): Omit<Layout, 'grow'> {
	const { inputs, boxes, optics, cx, cy, o, rest: framed } = f;
	const rest = buildParallax(inputs, optics, 1, 0, 0);
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
	for (const l of rest.layers) {
		const bb = boxes.get(l.index * -BASE_DEPTH_STEP)!, ax = l.locked ? 0 : cx, ay = l.locked ? 0 : cy;
		minX = Math.min(minX, (bb.minX - ax) * l.scale); maxX = Math.max(maxX, (bb.maxX - ax) * l.scale);
		minY = Math.min(minY, (bb.minY - ay) * l.scale); maxY = Math.max(maxY, (bb.maxY - ay) * l.scale);
	}
	if (minX === Infinity) throw new Error('empty scene');
	// A drawing with a Formato frame opens on it (v3.31.21): the frame, on the plane that stays still, takes the place of
	// the ink's box in all that follows.
	// Without one, the middle of the screen is the middle of the ink at rest.
	// A drawing left in Órbita opens on what CINEMA showed (v3.31.36), whatever DRAW's frame.
	if (f.window) {
		minX = f.window.x; minY = f.window.y; maxX = f.window.x + f.window.w; maxY = f.window.y + f.window.h;
	} else if (framed) {
		const b = frameOnProjection(framed, { x: cx, y: cy }, buildParallax(inputs, optics, 1, 0, o.convergence).s0);
		minX = b.x; minY = b.y; maxX = b.x + b.w; maxY = b.y + b.h;
	}
	const inkW = maxX - minX, inkH = maxY - minY;
	const coverFit = o.cover ? Math.max(o.width / inkW, o.height / inkH) : Math.min(o.width / inkW, o.height / inkH);
	const fit = coverFit * o.zoom;
	const viewX = o.centre ? minX + inkW * o.centre.x : (minX + maxX) / 2 - o.panX / fit, viewY = o.centre ? minY + inkH * o.centre.y : (minY + maxY) / 2 - o.panY / fit;
	const short = Math.min(o.width, o.height);
	const ink = { inkW, inkH, coverFit };
	// The eye's travel belongs to the scene, not to the zoom: zooming in magnifies the parallax like everything else.
	const base = buildParallax(inputs, optics, short / coverFit, o.amplitude, o.convergence);
	if (focalLength === optics.focalLength) return { parallax: base, fit, viewX, viewY, ...ink, pin: f.pin };

	const lens = { ...optics, focalLength };
	const unit = buildParallax(inputs, lens, 1, 1, o.convergence);
	const k = base.s0 / unit.s0;
	const amplitude = unit.eMax > 0 ? base.eMax / (unit.eMax * short / (coverFit * k)) : 0;
	return { parallax: buildParallax(inputs, lens, short / (coverFit * k), amplitude, o.convergence), fit: fit * k, viewX: viewX / k, viewY: viewY / k, ...ink, pin: { x: f.pin.x / k, y: f.pin.y / k } };
}

/** The same bitmaps laid out for another lens, at once (they are drawn scaled until the next bake). */
export function refocus(scene: BakedScene, focalLength: number): BakedScene {
	const next = layoutFor(scene.frame, focalLength);
	const byIndex = new Map(next.parallax.layers.map(l => [l.index, l]));
	// A layer the new lens puts behind the near clip stays in the list (its bitmap is released with the scene), unseen.
	const layers = scene.layers.map(b => ({ ...b, layer: byIndex.get(b.layer.index) ?? { ...b.layer, opacity: 0 } }));
	return { ...scene, ...next, layers, focalLength };
}

export async function bakeScene(project: DiorProject, o: BakeOptions): Promise<BakedScene> {
	const t0 = performance.now();
	const loaded = stateOf(project);
	const dark = o.dark ?? loaded.isDarkMode;
	const state: AppState = { ...loaded, isDarkMode: dark, isOnionSkinEnabled: false, isAnimationMode: false };
	await decodeImages(state.images);

	const shapesByZ = byZ(state.shapes);
	const sortedZs = [...shapesByZ.keys()].sort((a, b) => b - a);
	const visible = sortedZs.filter(z => shapesByZ.get(z)!.length > 0 && !state.hiddenLayers.includes(layerIndexOf(z)));
	const boxes = new Map<number, { minX: number; minY: number; maxX: number; maxY: number }>();
	for (const z of visible) {
		const bb = getLayerBoundingBox(shapesByZ.get(z) as Shape[]);
		if (bb) boxes.set(z, bb);
	}

	const poi = state.pointOfInterest;
	// A file saved in Órbita since v3.31.36 says what CINEMA showed: where the camera was and the part of the scene on
	// screen (utils/orbitView.ts). The viewer opens there: CINEMA draws stage centre + (world − camera) × scale + the
	// pivot's shift, the projection used here but for that shift, which is the same for every layer — so it moves the
	// window, not the layers (orbitFraming; a layer fixed in 3D takes no shift in CINEMA: `pin` puts it back).
	// Any other file, as before: the camera at rest in front of the point of interest, all the ink in the window.
	// v3.31.41: saved with CINEMA on screen, every other 3D preset opens on CINEMA's window too, seen head-on
	// (headOnFraming), and «Plana» on what its own camera showed, as a frame of the drawing (`seen`).
	const shown = sanitizeCinemaStage(project.cinemaStage), flat = state.cinematicType === 'flat';
	const restZ = restCameraZ(state.totalLayers, poi ? poi.z : null);
	const inputs = [...boxes.keys()].map(z => ({ index: layerIndexOf(z), locked: state.locked3DLayers.includes(layerIndexOf(z)) }));
	const lens = { focalLength: state.focalLength, viewZoomOffset: state.viewZoomOffset, layerSpacingFactor: state.layerSpacingFactor };
	let orbit = !shown || flat ? null : state.cinematicType === 'orbit' ? orbitFraming({ view: state.orbitView, poi, centerZ: restZ - ORBIT_DISTANCE, ...lens }, shown)
		: shown.live ? headOnFraming({ x: poi ? poi.x : 0, y: poi ? poi.y : 0, z: restZ }, shown) : null;
	// A window that shows none of the ink (a file from elsewhere, a broken one) is not a framing: open as any other file.
	if (orbit) {
		const { cam, pin, window: w } = orbit;
		const seen = buildParallax(inputs, { ...lens, cameraZ: cam.z }, 1, 0, 0).layers.some(l => {
			const bb = boxes.get(l.index * -BASE_DEPTH_STEP)!, c = layerCentreOf(l, cam, pin);
			return (bb.maxX - c.x) * l.scale > w.x && (bb.minX - c.x) * l.scale < w.x + w.w && (bb.maxY - c.y) * l.scale > w.y && (bb.minY - c.y) * l.scale < w.y + w.h;
		});
		if (!seen) orbit = null;
	}
	const cam = orbit ? orbit.cam : { x: poi ? poi.x : 0, y: poi ? poi.y : 0, z: restZ };
	const optics = { ...lens, cameraZ: cam.z };
	const cx = cam.x, cy = cam.y;

	const frame: Frame = { inputs, boxes, optics, cx, cy, o, rest: flat && shown?.seen ? shown.seen : state.format ? state.format.rect : null, window: orbit ? orbit.window : null, pin: orbit ? orbit.pin : { x: 0, y: 0 } };
	const focalLength = o.focalLength ?? optics.focalLength;
	const { parallax, fit, viewX, viewY, inkW, inkH, coverFit, pin, grow } = layoutFor(frame, focalLength);
	const centreOf = (l: ParallaxLayer) => layerCentreOf(l, cam, pin);
	const scales = parallax.layers.filter(l => !l.locked).map(l => l.scale);
	const sMin = Math.min(...scales), sMax = Math.max(...scales);
	const background = backgroundBaseColor(dark, false);

	const plans: { l: ParallaxLayer; x0: number; y0: number; x1: number; y1: number; ppu: number }[] = [];
	let wanted = 0;
	for (const l of parallax.layers) {
		const bb = boxes.get(l.index * -BASE_DEPTH_STEP)!, c = centreOf(l);
		// What the screen can ever show of this layer, in its own units: the window at rest plus the eye's travel.
		// + WIGGLE_PAD: the viewer's wiggle shifts a layer a few px, and a layer that never moves has no margin of its own.
		const hw = o.whole ? Infinity : (o.width / 2 + WIGGLE_PAD) / (l.scale * fit) + parallax.margin(l) * o.reach, hh = o.whole ? Infinity : (o.height / 2 + WIGGLE_PAD) / (l.scale * fit) + parallax.margin(l) * o.reach;
		const mx = c.x + viewX / l.scale, my = c.y + viewY / l.scale;
		const x0 = Math.max(bb.minX - INK_PAD, mx - hw), x1 = Math.min(bb.maxX + INK_PAD, mx + hw);
		const y0 = Math.max(bb.minY - INK_PAD, my - hh), y1 = Math.min(bb.maxY + INK_PAD, my + hh);
		if (x1 - x0 < 1 || y1 - y0 < 1) continue;
		const ppu = Math.min(l.scale * fit, MAX_SIDE / (x1 - x0), MAX_SIDE / (y1 - y0));
		plans.push({ l, x0, y0, x1, y1, ppu });
		wanted += (x1 - x0) * ppu * (y1 - y0) * ppu * 4;
	}
	const shrink = wanted > o.budget ? Math.sqrt(o.budget / wanted) : 1;

	const baked: BakedLayer[] = [];
	let bytes = 0;
	try {
	for (const { l, x0, y0, x1, y1, ppu: full } of plans) {
		const z = l.index * -BASE_DEPTH_STEP;
		const ppu = full * shrink;
		const W = Math.max(1, Math.round((x1 - x0) * ppu)), H = Math.max(1, Math.round((y1 - y0) * ppu));

		// DRAW's projection with the camera at 0 shrinks this layer by k (transformPoint.ts): the region is given in those
		// coordinates, and renderScale S brings it to W pixels — the same arithmetic as renderDior.
		const k = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + z);
		const S = W / ((x1 - x0) * k);
		const w = (W + 0.5) / S, h = (H + 0.5) / S;
		const session = createDrawSnapshotSession({
			state: {
				...state,
				hiddenLayers: [...new Set([...state.hiddenLayers, ...visible.map(layerIndexOf).filter(i => i !== l.index)])],
				drawingPan: { x: -w / 2 - x0 * k, y: -h / 2 - y0 * k },
			},
			shapesByZ, sortedZs,
			camera: { x: 0, y: 0, z: 0, rotation: 0 },
			w, h,
			paperImg: null, risoGrain: null, grungeImg: null, particles: [], noiseCanvas: null, shapePattern: null,
			getActiveZ: (layerIndex: number) => layerIndex * -BASE_DEPTH_STEP,
		}, S, 'transparent');
		const canvas = document.createElement('canvas');
		canvas.width = W; canvas.height = H;
		const ctx = canvas.getContext('2d')!;
		ctx.drawImage(session.render(), 0, 0);
		session.release();

		// Spike's own haze, not CINEMA's fog: far layers lean towards the paper.
		if (o.fog > 0 && !l.locked && sMax > sMin) {
			ctx.globalCompositeOperation = 'source-atop';
			ctx.globalAlpha = Math.min(1, o.fog * (sMax - l.scale) / (sMax - sMin));
			ctx.fillStyle = background;
			ctx.fillRect(0, 0, W, H);
			ctx.globalAlpha = 1;
			ctx.globalCompositeOperation = 'source-over';
		}
		const shadow = o.shadow ? softShadow(canvas) : null;
		bytes += W * H * 4 + (shadow ? shadow.width * shadow.height * 4 : 0);
		baked.push({ layer: l, canvas, shadow, x: x0, y: y0, ppu });
		// Let the page breathe between layers: a long scene must not freeze the phone for seconds in one task.
		await new Promise<void>(r => setTimeout(r, 0));
		if (o.isCurrent && !o.isCurrent()) throw new Error('superseded');
	}
	} catch (e) {
		// A bake that stops half way (replaced by a newer one, or a layer that failed) keeps none of its bitmaps.
		for (const b of baked) { b.canvas.width = b.canvas.height = 0; if (b.shadow) b.shadow.width = b.shadow.height = 0; }
		throw e;
	}
	baked.sort((a, b) => a.layer.index - b.layer.index);
	return { layers: baked, parallax, cx, cy, pin, grow, viewX, viewY, fit, inkW, inkH, coverFit, focalLength, frame, dark, background, bytes, seconds: (performance.now() - t0) / 1000 };
}

export function releaseScene(scene: BakedScene | null): void {
	if (!scene) return;
	for (const l of scene.layers) {
		l.canvas.width = l.canvas.height = 0;
		if (l.shadow) l.shadow.width = l.shadow.height = 0;
	}
}
