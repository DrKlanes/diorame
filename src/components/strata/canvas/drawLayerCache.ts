import type { AppState, LayerGradParams, Shape } from '../../../types/strataTypes';
import { IMAGE_DECODED_EVENT } from '../../../utils/imageAssets';
import { layerIndexOf } from '../../../utils/layerDepth';
import type { PerFrameComputed, RenderContext } from './renderContext';

/**
 * Layer cache of the live DRAW loop (GO Moisés). While a stroke grows only the active layer changes, yet
 * every frame repainted every shape of every layer. What does not change is kept as pictures of the canvas's size:
 *   - below: the layers under the active one, already stacked;
 *   - above: each layer over it on its own (stacked together they would round translucent pixels differently);
 *   - base: the active layer's committed shapes, before the live stroke and the ink texture.
 * Every use is a 1:1 copy in the order of the full repaint, so the pixels are the same (tools/draw-stress/harness/
 * layercache.js). Only the live canvas: exports, CINEMA, the animation and the viewer never get here.
 *
 * Anything that changes in the state drops everything, except STROKE_FIELDS: a field added tomorrow invalidates by
 * default. Shapes and gradients are compared layer by layer, by reference (they are immutable): pulling the thickness or the
 * gradient repaints the active layer and no other. Nothing is copied until the scene has held still for STILL_FRAMES, so a pan or
 * a zoom, which changes it every frame, pays nothing; but a change of the active layer alone is kept as soon as it is painted,
 * because a pull goes by steps and most of its frames bring none.
 *
 * ?drawcache=0 turns it off for that visit.
 */

/** What drawing a stroke, or pulling the thickness or the gradient, changes in the state, and the render reads from elsewhere
 *  (rc.shapesByZ), layer by layer (layerGradParams), only for the stroke being drawn (currentBrushThickness) or not at all. */
const STROKE_FIELDS = new Set<string>([
	'shapes', 'history', 'historyIndex', 'layerBrushSettings', 'isDirty', 'isDrawing',
	'currentBrushThickness', 'brushThicknessBeforePreview', 'brushScaleGesture', 'layerGradParams', 'gradParamsPendingCommit',
] satisfies (keyof AppState)[]);
const STILL_FRAMES = 2;

export const drawLayerCacheFlag = {
	on: typeof window === 'undefined' || new URLSearchParams(window.location.search).get('drawcache') !== '0',
};

/** Same scene but for the shapes: every field equal except those a stroke changes. */
export function sameSceneButStrokes(a: AppState, b: AppState): boolean {
	if (a === b) return true;
	const keys = Object.keys(b) as (keyof AppState)[];
	return keys.length === Object.keys(a).length && keys.every(k => a[k] === b[k] || STROKE_FIELDS.has(k));
}

/** The same shapes in the same order; the lists themselves are rebuilt on every commit. */
export function sameShapes(a: Shape[][], b: Shape[][]): boolean {
	return a.length === b.length && a.every((l, i) => l === b[i] || (l.length === b[i].length && l.every((s, j) => s === b[i][j])));
}

/** One kept picture. `inked` false: nothing to paint. */
class Picture {
	private canvas: HTMLCanvasElement | null = null;
	private shapes: Shape[][] = [];
	private grads: (LayerGradParams | undefined)[] = [];
	private still = 0;
	ready = false;
	inked = false;

	/** Call once per frame with what the picture is made of. `atOnce`: if that is all that changes, it is kept without waiting. */
	watch(shapes: Shape[][], grads: (LayerGradParams | undefined)[], atOnce = false): void {
		if (sameShapes(this.shapes, shapes) && grads.every((g, i) => g === this.grads[i])) this.still++;
		else { this.still = atOnce && this.still >= 0 ? STILL_FRAMES : 0; this.ready = false; }
		this.shapes = shapes;
		this.grads = grads;
	}
	reset(): void { this.still = -1; this.ready = false; } // watch() counts this very frame
	drawTo(ctx: CanvasRenderingContext2D): void {
		if (this.inked) ctx.drawImage(this.canvas!, 0, 0);
	}
	/** Keeps what `from` holds now, once the scene has held still long enough. */
	keep(from: HTMLCanvasElement, inked: boolean): void {
		if (this.ready || this.still < STILL_FRAMES) return;
		if (inked) {
			if (!this.canvas) {
				this.canvas = document.createElement('canvas');
				this.canvas.addEventListener('contextlost', invalidate);
				this.canvas.addEventListener('contextrestored', invalidate);
			}
			const c = this.canvas;
			if (c.width !== from.width || c.height !== from.height) { c.width = from.width; c.height = from.height; }
			const ctx = c.getContext('2d');
			if (!ctx || lost(ctx) || lost(from.getContext('2d'))) return;
			ctx.globalCompositeOperation = 'copy';
			ctx.drawImage(from, 0, 0);
		}
		this.inked = inked;
		this.ready = true;
	}
	release(): void {
		if (this.canvas) this.canvas.width = this.canvas.height = 0;
		this.canvas = null;
		this.reset();
	}
}

const lost = (ctx: CanvasRenderingContext2D | null): boolean => !ctx || !!ctx.isContextLost?.();

const below = new Picture();
const base = new Picture();
let above: Picture[] = [];
const pictures = () => [below, base, ...above];

type Scene = { state: AppState; canvas: HTMLCanvasElement; camera: PerFrameComputed['currentCamera']; w: number; h: number; pattern: CanvasPattern | null };
let scene: Scene | null = null;

function invalidate(): void { scene = null; }

// What reaches the canvas without passing through the state; coming back to the page, too (iPadOS may have emptied the canvases).
let listening = false;
function listen(): void {
	if (listening) return;
	listening = true;
	window.addEventListener(IMAGE_DECODED_EVENT, invalidate);
	document.fonts?.addEventListener?.('loadingdone', invalidate);
	document.addEventListener('visibilitychange', invalidate);
	window.addEventListener('pageshow', invalidate);
}

/** The active layer's committed shapes, for renderLayer. */
export type LayerBase = Pick<Picture, 'ready' | 'inked' | 'drawTo' | 'keep'>;
/** Paints a layer on offCtx through the helper canvas; true if it had anything to paint. */
type PaintLayer = (z: number, base: LayerBase | null) => boolean;

/**
 * Paints the frame's layers on offCtx (just cleared), from the kept pictures where they are still good.
 * False: not a frame of the live DRAW canvas, nothing painted; the caller paints every layer as always.
 */
export function paintLayersCached(
	ctx: CanvasRenderingContext2D, rc: RenderContext, pfc: PerFrameComputed,
	offCtx: CanvasRenderingContext2D, renderZs: number[], paint: PaintLayer,
): boolean {
	if (rc.skipCinematicOverlays || rc.renderZsOverride || (rc.renderScale ?? 1) !== 1) return false; // an export: leave the live pictures alone
	const s = rc.state;
	// Dragging «Todas las capas»: every layer is painted transformed, no picture applies. They are kept: a drag
	// that ends in nothing (Escape, a second finger) leaves them good.
	if (s.moveAllLayers && s.tool === 'move' && rc.transformState.isActive) return false;
	if (!drawLayerCacheFlag.on || s.mode !== 'drawing' || s.isAnimationMode) {
		pictures().forEach(p => p.release());
		above = [];
		scene = null;
		return false;
	}
	listen();

	const cam = pfc.currentCamera, p = scene;
	if (!p || p.canvas !== ctx.canvas || p.w !== pfc.w || p.h !== pfc.h || p.pattern !== pfc.shapePattern
		|| p.camera.x !== cam.x || p.camera.y !== cam.y || p.camera.z !== cam.z || p.camera.rotation !== cam.rotation
		|| !sameSceneButStrokes(p.state, s)) pictures().forEach(q => q.reset());
	scene = { state: s, canvas: ctx.canvas, camera: { ...cam }, w: pfc.w, h: pfc.h, pattern: pfc.shapePattern };

	const shapesOf = (z: number) => rc.shapesByZ.get(z) ?? [], gradOf = (z: number) => s.layerGradParams?.[layerIndexOf(z)];
	const under = renderZs.filter(z => z > pfc.activeZ), over = renderZs.filter(z => z < pfc.activeZ);

	below.watch(under.map(shapesOf), under.map(gradOf));
	if (below.ready) below.drawTo(offCtx);
	else {
		let inked = false;
		for (const z of under) if (paint(z, null)) inked = true;
		below.keep(offCtx.canvas, inked);
	}

	if (renderZs.includes(pfc.activeZ)) {
		base.watch([shapesOf(pfc.activeZ)], [gradOf(pfc.activeZ)], true);
		// The Move preview redraws the active layer transformed: nothing kept of it applies.
		paint(pfc.activeZ, s.tool === 'move' && rc.transformState.isActive ? null : base);
	}

	while (above.length > over.length) above.pop()!.release();
	over.forEach((z, i) => {
		const pic = above[i] ??= new Picture();
		pic.watch([shapesOf(z)], [gradOf(z)]);
		if (pic.ready) pic.drawTo(offCtx);
		else pic.keep(rc.helperCanvasRef.current!, paint(z, null));
	});
	return true;
}

/** For the harness: how many pictures are in use, and their size in bytes. */
export const drawLayerCacheStats = () => {
	const kept = pictures().filter(p => p.ready && p.inked);
	return { ready: pictures().filter(p => p.ready).length, bytes: kept.length * (scene ? scene.w * scene.h * 4 : 0) };
};
