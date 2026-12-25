import type { AppState, Shape } from '../../../types/strataTypes';
import { isAppleTouchWebKit } from '../../../utils/appleTouch';
import { IMAGE_DECODED_EVENT } from '../../../utils/imageAssets';
import { sameShapes } from './drawLayerCache';
import { createLayerProjector, type LayerProjector } from './layerProjector';
import type { RenderContext } from './renderContext';
import { renderImageShape } from './renderImageShape';
import { renderPathShape } from './renderPathShape';
import { paintShapeRun } from './renderShapeRun';
import { renderTextShape } from './renderTextShape';
import { roughInkBounds } from './transformUtils';

/**
 * CINEMA's live view while its camera moves (GO Moisés, 25 Dec 2026; docs/cine-imagenes.md): each layer is a picture of its
 * strokes, painted once and moved whole. With the camera still, and in every export, the strokes themselves.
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

type Box = { x0: number; y0: number; x1: number; y1: number };
type Picture = { canvas: HTMLCanvasElement | null; shapes: Shape[]; look: unknown[]; box: Box; res: number; ink: Box | null; inked: boolean; used: number };

const isSmallDevice = (): boolean => isAppleTouchWebKit() || /Android/.test(navigator.userAgent)
	|| ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

const isIn = (a: Box, b: Box) => a.x0 >= b.x0 - 1e-6 && a.y0 >= b.y0 - 1e-6 && a.x1 <= b.x1 + 1e-6 && a.y1 <= b.y1 + 1e-6;
const meet = (a: Box, b: Box): Box => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });
const bytesOf = (p: Picture | undefined): number => (p?.canvas ? p.canvas.width * p.canvas.height * 4 : 0);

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
	const { layerRenderModes, layerGradParams } = state;
	const params = { isPixelArt: false, pSize: 1, pixelArtSize: 1, layerRenderModes, layerGradParams, w, h };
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

/** Everything that moves the layers on the canvas. */
function viewOf({ state: s, cameraRef: { current: c }, lastShakeRef: { current: shake }, accumulatedTimeRef }: RenderContext): number[] {
	const time = s.cinematicType === 'flat' || s.cinematicType === 'orbit' ? 0 : accumulatedTimeRef.current;
	return [time * 60, c.x, c.y, c.z, c.rotation * 1000, shake.x, shake.y, shake.z, s.focalLength, s.viewZoomOffset, s.layerSpacingFactor * 1000, s.drawingZoom * 1000, s.drawingPan.x, s.drawingPan.y];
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
	readonly stats = { moved: 0, strokes: 0, painted: 0 };
	readonly stop: () => void;
	private readonly kept = new Map<number, Picture>();
	private readonly maxBytes = isSmallDevice() ? MAX_BYTES_SMALL : MAX_BYTES;
	/** The geometry's box of each layer's list of shapes: the list is the same one while only the camera moves. */
	private ink = new WeakMap<Shape[], { box: Box | null }>();
	private view: number[] = [];
	private frame = 0;
	private paintedAt = -1;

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
			return false;
		}
		const before = this.view;
		this.view = viewOf(rc);
		if (!this.hold && !(before.length > 0 && this.view.some((v, i) => Math.abs(v - before[i]) > STILL))) return false;
		this.frame++;
		this.kept.forEach((p, key) => { if (this.frame - p.used > MAX_UNUSED) this.drop(key, p); });
		return true;
	}

	bytes(): number {
		let sum = 0;
		this.kept.forEach(p => { sum += bytesOf(p); });
		return sum;
	}

	release(): void { this.kept.forEach((p, key) => this.drop(key, p)); }

	/**
	 * Paints a layer from its picture. Returns whether it had anything to paint, or null when the caller has to paint the
	 * strokes: no picture yet and another one has already been painted in this frame (one at a time, so that no frame waits
	 * for them all), or it does not fit, or the pictures are off.
	 */
	draw(ctx: CanvasRenderingContext2D, key: number, state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number): boolean | null {
		if (!this.on) return null;
		try {
			const has = this.place(ctx, key, state, shapes, project, w, h);
			if (has === null) this.stats.strokes++;
			else this.stats.moved++;
			return has;
		} catch (e) {
			this.fail(e);
			return null;
		}
	}

	private fail(why: unknown): void {
		if (!this.on) return;
		this.on = false;
		this.release();
		console.warn('[Diorame] CINEMA goes on without the pictures of its layers', why);
	}

	private drop(key: number, p: Picture): void {
		if (p.canvas) p.canvas.width = p.canvas.height = 0;
		this.kept.delete(key);
	}

	private place(ctx: CanvasRenderingContext2D, key: number, state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number): boolean | null {
		const look = lookOf(state), need = project.scale;
		let p = this.kept.get(key);
		if (p && (p.look.some((v, i) => v !== look[i]) || !sameShapes([p.shapes], [shapes]))) {
			this.drop(key, p);
			p = undefined;
		}
		const view = seen(project, w, h, 0);
		if (!view) return null;
		const covers = (p: Picture) => !p.ink || isIn(meet(view, p.ink), p.box);
		if (!(p && (!p.inked || (need <= p.res * TOO_SOFT && need * TOO_FINE >= p.res && covers(p))))) {
			if (this.paintedAt !== this.frame) p = this.paint(key, p, look, state, shapes, project, w, h) ?? undefined;
			// Soft for a frame or two is better than a frame that waits; a hole is not.
			else if (p && !covers(p)) p = undefined;
		}
		if (!p) return null;
		p.used = this.frame;
		if (!p.inked || !p.canvas) return false;

		const { canvas, box, res } = p;
		const o = project.point(box.x0, box.y0), x = project.point(box.x0 + 1000, box.y0), y = project.point(box.x0, box.y0 + 1000), k = 1000 * res;
		ctx.save();
		try {
			ctx.setTransform((x.x - o.x) / k, (x.y - o.y) / k, (y.x - o.x) / k, (y.y - o.y) / k, o.x, o.y);
			ctx.globalAlpha = Math.min(1, project.opacity);
			ctx.imageSmoothingQuality = 'medium';
			ctx.drawImage(canvas, 0, 0);
		} finally {
			ctx.restore();
		}
		return true;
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

	private paint(key: number, old: Picture | undefined, look: unknown[], state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number): Picture | null {
		const keep = (p: Omit<Picture, 'shapes' | 'look' | 'used'>): Picture => {
			const picture = { ...p, shapes, look, used: this.frame };
			this.kept.set(key, picture);
			return picture;
		};
		const ink = this.inkOf(shapes);
		if (!ink) return keep({ canvas: null, box: { x0: 0, y0: 0, x1: 0, y1: 0 }, res: 1, ink, inked: false });

		let box = ink, res = project.scale * HEADROOM;
		const fits = () => box.x1 > box.x0 && box.y1 > box.y0 && (box.x1 - box.x0) * (box.y1 - box.y0) * res * res <= MAX_AREA * w * h && Math.max(box.x1 - box.x0, box.y1 - box.y0) * res <= MAX_SIDE;
		for (const [finer, margin] of fits() ? [] : AROUND) {
			const around = seen(project, w, h, margin);
			if (!around) return null;
			box = meet(ink, around);
			res = project.scale * finer;
			if (fits()) break;
		}
		if (!fits()) return null; // too large, or off the canvas, where its strokes cost nothing
		const width = Math.ceil((box.x1 - box.x0) * res), height = Math.ceil((box.y1 - box.y0) * res);
		// No room, everything else being in use: this layer goes on with its strokes.
		const isFull = () => this.bytes() - bytesOf(old) + width * height * 4 > this.maxBytes;
		for (const [other, p] of this.kept) if (isFull() && p !== old && p.used < this.frame - 1) this.drop(other, p);
		if (isFull()) return null;

		// A canvas of its own each time, and sized before its context: Safari gives none when there is no memory for it, and
		// says nothing when one that already has a context stops fitting.
		if (old) this.drop(key, old);
		const canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		canvas.addEventListener('contextlost', () => { if (this.kept.get(key)?.canvas === canvas) this.fail('a canvas was taken back'); });
		const ctx = canvas.getContext('2d');
		if (!ctx || canvas.width !== width || canvas.height !== height) throw new Error(`no canvas of ${width} × ${height}`);
		const picture = keep({ canvas, box, res, ink, inked: paintStrokes(ctx, shapes, onPicture(box, res), state, width, height) });
		if (ctx.isContextLost?.()) throw new Error('the canvas was lost while it was painted');
		this.paintedAt = this.frame;
		this.stats.painted++;
		return picture;
	}
}
