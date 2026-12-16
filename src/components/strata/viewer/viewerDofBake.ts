// The soft copy of every baked layer, for the viewer's depth of field (v3.31.35; utils/viewerDof.ts). Made once from the
// bitmap that is already there (nothing is rasterized again), at half its size: the blur hides the difference and the
// copies add a quarter to the scene's memory, not as much again. The blur is CINEMA's (dofBlur.ts: native, or the mip
// chain where the canvas has no filter, with the edges extended so a cropped layer does not fade at its crop).
import { applyDoFBlur } from '../canvas/dofBlur';
import type { BakedScene } from './bakeLayers';

/**
 * Gives every layer of `scene` its `soft` bitmap. `radius`: the blur on screen, device px, at the scene's own zoom.
 * One layer per task, so the page keeps answering; a scene released meanwhile keeps nothing.
 */
export async function softenScene(scene: BakedScene, radius: number): Promise<void> {
	for (const b of scene.layers) {
		if (b.soft) continue;
		if (b.canvas.width === 0) return;
		const w = Math.max(1, Math.round(b.canvas.width / 2)), h = Math.max(1, Math.round(b.canvas.height / 2));
		const half = document.createElement('canvas');
		half.width = w; half.height = h;
		const hx = half.getContext('2d')!;
		hx.imageSmoothingQuality = 'high';
		hx.drawImage(b.canvas, 0, 0, w, h);
		const soft = document.createElement('canvas');
		soft.width = w; soft.height = h;
		// Screen px → this bitmap's px (drawViewerFrame scales it by layer.scale × fit / ppu), halved with it.
		applyDoFBlur(soft.getContext('2d')!, half, Math.max(1, radius * b.ppu / (b.layer.scale * scene.fit) / 2));
		half.width = half.height = 0;
		b.soft = soft;
		scene.bytes += w * h * 4;
		await new Promise<void>(r => setTimeout(r, 0));
		// Released while this one was being made (releaseScene saw no soft copy yet).
		if (b.canvas.width === 0) { soft.width = soft.height = 0; b.soft = null; return; }
	}
}
