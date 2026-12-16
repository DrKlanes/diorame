// The soft copy of the baked layers, for the viewer's depth of field (v3.31.35; one blur per layer since v3.31.38:
// utils/viewerDof.ts). Made from the bitmap that is already there (nothing is rasterized again), at half its size: the
// blur hides the difference and a copy adds a quarter to its layer's memory, not as much again. The blur is CINEMA's
// (dofBlur.ts: native, or the mip chain where the canvas has no filter, with the edges extended so a cropped layer does
// not fade at its crop).
import { applyDoFBlur } from '../canvas/dofBlur';
import type { BakedLayer, BakedScene } from './bakeLayers';

// The latest request per scene: an older one still running stops when it sees a newer one.
const runs = new WeakMap<BakedScene, number>();

/**
 * Gives every layer of `scene` the `soft` bitmap `radiusOf` asks for: the blur on screen, device px, at the scene's own
 * zoom (0 = sharp: no copy). A layer that already has that blur is left alone. One layer per task, so the page keeps
 * answering; a scene released meanwhile keeps nothing.
 */
export async function softenScene(scene: BakedScene, radiusOf: (b: BakedLayer) => number): Promise<void> {
	const run = (runs.get(scene) ?? 0) + 1;
	runs.set(scene, run);
	for (const b of scene.layers) {
		if (b.canvas.width === 0) return;
		const radius = radiusOf(b);
		if (Math.abs(radius - b.softRadius) <= 0.05 * Math.max(radius, b.softRadius)) continue;
		let soft: HTMLCanvasElement | null = null;
		const w = Math.max(1, Math.round(b.canvas.width / 2)), h = Math.max(1, Math.round(b.canvas.height / 2));
		if (radius > 0) {
			const half = document.createElement('canvas');
			half.width = w; half.height = h;
			const hx = half.getContext('2d')!;
			hx.imageSmoothingQuality = 'high';
			hx.drawImage(b.canvas, 0, 0, w, h);
			soft = document.createElement('canvas');
			soft.width = w; soft.height = h;
			// Screen px → this bitmap's px (drawViewerFrame scales it by layer.scale × fit / ppu), halved with it.
			applyDoFBlur(soft.getContext('2d')!, half, Math.max(1, radius * b.ppu / (b.layer.scale * scene.fit) / 2));
			half.width = half.height = 0;
		}
		if (b.soft) { b.soft.width = b.soft.height = 0; scene.bytes -= w * h * 4; }
		b.soft = soft; b.softRadius = radius;
		if (soft) scene.bytes += w * h * 4;
		await new Promise<void>(r => setTimeout(r, 0));
		// Released while this one was being made (releaseScene saw the old copy, not this one).
		if (b.canvas.width === 0) { if (soft) soft.width = soft.height = 0; b.soft = null; b.softRadius = 0; return; }
		if (runs.get(scene) !== run) return;
	}
}
