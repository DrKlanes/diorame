import { onLayerPlane } from '../../../utils/scenePlane';
import type { Projection } from './transformPoint';
import type { TransformRefState } from './renderPipeline';

type ProjectInto = (x: number, y: number, out: Projection) => void;

/**
 * Live preview of a «Todas las capas» drag (v3.31.72): the layer's projection with the scene's transform in front of it.
 * The painters project the committed points through it, so strokes, text, pictures and merged groups all follow with no
 * copy of any point (mapping them shape by shape, as moveTransformPreview does for one layer, cost three times a pan on
 * a whole scene). Same map as transformShape (state/layerTransform.ts), thickness included, so nothing jumps on release.
 *
 * @param r the layer's scale seen from the active one (scenePlaneScale)
 */
export function sceneProjection(projectInto: ProjectInto, transform: TransformRefState, r: number): ProjectInto {
	const ct = transform.currentTransform;
	const { centerX, centerY, dx, dy } = onLayerPlane(
		{ rotation: ct.rotation, scale: ct.scale, dx: ct.x, dy: ct.y, centerX: transform.centerX, centerY: transform.centerY }, r);
	const perAxis = ct.scaleX !== undefined || ct.scaleY !== undefined;
	const sx = perAxis ? Math.max(0.01, ct.scaleX ?? ct.scale) : ct.scale;
	const sy = perAxis ? Math.max(0.01, ct.scaleY ?? ct.scale) : ct.scale;
	const thickness = perAxis ? Math.sqrt(Math.abs(sx * sy)) : Math.abs(ct.scale);
	const cos = Math.cos(ct.rotation), sin = Math.sin(ct.rotation);
	return (x, y, out) => {
		const ox = x - centerX, oy = y - centerY;
		projectInto((ox * cos - oy * sin) * sx + centerX + dx, (ox * sin + oy * cos) * sy + centerY + dy, out);
		out.scale *= thickness;
	};
}
