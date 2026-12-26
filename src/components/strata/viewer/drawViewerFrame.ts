// Phone viewer spike (?tilt=1): one frame = the baked layers moved by the eye. The layers are stacked on a
// transparent buffer (they cover one another) and the buffer goes onto the background the way renderFrame transfers its
// own: 'multiply' on light paper, 'source-over' on dark (drawSnapshot.ts).
import type { BakedScene } from './bakeLayers';
import type { FrameFx } from './viewerFxDraw';

export type ViewerEye = { x: number; y: number };   // −1…1 each, screen axes (y down)
/** The framing since the bake: a zoom about the middle of the screen and a shift, device pixels. */
export type ViewerView = { zoom: number; x: number; y: number };

const SHADOW_ALPHA = 0.22;

export function drawViewerFrame(ctx: CanvasRenderingContext2D, buffer: HTMLCanvasElement, scene: BakedScene, eye: ViewerEye, shadowReach: number, view: ViewerView, fx: FrameFx | null = null): void {
	const W = ctx.canvas.width, H = ctx.canvas.height;
	if (buffer.width !== W || buffer.height !== H) { buffer.width = W; buffer.height = H; }
	const b = buffer.getContext('2d')!;
	b.setTransform(1, 0, 0, 1, 0, 0);
	b.globalCompositeOperation = 'source-over';
	b.clearRect(0, 0, W, H);

	const { parallax, fit } = scene;
	let first = true;
	for (const baked of scene.layers) {
		const l = baked.layer;
		const cx = l.locked ? scene.pin.x / l.scale : scene.cx, cy = l.locked ? scene.pin.y / l.scale : scene.cy;
		const off = parallax.offset(l, eye.x, eye.y);
		// A pinned background or frame, a little larger about the middle of the window (bakeLayers.ts: growPinned).
		const g = scene.grow.get(l.index) ?? 1;
		const k = l.scale * g * fit / baked.ppu * view.zoom;
		const dw = baked.canvas.width * k, dh = baked.canvas.height * k;
		const jig = fx?.wiggle ? fx.wiggle(l.index) : null, jx = jig ? jig.x : 0, jy = jig ? jig.y : 0;
		const x = W / 2 + view.x + jx + (((baked.x - cx) * l.scale - scene.viewX) * g + off.x) * fit * view.zoom;
		const y = H / 2 + view.y + jy + (((baked.y - cy) * l.scale - scene.viewY) * g + off.y) * fit * view.zoom;
		// What floats at this depth, under the layer's ink as in the editor, with this layer's own projection (a point of
		// the drawing → the screen). The particles do not take the wiggle.
		if (fx?.particles) {
			b.globalAlpha = 1;
			const s = l.scale * g * fit * view.zoom, ox = W / 2 + view.x + (off.x - (cx * l.scale + scene.viewX) * g) * fit * view.zoom, oy = H / 2 + view.y + (off.y - (cy * l.scale + scene.viewY) * g) * fit * view.zoom;
			fx.particles(b, l.position ?? l.index, (px, py) => ({ x: ox + px * s, y: oy + py * s, scale: s, opacity: l.opacity }));
		}
		// The light comes from where the eye is: the shadow falls away from it, and a little downwards at rest.
		if (baked.shadow && !first && !scene.dark) {
			b.globalAlpha = SHADOW_ALPHA * l.opacity;
			b.drawImage(baked.shadow, x - eye.x * shadowReach, y - eye.y * shadowReach + shadowReach * 0.5, dw, dh);
		}
		b.globalAlpha = l.opacity;
		b.drawImage(fx?.ink?.(baked.canvas) ?? baked.canvas, x, y, dw, dh);
		first = false;
	}
	b.globalAlpha = 1;

	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = 'source-over';
	ctx.fillStyle = scene.background;
	ctx.fillRect(0, 0, W, H);
	ctx.globalCompositeOperation = scene.dark ? 'source-over' : 'multiply';
	ctx.drawImage(buffer, 0, 0);
	ctx.globalCompositeOperation = 'source-over';
}
