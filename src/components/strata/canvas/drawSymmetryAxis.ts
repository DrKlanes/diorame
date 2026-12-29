import type { SymmetryAxis } from '../../../utils/symmetryAxis';
import { drawnLook } from './drawnLook';

/**
 * Draws the symmetry axis guide as a dashed line, from edge to edge of the canvas.
 *
 * Resets ctx transform before painting and clears the line dash on exit.
 *
 * @param ctx   Canvas 2D context to draw onto
 * @param w     Canvas width in pixels
 * @param h     Canvas height in pixels
 * @param axis  Where it passes, in px of the drawing at 100 % (utils/symmetryAxis.ts)
 * @param zoom  Zoom of the drawing view
 * @param pan   Pan of the drawing view
 */
export const drawSymmetryAxis = (
	ctx: CanvasRenderingContext2D,
	w: number,
	h: number,
	{ angle, offset }: SymmetryAxis,
	zoom: number,
	pan: { x: number; y: number },
): void => {
	const look = drawnLook();
	if (look) {
		const nx = Math.cos(angle), ny = Math.sin(angle), d = offset * zoom, far = w + h + Math.abs(pan.x) + Math.abs(pan.y);
		const x = w / 2 + pan.x + d * nx, y = h / 2 + pan.y + d * ny;
		look.line(ctx, { x: x + far * ny, y: y - far * nx }, { x: x - far * ny, y: y + far * nx }, { x, y });
		return;
	}
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.strokeStyle = 'rgba(59, 130, 246, 0.3)';
	ctx.lineWidth = 1;
	ctx.setLineDash([5, 5]);

	ctx.beginPath();
	if (!angle) {
		const x = (w / 2) + pan.x + offset * zoom;
		ctx.moveTo(x, 0);
		ctx.lineTo(x, h);
	} else {
		// From its point nearest to the middle of the canvas, as far as a corner can be.
		const nx = Math.cos(angle), ny = Math.sin(angle), d = pan.x * nx + pan.y * ny + offset * zoom, far = w + h;
		ctx.moveTo(w / 2 + d * nx + far * ny, h / 2 + d * ny - far * nx);
		ctx.lineTo(w / 2 + d * nx - far * ny, h / 2 + d * ny + far * nx);
	}
	ctx.stroke();
	ctx.setLineDash([]);
};
