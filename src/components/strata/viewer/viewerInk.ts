// «Tinta viva» in the diorama viewer: the poses the table walks in (table/tableInk.ts), of the same layers, painted over the
// size and place each one has on this screen. Beforehand and not on the go: no stroke is painted again while one looks.
import { layerIndexOf } from '../../../utils/layerDepth';
import type { DiorProject } from '../canvas/diorRender';
import { posesOf } from '../table/inkSheets';
import { inkPlanOf } from '../table/inkSplit';
import { INK_POSES, livingInkOf } from '../table/tableInk';
import type { BakedScene } from './bakeLayers';
import { layerSession } from './layerCanvas';

/** The poses of each layer that walks, by its bitmap, and their bytes. */
export type InkPoses = Map<HTMLCanvasElement, HTMLCanvasElement[]>;

export function dropPoses(poses: InkPoses | null): void { for (const all of poses?.values() ?? []) for (const c of all) c.width = c.height = 0; }

/** `budget`: bytes for all of them; past it they are painted smaller and drawn scaled, as the layers are.
 *  null: a newer scene took this one's place meanwhile. */
export async function bakeInkPoses(project: DiorProject, scene: BakedScene, budget: number, isCurrent: () => boolean): Promise<InkPoses | null> {
	const living = livingInkOf(project), { plans, splits } = inkPlanOf(project), { source, visible } = scene;
	const walkers = scene.layers.flatMap(b => {
		const i = plans.findIndex(p => layerIndexOf(p.z) === b.layer.index), split = splits[i];
		return split ? [{ b, z: plans[i].z, split }] : [];
	});
	const wanted = walkers.reduce((s, { b }) => s + b.canvas.width * b.canvas.height * 4 * INK_POSES, 0), shrink = Math.min(1, Math.sqrt(Math.max(0, budget) / wanted));
	const made: InkPoses = new Map();
	try {
		for (const { b, z, split } of walkers) {
			const W = Math.round(b.canvas.width * shrink), H = Math.round(b.canvas.height * shrink), walking = posesOf(split.bases, b.layer.index, living, b.ppu * shrink);
			if (!walking || !W || !H) continue;
			const others = visible.filter(i => i !== b.layer.index), session = layerSession(source, z, others, { x: b.x, y: b.y, w: b.canvas.width / b.ppu }, W, H), poses: HTMLCanvasElement[] = [];
			made.set(b.canvas, poses);
			for (let pose = 0; pose < INK_POSES; pose++) {
				const c = document.createElement('canvas');
				c.width = W; c.height = H; poses.push(c);
				c.getContext('2d')!.drawImage(session.paint(source.shapesByZ.get(z)!.map(s => walking(s, pose))), 0, 0);
				await new Promise<void>(r => setTimeout(r, 0));
				if (!isCurrent()) { session.release(); dropPoses(made); return null; }
			}
			session.release();
		}
	} catch (e) { dropPoses(made); throw e; }
	return made;
}
