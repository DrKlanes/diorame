import { drawSmoothLine } from '../../../utils/canvasUtils';
import type { Mirror } from '../../../utils/symmetryAxis';
import type { Point } from '../../../types/strataTypes';
import type { Projection } from './transformPoint';

export type RenderLiveStrokeOpts = {
	tool: string;
	palette: string[];
	currentColorIndex: number;
	isDrawBehind: boolean;
	isDrawInside: boolean;
	/** The other side of the symmetry (utils/symmetryAxis.ts), or null. */
	mirror: Mirror | null;
	viewZoom: number;
};

/**
 * Renders the live stroke preview for the current drawing in progress,
 * including the other side when there is a mirror. The brush does not
 * come here: it shows the shapes it will leave (liveBrushShapes.ts).
 *
 * Two branches per side (main + mirror = 4 paths total, kept duplicated):
 *   - eraser: destination-out fill + dashed white outline
 *   - other:  flat fill in the current palette color
 *
 * GUARANTEE: layerCtx.globalCompositeOperation is always reset to
 * 'source-over' before returning, regardless of which branch executed
 * or whether anything was painted at all. The original inline block only
 * reset GCO inside the `length > 1` guards; we add an unconditional
 * trailing reset for robustness. In the normal flow the previous shape
 * loop already leaves GCO in 'source-over', so this is a no-op; in
 * pathological flows it cleans up. Visible behaviour is unchanged.
 *
 * @param layerCtx       Canvas 2D context for this layer
 * @param currentPoints  Points of the in-progress stroke (world coords)
 * @param transformPoint The closure (x, y) => Projection for this layer
 * @param opts           Tool, palette, draw-modifiers and viewZoom
 * @returns              true if any stroke was painted (main or mirror)
 */
export const renderLiveStroke = (
	layerCtx: CanvasRenderingContext2D,
	currentPoints: Point[],
	transformPoint: (x: number, y: number) => Projection,
	opts: RenderLiveStrokeOpts,
): boolean => {
	const {
		tool,
		palette,
		currentColorIndex,
		isDrawBehind,
		isDrawInside,
		mirror,
		viewZoom,
	} = opts;

	let hasContent = false;

	const projPoints = currentPoints.map(p => transformPoint(p.x, p.y));

	if (projPoints.length > 1) {
		hasContent = true;
		if (tool === 'eraser') {
			layerCtx.globalCompositeOperation = 'destination-out';
			layerCtx.fillStyle = '#000000';
			drawSmoothLine(layerCtx, projPoints);
			layerCtx.fill();
			layerCtx.globalCompositeOperation = 'source-over';
			layerCtx.strokeStyle = 'rgba(255,255,255,0.8)';
			layerCtx.lineWidth = 1 * viewZoom;
			layerCtx.setLineDash([5*viewZoom, 5*viewZoom]);
			layerCtx.stroke();
			layerCtx.setLineDash([]);
		} else {
			if (isDrawBehind) layerCtx.globalCompositeOperation = 'destination-over';
			else layerCtx.globalCompositeOperation = isDrawInside ? 'source-atop' : 'source-over';

			layerCtx.fillStyle = palette[currentColorIndex]; /* Redundant ternary removed — both branches identical
			  ? palette[currentColorIndex] // Color for live drawing (gradient not applied during stroke for perf) both branches were identical
			  : palette[currentColorIndex]; */

			drawSmoothLine(layerCtx, projPoints);
			layerCtx.fill();
		}
		layerCtx.globalCompositeOperation = 'source-over';
	}
	if (mirror) {
		const { xx, xy, x0, yy, y0 } = mirror;
		const mirPoints = currentPoints.map(p => transformPoint(xx * p.x + xy * p.y + x0, xy * p.x + yy * p.y + y0));

		if (mirPoints.length > 1) {
			if (tool === 'eraser') {
				layerCtx.globalCompositeOperation = 'destination-out';
				layerCtx.fillStyle = '#000000';
				drawSmoothLine(layerCtx, mirPoints);
				layerCtx.fill();
				layerCtx.globalCompositeOperation = 'source-over';
				layerCtx.strokeStyle = 'rgba(255,255,255,0.8)';
				layerCtx.lineWidth = 1 * viewZoom;
				layerCtx.setLineDash([5*viewZoom, 5*viewZoom]);
				layerCtx.stroke();
				layerCtx.setLineDash([]);
			} else {
				if (isDrawBehind) layerCtx.globalCompositeOperation = 'destination-over';
				else layerCtx.globalCompositeOperation = isDrawInside ? 'source-atop' : 'source-over';
				layerCtx.fillStyle = palette[currentColorIndex];
				drawSmoothLine(layerCtx, mirPoints);
				layerCtx.fill();
			}
			layerCtx.globalCompositeOperation = 'source-over';
		}
	}

	// GUARANTEED reset before return — robust against pathological paths
	layerCtx.globalCompositeOperation = 'source-over';

	return hasContent;
};
