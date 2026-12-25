// TRIAL, off the main line (docs/ensayo-cine.md): while CINEMA's camera moves, a layer is a picture of its strokes, painted
// once and moved whole; with the camera still, and in every export, the strokes themselves.
import type { AppState, Shape } from '../../../types/strataTypes';
import type { RenderContext } from './renderContext';
import { IMAGE_DECODED_EVENT } from '../../../utils/imageAssets';
import { createLayerProjector, type LayerProjector } from './layerProjector';
import { roughInkBounds } from './transformUtils';

/** A picture is painted this much finer than the view needs, so that coming closer does not ask for another at once… */
const HEADROOM = 1.25;
/** …and painted again when the view needs it this much finer than it is, or this much coarser. */
const TOO_SOFT = 1.05, TOO_FINE = 2.6;
/** The largest picture, in canvases: a layer that needs more is kept only around what is seen, with this margin of the canvas on each side. */
const MAX_AREA = 3, MARGIN = 0.3;
/** All of them together, in canvases; and how many frames one waits, unused, before it goes (Animación paints another layer at each step). */
const MAX_TOTAL = 24, MAX_UNUSED = 90;
/** Beyond this side a browser may refuse the canvas. */
const MAX_SIDE = 8192;

type Box = { x0: number; y0: number; x1: number; y1: number };
type Picture = { canvas: HTMLCanvasElement; shapes: Shape[]; look: unknown[]; box: Box; res: number; ink: Box | null; inked: boolean; used: number };
/** Paints the shapes of the layer on a canvas of w × h through a projection; true if there was anything. */
type PaintShapes = (ctx: CanvasRenderingContext2D, project: LayerProjector, w: number, h: number) => boolean;

const isIn = (a: Box, b: Box) => a.x0 >= b.x0 - 1e-6 && a.y0 >= b.y0 - 1e-6 && a.x1 <= b.x1 + 1e-6 && a.y1 <= b.y1 + 1e-6;
const meet = (a: Box, b: Box): Box => ({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });

/** The world box a canvas of w × h shows of a layer, grown by `margin` canvases on each side. Null: the projection cannot be undone. */
function seen(project: LayerProjector, w: number, h: number, margin: number): Box | null {
	const o = project.point(0, 0), x = project.point(1000, 0), y = project.point(0, 1000);
	const a = (x.x - o.x) / 1000, b = (x.y - o.y) / 1000, c = (y.x - o.x) / 1000, d = (y.y - o.y) / 1000, det = a * d - b * c;
	if (Math.abs(det) < 1e-9) return null;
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

/** Everything that moves the layers on the canvas. */
export function viewOf({ state: s, cameraRef: { current: c }, lastShakeRef: { current: shake }, accumulatedTimeRef }: RenderContext): number[] {
	const time = s.cinematicType === 'flat' || s.cinematicType === 'orbit' ? 0 : accumulatedTimeRef.current;
	return [time * 60, c.x, c.y, c.z, c.rotation * 1000, shake.x, shake.y, shake.z, s.focalLength, s.viewZoomOffset, s.layerSpacingFactor * 1000, s.drawingZoom * 1000, s.drawingPan.x, s.drawingPan.y];
}
/** Below this nobody sees it move: Libre takes seconds to reach, decimal by decimal, where it was sent. */
const STILL = 0.004;
export const isViewMoving = (a: number[], b: number[]): boolean => a.length === b.length && a.some((v, i) => Math.abs(v - b[i]) > STILL);

/** What a picture is made of besides the shapes. */
const lookOf = (s: AppState): unknown[] => [s.layerRenderModes, s.layerGradParams, s.images];

/** What copies the live canvas (PNG at screen resolution) asks for the strokes first. The loop sets it. */
export const liveCanvas = { withStrokes: () => {} };

export class MovingPictures {
	private kept = new Map<number, Picture>();
	private frame = 0;
	private paintedAt = -1;
	/** For the page of the trial (tools/cine-ensayo): layers painted from a picture, from their strokes, and pictures painted. */
	stats = { frames: 0, ms: 0, painted: 0, moved: 0, strokes: 0 };
	on = new URLSearchParams(window.location.search).get('pictures') !== '0';
	/** Pictures also with the camera still: to compare them with the strokes. */
	hold = false;

	constructor() {
		const drop = () => this.release();
		(window as unknown as { __pictures?: MovingPictures }).__pictures = this;
		window.addEventListener(IMAGE_DECODED_EVENT, drop);
		document.fonts?.addEventListener?.('loadingdone', drop);
		this.stop = () => { window.removeEventListener(IMAGE_DECODED_EVENT, drop); document.fonts?.removeEventListener?.('loadingdone', drop); this.release(); };
	}
	readonly stop: () => void;

	note(ms: number): void { this.stats.frames++; this.stats.ms += ms; }

	nextFrame(): void {
		this.frame++;
		this.kept.forEach((p, z) => { if (this.frame - p.used > MAX_UNUSED) this.drop(z, p); });
	}
	bytes(): number { return [...this.kept.values()].reduce((sum, p) => sum + p.canvas.width * p.canvas.height * 4, 0); }
	release(): void {
		for (const p of this.kept.values()) p.canvas.width = p.canvas.height = 0;
		this.kept.clear();
	}

	/**
	 * Paints a layer from its picture. Returns whether it had anything to paint, or null when the caller has to paint the
	 * strokes: no picture yet and another layer has already been painted in this frame (one at a time, so that no frame waits
	 * for them all), or it would be too large.
	 */
	draw(ctx: CanvasRenderingContext2D, z: number, state: AppState, shapes: Shape[], project: LayerProjector, w: number, h: number, paint: PaintShapes): boolean | null {
		const look = lookOf(state), need = project.scale;
		let p = this.kept.get(z);
		if (p && (p.look.some((v, i) => v !== look[i]) || (p.shapes !== shapes && (p.shapes.length !== shapes.length || p.shapes.some((s, i) => s !== shapes[i]))))) {
			this.drop(z, p);
			p = undefined;
		}
		const view = seen(project, w, h, 0);
		if (!view) return null;
		const isGood = p && (!p.inked || (need <= p.res * TOO_SOFT && need * TOO_FINE >= p.res && (!p.ink || isIn(meet(view, p.ink), p.box))));
		if (!isGood && this.paintedAt !== this.frame) p = this.paint(z, p, look, shapes, project, w, h, paint) ?? undefined;
		// Soft for a frame or two is better than a frame that waits; a hole is not.
		else if (!isGood && p?.ink && !isIn(meet(view, p.ink), p.box)) p = undefined;
		if (!p) { this.stats.strokes++; return null; }
		p.used = this.frame;
		this.stats.moved++;
		if (!p.inked) return false;

		const { canvas, box, res } = p;
		const o = project.point(box.x0, box.y0), x = project.point(box.x0 + 1000, box.y0), y = project.point(box.x0, box.y0 + 1000), k = 1000 * res;
		ctx.save();
		ctx.setTransform((x.x - o.x) / k, (x.y - o.y) / k, (y.x - o.x) / k, (y.y - o.y) / k, o.x, o.y);
		ctx.globalAlpha = Math.min(1, project.opacity);
		ctx.imageSmoothingQuality = 'medium';
		ctx.drawImage(canvas, 0, 0);
		ctx.restore();
		return true;
	}

	private drop(z: number, p: Picture): void {
		p.canvas.width = p.canvas.height = 0;
		this.kept.delete(z);
	}

	private paint(z: number, old: Picture | undefined, look: unknown[], shapes: Shape[], project: LayerProjector, w: number, h: number, paint: PaintShapes): Picture | null {
		let ink = old?.ink ?? null;
		if (!old) {
			// From the geometry, erased or not: reading the pixels of the layer costs eight times what painting its picture does.
			const b = roughInkBounds(shapes, 4 + shapes.reduce((most, s) => Math.max(most, s.isEraser ? 0 : s.brushThickness ?? 0), 0) / 2);
			ink = b && { x0: b.minX, y0: b.minY, x1: b.maxX, y1: b.maxY };
		}
		if (!ink) {
			const none: Picture = { canvas: document.createElement('canvas'), shapes, look, box: { x0: 0, y0: 0, x1: 0, y1: 0 }, res: 1, ink, inked: false, used: this.frame };
			this.kept.set(z, none);
			return none;
		}
		const res = project.scale * HEADROOM;
		const fits = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0) * res * res <= MAX_AREA * w * h && Math.max(b.x1 - b.x0, b.y1 - b.y0) * res <= MAX_SIDE;
		let box = ink;
		if (!fits(box)) {
			const around = seen(project, w, h, MARGIN);
			if (!around) return null;
			box = meet(ink, around);
			if (box.x1 <= box.x0 || box.y1 <= box.y0) return null; // off the canvas: its strokes cost nothing
			if (!fits(box)) return null;
		}
		// No room, everything else being in use: this layer goes on with its strokes.
		for (const [other, p] of this.kept) if (p !== old && p.used < this.frame - 1 && this.bytes() > MAX_TOTAL * w * h * 4) this.drop(other, p);
		if (this.bytes() > MAX_TOTAL * w * h * 4) return null;
		const canvas = old?.canvas ?? document.createElement('canvas');
		canvas.width = Math.ceil((box.x1 - box.x0) * res);
		canvas.height = Math.ceil((box.y1 - box.y0) * res);
		const ctx = canvas.getContext('2d');
		if (!ctx) return null;
		const inked = paint(ctx, onPicture(box, res), canvas.width, canvas.height);
		const p: Picture = { canvas, shapes, look, box, res, ink, inked, used: this.frame };
		this.kept.set(z, p);
		this.paintedAt = this.frame;
		this.stats.painted++;
		return p;
	}
}
