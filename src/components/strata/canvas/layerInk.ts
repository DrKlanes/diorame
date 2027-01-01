import type { AppState, Shape } from '../../../types/strataTypes';
import { projectorOf, type LayerProjector } from './layerProjector';
import { layerLight } from './light';
import { renderImageShape } from './renderImageShape';
import { renderPathShape } from './renderPathShape';
import { paintShapeRun } from './renderShapeRun';
import { renderTextShape } from './renderTextShape';
import { layerIndexOf } from '../../../utils/layerDepth';

/** What decides how a layer's ink is painted besides its shapes: a gradient may fade to nothing. */
export type InkLook = Pick<AppState, 'layerRenderModes' | 'layerGradParams'>;

/**
 * Paints a layer with the painters of the render, the world point (ox, oy) at the corner of the canvas and `k` px per unit:
 * what an eraser took, the see-through part of a picture and the end of a fade are left out as on the drawing. A shape that
 * falls off the canvas is skipped by its box. `shapes`: all of them, for a light that goes over the whole layer (light.ts).
 */
export function paintLayerInk(ctx: CanvasRenderingContext2D, shapes: Shape[], look: InkLook, ox: number, oy: number, k: number): void {
	const project: LayerProjector = {
		...projectorOf((x, y, out) => { out.x = (x - ox) * k; out.y = (y - oy) * k; out.scale = k; out.opacity = 1; }),
		isStraight: true,
	};
	const layer = layerIndexOf(shapes[0]?.zIndex ?? 0), light = look.layerRenderModes[layer] === 'grad' ? layerLight(shapes, look.layerGradParams[layer], project) : null;
	const params = { ...look, light, layer: shapes, isPixelArt: false, pSize: 1, pixelArtSize: 1, w: ctx.canvas.width, h: ctx.canvas.height };
	paintShapeRun(ctx, shapes, (c, s) => {
		if (s.points.length === 0) return;
		if (s.type === 'text') { if (s.text) renderTextShape(c, s, s.points[0], project.point, 0, 0, params); }
		else if (s.type === 'image') renderImageShape(c, s, s.points.map(p => project.point(p.x, p.y)), null);
		else renderPathShape(c, s, s.points, project, 0, 0, params);
	});
}

/** Alpha (of 255) from which a pixel is something one can point at: not the soft fringe of a picture or of an eraser. */
export const MIN_ALPHA = 32;
let patch: CanvasRenderingContext2D | null = null;

/**
 * How far (screen px) the ink of a layer is from one of its world points: 0 when it is right there, null when there is none
 * within `reach`. Only the patch of the layer around the point is painted. `k`: screen px per unit of that layer.
 */
export function inkDistance(shapes: Shape[], look: InkLook, at: { x: number; y: number }, k: number, reach: number): number | null {
	const r = Math.ceil(reach), side = 2 * r + 1;
	patch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	if (!patch) return null;
	// Also clears it, and whatever a painter left set.
	patch.canvas.width = patch.canvas.height = side;
	paintLayerInk(patch, shapes, look, at.x - (r + 0.5) / k, at.y - (r + 0.5) / k, k);
	const { data } = patch.getImageData(0, 0, side, side);
	let nearest = Infinity;
	for (let y = -r, i = 3; y <= r; y++) for (let x = -r; x <= r; x++, i += 4) {
		if (data[i] >= MIN_ALPHA) nearest = Math.min(nearest, Math.hypot(x, y));
	}
	return nearest <= reach ? nearest : null;
}
