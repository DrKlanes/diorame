import type { AppState, Shape } from '../../../types/strataTypes';
import { isAppleTouchWebKit } from '../../../utils/appleTouch';
import { IMAGE_DECODED_EVENT } from '../../../utils/imageAssets';
import { sameShapes } from './drawLayerCache';
import { createLayerProjector, type LayerProjector } from './layerProjector';
import { useNativeBlur } from './postProcessing';
import type { RenderContext } from './renderContext';
import { layerIndexOf } from '../../../utils/layerDepth';
import { layerLight } from './light';
import { renderImageShape } from './renderImageShape';
import { renderPathShape } from './renderPathShape';
import { paintShapeRun } from './renderShapeRun';
import { renderTextShape } from './renderTextShape';
import { pongBytes, releasePong, SoftLayer, softBytes, type LayerBlur } from './softLayer';
import { roughInkBounds } from './transformUtils';

/**
 * CINEMA's live view while its camera moves (GO Moisés, 25 Dec 2026; docs/cine-imagenes.md): each layer is a picture of its
 * strokes, painted once and moved whole. With the camera still, and in every export, the strokes themselves. Where the browser
 * cannot blur a canvas (Safari), the glow and the depth of field of a layer are kept with its picture too (softLayer.ts).
 *
 * Whatever goes wrong, the strokes are painted as always and nobody is told: a layer that does not fit in the memory set
 * aside goes on with its strokes; an error, or a canvas the browser refuses or takes back, turns the pictures off until the
 * app is opened again. ?pictures=0 turns them off for that visit.
 */

/** A picture is painted this much finer than the view needs, so that coming closer does not ask for another at once… */
const HEADROOM = 1.25;
/** …and painted again when the view needs it this much finer than it is, or this much coarser. */
const TOO_SOFT = 1.05, TOO_FINE = 2.6;
/** The largest picture, in canvases. */
const MAX_AREA = 3;
/** A layer that needs more is kept only around what is seen: the first of these that fits, how much finer and the margin on each side, in canvases. */
const AROUND = [[1.25, 0.3], [1.2, 0.2], [1.1, 0.1], [1.1, 0.05]] as const;
/** Beyond this side a browser may refuse the canvas. */
const MAX_SIDE = 8192;
/** All of them together, in bytes. A tablet runs out long before a computer. */
const MAX_BYTES = 384 * 1048576, MAX_BYTES_SMALL = 96 * 1048576;
/** Frames one waits, unused, before it goes (Animación paints another layer at each step). */
const MAX_UNUSED = 90;
/** Below this nobody sees the view move: Libre takes seconds to reach, decimal by decimal, where it was sent. */
const STILL = 0.004;
/** With blurs in the picture, a hand that stops for less than this, in ms and in frames, has not stopped: one frame at rest costs many of these. */
const SETTLE = 120, SETTLE_FRAMES = 2;
/** Seen only through a blur of this many px or more, a layer does with a picture this much coarser: when memory is short, that is how it is painted. */
const COARSE = [[12, 4], [6, 2]] as const;

type Box = { x0: number; y0: number; x1: number; y1: number };
type Picture = { canvas: HTMLCanvasElement | null; soft: SoftLayer | null; shapes: Shape[]; look: unknown[]; box: Box; res: number; coarse: boolean; ink: Box | null; inked: boolean; used: number };
/** What is asked of a picture, in px per world unit: at least `enough`, at most `most`, painted for `at`. `blurs`: what will be kept with it. `now`: this frame, whatever has been painted in it. */
type Ask = { enough: number; most: number; at: number; blurs: LayerBlur[]; now: boolean };

const isSmallDevice = (): boolean => isAppleTouchWebKit() || /Android/.test(navigator.userAgent)
	|| ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

const isIn = (a: Box, b: Box) => a.x0 >= b.x0 - 1e-6 && a.y0 >= b.y0 - 1e-6 && a.x1 <= b.x1 + 1e-6 && a.y1 <= b.y1 + 1e-6;
const meet = (a: Box, b: Box): Box => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
const bytesOf = (p: Picture | undefined): number => (p?.canvas ? p.canvas.width * p.canvas.height * 4 + (p.soft?.bytes() ?? 0) : 0);
const coarserFor = (radius: number): number => COARSE.find(([from]) => radius >= from)?.[1] ?? 1;
/** Whether this view has blurs that the browser cannot make by itself. */
const hasBlurs = ({ fxMasterEnabled, postProcessingEnabled: on }: AppState): boolean => fxMasterEnabled && (on.glow || on.dof) && !useNativeBlur();

/** The world box a canvas of w × h shows of a layer, grown by `margin` canvases on each side. Null: the projection cannot be undone. */
function seen(project: LayerProjector, w: number, h: number, margin: number): Box | null {
	const o = project.point(0, 0), x = project.point(1000, 0), y = project.point(0, 1000);
	const a = (x.x - o.x) / 1000, b = (x.y - o.y) / 1000, c = (y.x - o.x) / 1000, d = (y.y - o.y) / 1000, det = a * d - b * c;
	if (!(Math.abs(det) >= 1e-9)) return null;
	const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
	for (const sx of [-margin * w, (1 + margin) * w]) for (const sy of [-margin * h, (1 + margin) * h]) {
		const dx = sx - o.x, dy = sy - o.y, wx = (d * dx - c * dy) / det, wy = (a * dy - b * dx) / det;
		box.x0 = Math.min(box.x0, wx); box.x1 = Math.max(box.x1, wx);
		box.y0 = Math.min(box.y0, wy); box.y1 = Math.max(box.y1, wy);
	}
	return box;
}

/** Straight onto a picture: `res` px per world unit, from the corner of its box. */
const onPicture = ({ x0, y0 }: Box, res: number): LayerProjector => createLayerProjector(
	{ z: 0, isLocked3D: false, camX: x0, camY: y0, layerScale: res, layerOpacity: 1 },
	{
		isCinematic: true, camera: { x: 0, y: 0, z: 0 }, viewZoom: 1, viewPan: { x: 0, y: 0 }, centerXScreen: 0, centerYScreen: 0, distortCenterX: 1, distortCenterY: 1,
		camRot: 0, cosR: 1, sinR: 0, poiX: 0, poiY: 0, isArcOrOrbit: false, arcPivotScale: 0, distortionK: 0, cinematicType: 'yoyo', shake: { x: 0, y: 0 },
	},
);

/** The strokes of a layer that only moves with the camera, on a canvas of w × h; true if there was anything. */
function paintStrokes(ctx: CanvasRenderingContext2D, shapes: Shape[], project: LayerProjector, state: AppState, w: number, h: number): boolean {
	const { layerRenderModes, layerGradParams } = state, layer = layerIndexOf(shapes[0]?.zIndex ?? 0);
	const light = layerRenderModes?.[layer] === 'grad' ? layerLight(shapes, layerGradParams?.[layer], project) : null;
	const params = { light, layer: shapes, isPixelArt: false, pSize: 1, pixelArtSize: 1, layerRenderModes, layerGradParams, w, h };
	let inked = false;
	paintShapeRun(ctx, shapes, (ctx, shape) => {
		if (shape.points.length === 0) return;
		const has = shape.type === 'text' && shape.text ? renderTextShape(ctx, shape, shape.points[0], project.point, 0, 0, params)
			: shape.type === 'image' ? renderImageShape(ctx, shape, shape.points.map(p => project.point(p.x, p.y)), state.images, 0, 0, { world: shape.points, project: project.point })
			: renderPathShape(ctx, shape, shape.points, project, 0, 0, params);
		if (has) inked = true;
	});
	return inked;
}

/** Everything that moves the layers on the canvas; and the plane in focus, where a blur that changes costs as much as a layer that moves. */
function viewOf({ state: s, cameraRef: { current: c }, lastShakeRef: { current: shake }, accumulatedTimeRef, accumulatedHandheldTimeRef, storyFocusRef }: RenderContext): number[] {
	const time = s.cinematicType === 'flat' || s.cinematicType === 'orbit' ? 0 : accumulatedTimeRef.current, fx = s.postProcessing;
	const focus = s.postProcessingEnabled.dof && hasBlurs(s) ? [fx.focusDist, (fx.focusTargetLayer ?? -1) * 1000, (storyFocusRef.current ?? -1) * 1000, fx.focusSweep === 1 ? accumulatedHandheldTimeRef.current * 60 : 0] : [];
	return [...focus, time * 60, c.x, c.y, c.z, c.rotation * 1000, shake.x, shake.y, shake.z, s.focalLength, s.viewZoomOffset, s.layerSpacingFactor * 1000, s.drawingZoom * 1000, s.drawingPan.x, s.drawingPan.y];
}

/** What a picture is made of besides the shapes. */
const lookOf = (s: AppState): unknown[] => [s.layerRenderModes, s.layerGradParams, s.images];

/** Who copies the live canvas (the PNG at screen resolution) asks first for the frame on screen in strokes. The loop sets it. */
export const liveCanvas = { withStrokes: (): void => {} };

export class MovingPictures {
	on = new URLSearchParams(window.location.search).get('pictures') !== '0';
	/** tools/core-check/pictures.mjs: pictures also with the camera still, to compare them with the strokes. */
	hold = false;
	/** Layers painted from a picture and from their strokes, and pictures painted. */
	readonly stats = { moved: 0, strokes: 0, painted: 0, blurred: 0, soft: SoftLayer.stats };
	readonly stop: () => void;
	private readonly kept = new Map<number, Picture>();
	private readonly maxBytes = isSmallDevice() ? MAX_BYTES_SMALL : MAX_BYTES;
	/** The geometry's box of each layer's list of shapes: the list is the same one while only the camera moves. */
	private ink = new WeakMap<Shape[], { box: Box | null }>();
	private view: number[] = [];
	private frame = 0;
	private paintedAt = -1;
	private blurredAt = -1;
	private movedAt = -Infinity;
	private stillFor = Infinity;

	constructor() {
		// tools/core-check/pictures.mjs
		if (new URLSearchParams(window.location.search).get('perf') === '1') (window as unknown as { __pictures?: MovingPictures }).__pictures = this;
		const forget = () => { this.release(); this.ink = new WeakMap(); };
		const onHide = () => { if (document.hidden) this.release(); };
		window.addEventListener(IMAGE_DECODED_EVENT, forget);
		document.addEventListener('visibilitychange', onHide);
		document.fonts?.addEventListener?.('loadingdone', forget);
		this.stop = () => {
			window.removeEventListener(IMAGE_DECODED_EVENT, forget);
			document.removeEventListener('visibilitychange', onHide);
			document.fonts?.removeEventListener?.('loadingdone', forget);
			this.release();
		};
	}

	/**
	 * Call on every tick of the loop, before it paints. True when the view has moved since the last one, so that this frame may
	 * be made of pictures. `isResting`: the view is covered or lending its time to an export.
	 */
	follow(rc: RenderContext, isResting: boolean): boolean {
		const { mode, isExporting, exportRequest } = rc.state;
		if (!this.on || mode !== 'cinematic' || isExporting || exportRequest || isResting) {
			this.release();
			this.view = [];
			this.stillFor = Infinity;
			return false;
		}
		const before = this.view, now = performance.now();
		this.view = viewOf(rc);
		if (this.hold || (before.length > 0 && this.view.some((v, i) => Math.abs(v - before[i]) > STILL))) { this.movedAt = now; this.stillFor = 0; }
		else if (!(hasBlurs(rc.state) && (++this.stillFor <= SETTLE_FRAMES || (this.stillFor < Infinity && now - this.movedAt < SETTLE)))) return false;
		this.frame++;
		this.kept.forEach((p, key) => { if (this.frame - p.used > MAX_UNUSED) this.drop(key, p); });
		return true;
	}

	bytes(): number {
		let sum = pongBytes();
		this.kept.forEach(p => { sum += bytesOf(p); });
		return sum;
	}

	release(): void {
		this.kept.forEach((p, key) => this.drop(key, p));
		releasePong();
	}

	/**
	 * Paints a layer from its picture. Returns whether it had anything to paint, or null when the caller has to paint the
	 * strokes: no picture yet and another one has already been painted in this frame (one at a time, so that no frame waits
	 * for them all), or it does not fit, or the pictures are off. `mayPaint`: false when `blur` has just asked for the picture.
	 */
	draw(ctx: CanvasRenderingContext2D, key: number, state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number, mayPaint = true): boolean | null {
		if (!this.on) return null;
		try {
			const has = this.place(ctx, key, state, shapes, project, w, h, mayPaint);
			if (has === null) this.stats.strokes++;
			else this.stats.moved++;
			return has;
		} catch (e) {
			this.fail(e);
			return null;
		}
	}

	/**
	 * Lays on the frame the blurs of a layer, kept with its picture. Returns 'whole' when nothing else is to be painted of the
	 * layer (its depth of field stands for it), 'glow' when it still goes on top, or null when the caller has to blur it as at
	 * rest. A missing picture is painted at once, all of them in one frame if need be: it costs less than that.
	 */
	blur(ctx: CanvasRenderingContext2D, key: number, state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number, blurs: LayerBlur[]): 'whole' | 'glow' | null {
		if (!this.on || blurs.length === 0) return null;
		try {
			const last = blurs[blurs.length - 1], coarser = coarserFor(last.radius), need = project.scale;
			const picture = (enough: number, most: number, at: number) => this.pictureOf(key, state, shapes, project, w, h, { enough, most, at, blurs, now: true });
			const isReady = (p: Picture | null) => !!p?.soft && blurs.every(b => p.soft!.prepare(b, p.res / need));
			const coarse = () => picture(need / coarser, need / coarser * 2, need / coarser);
			let p = last.isLayer ? (this.isTight() ? coarse() : picture(need / coarser, need * TOO_FINE, need)) : picture(need, need * TOO_FINE, need);
			if (p && !p.inked) return null;
			// No room for a fine one: a coarse one gives the same blurs, and what is sharp goes on in strokes.
			if (!isReady(p) && (coarser === 1 || !isReady(p = coarse()))) return null;
			this.onto(ctx, p!, project, () => blurs.forEach(b => p!.soft!.lay(ctx, b)));
			this.stats.blurred += blurs.length;
			this.blurredAt = this.frame;
			if (!last.isLayer) return 'glow';
			this.stats.moved++;
			return 'whole';
		} catch (e) {
			this.fail(e);
			return null;
		}
	}

	/** Whether the last frame made of pictures had blurs of theirs. */
	get isSoft(): boolean { return this.on && this.blurredAt === this.frame; }

	private isTight(): boolean { return this.bytes() > this.maxBytes / 2; }

	private fail(why: unknown): void {
		if (!this.on) return;
		this.on = false;
		this.release();
		console.warn('[Diorame] CINEMA goes on without the pictures of its layers', why);
	}

	private drop(key: number, p: Picture): void {
		p.soft?.release();
		if (p.canvas) p.canvas.width = p.canvas.height = 0;
		this.kept.delete(key);
	}

	/** The picture of a layer for this view, painted if it has to be; null: the caller goes on without it. */
	private pictureOf(key: number, state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number, ask: Ask, mayPaint = true): Picture | null {
		const look = lookOf(state);
		let p = this.kept.get(key);
		if (p && (p.look.some((v, i) => v !== look[i]) || !sameShapes([p.shapes], [shapes]))) {
			this.drop(key, p);
			p = undefined;
		}
		const view = seen(project, w, h, 0);
		if (!view) return null;
		const covers = (p: Picture) => !p.ink || isIn(meet(view, p.ink), p.box);
		if (!(p && (!p.inked || (ask.enough <= p.res * TOO_SOFT && ask.most >= p.res && covers(p))))) {
			// Soft for a frame or two is better than a frame that waits; a hole is not, nor one painted to be seen through a blur.
			const meanwhile = p && covers(p) && !(p.coarse && ask.enough > p.res * 1.5) ? p : undefined;
			if (mayPaint && (this.paintedAt !== this.frame || (ask.now && !meanwhile))) p = this.paint(key, p, look, state, shapes, project, w, h, ask) ?? (ask.now ? meanwhile : undefined);
			else p = meanwhile;
		}
		if (p) p.used = this.frame;
		return p ?? null;
	}

	private place(ctx: CanvasRenderingContext2D, key: number, state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number, mayPaint: boolean): boolean | null {
		const need = project.scale, p = this.pictureOf(key, state, shapes, project, w, h, { enough: need, most: need * TOO_FINE, at: need, blurs: [], now: false }, mayPaint);
		if (!p) return null;
		const { canvas } = p;
		if (!p.inked || !canvas) return false;
		this.onto(ctx, p, project, () => {
			ctx.globalAlpha = Math.min(1, project.opacity);
			ctx.imageSmoothingQuality = 'medium';
			ctx.drawImage(canvas, 0, 0);
		});
		return true;
	}

	/** `lay` paints with the picture's own pixels where they fall on the frame. */
	private onto(ctx: CanvasRenderingContext2D, { box, res }: Picture, project: LayerProjector, lay: () => void): void {
		const o = project.point(box.x0, box.y0), x = project.point(box.x0 + 1000, box.y0), y = project.point(box.x0, box.y0 + 1000), k = 1000 * res;
		ctx.save();
		try {
			ctx.setTransform((x.x - o.x) / k, (x.y - o.y) / k, (y.x - o.x) / k, (y.y - o.y) / k, o.x, o.y);
			lay();
		} finally {
			ctx.restore();
		}
	}

	/** From the geometry, erased or not: reading the pixels of the layer costs eight times what painting its picture does. */
	private inkOf(shapes: Shape[]): Box | null {
		let known = this.ink.get(shapes);
		if (!known) {
			const b = roughInkBounds(shapes, 4 + shapes.reduce((most, s) => Math.max(most, s.isEraser ? 0 : s.brushThickness ?? 0), 0) / 2);
			known = { box: b && { x0: b.minX, y0: b.minY, x1: b.maxX, y1: b.maxY } };
			this.ink.set(shapes, known);
		}
		return known.box;
	}

	/** Room for this many bytes more, counting what `old` gives back; whatever nobody uses goes first. */
	private hasRoom(bytes: number, old?: Picture): boolean {
		const isFull = () => this.bytes() - bytesOf(old) + bytes > this.maxBytes;
		for (const [other, p] of this.kept) if (isFull() && p !== old && p.used < this.frame - 1) this.drop(other, p);
		return !isFull();
	}

	/**
	 * A canvas of its own each time, and sized before its context: Safari gives none when there is no memory for it, and says
	 * nothing when one that already has a context stops fitting.
	 */
	private canvasFor(key: number, width: number, height: number): HTMLCanvasElement {
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		canvas.addEventListener('contextlost', () => { if (canvas.width > 0 && this.kept.has(key)) this.fail('a canvas was taken back'); });
		if (!canvas.getContext('2d') || canvas.width !== width || canvas.height !== height) throw new Error(`no canvas of ${width} × ${height}`);
		return canvas;
	}

	private paint(key: number, old: Picture | undefined, look: unknown[], state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number, { at, blurs }: Ask): Picture | null {
		const keep = (p: Omit<Picture, 'shapes' | 'look' | 'used'>): Picture => {
			const picture = { ...p, shapes, look, used: this.frame };
			this.kept.set(key, picture);
			return picture;
		};
		const ink = this.inkOf(shapes);
		if (!ink) return keep({ canvas: null, soft: null, box: { x0: 0, y0: 0, x1: 0, y1: 0 }, res: 1, coarse: false, ink, inked: false });

		let box = ink, res = at * HEADROOM;
		const fits = () => box.x1 > box.x0 && box.y1 > box.y0 && (box.x1 - box.x0) * (box.y1 - box.y0) * res * res <= MAX_AREA * w * h && Math.max(box.x1 - box.x0, box.y1 - box.y0) * res <= MAX_SIDE;
		for (const [finer, margin] of fits() ? [] : AROUND) {
			const around = seen(project, w, h, margin);
			if (!around) return null;
			box = meet(ink, around);
			res = at * finer;
			if (fits()) break;
		}
		if (!fits()) return null; // too large, or off the canvas, where its strokes cost nothing
		const width = Math.ceil((box.x1 - box.x0) * res), height = Math.ceil((box.y1 - box.y0) * res);
		// No room, everything else being in use: this layer goes on with its strokes.
		if (!this.hasRoom(width * height * 4 + softBytes(width, height, res / project.scale, blurs), old)) return null;

		if (old) this.drop(key, old);
		const canvas = this.canvasFor(key, width, height), ctx = canvas.getContext('2d')!;
		const cut = { left: box.x0 > ink.x0, top: box.y0 > ink.y0, right: box.x1 < ink.x1, bottom: box.y1 < ink.y1 };
		const soft = new SoftLayer(canvas, cut, (w, h) => this.hasRoom(w * h * 4) ? this.canvasFor(key, w, h) : null);
		const picture = keep({ canvas, soft, box, res, coarse: at < project.scale, ink, inked: paintStrokes(ctx, shapes, onPicture(box, res), state, width, height) });
		if (ctx.isContextLost?.()) throw new Error('the canvas was lost while it was painted');
		this.paintedAt = this.frame;
		this.stats.painted++;
		return picture;
	}
}
