import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { hexToRgba, getVibrantVariant } from '../../../utils/colorUtils';
import type { LayerGradParams } from '../../../types/strataTypes';

/**
 * A line or an outline on screen, x, y, x, y… in one array that is reused from shape to shape: painting is synchronous and one
 * shape at a time (paintShapeRun never re-enters a shape).
 */
export class ScreenRun {
	xy = new Float64Array(4096);
	n = 0;

	/** Room for n points, for whoever projects them to write. */
	resize(n: number): Float64Array {
		if (this.xy.length < 2 * n) this.xy = new Float64Array(4 * n);
		this.n = n;
		return this.xy;
	}

	/** Pixel art: every point to its cell, once per run of points that share it. */
	snap(cell: number): void {
		const { xy } = this;
		let kept = 0;
		for (let i = 0; i < 2 * this.n; i += 2) {
			const x = Math.round(xy[i] / cell) * cell, y = Math.round(xy[i + 1] / cell) * cell;
			if (kept > 0 && x === xy[2 * kept - 2] && y === xy[2 * kept - 1]) continue;
			xy[2 * kept] = x;
			xy[2 * kept + 1] = y;
			kept++;
		}
		this.n = kept;
	}

	/**
	 * Pixel art: an outline to its cells. One thinner than a cell can fall whole on a single line of the grid, and filling that
	 * paints nothing: then, the row or the column of cells it is in (x, y, width, height).
	 */
	snapOutline(cell: number): [number, number, number, number] | null {
		const { minX, maxX, minY, maxY } = this.box();
		this.snap(cell);
		const columns = Math.round(maxX / cell) - Math.round(minX / cell), rows = Math.round(maxY / cell) - Math.round(minY / cell);
		if (columns > 0 && rows > 0) return null;
		const from = (min: number, max: number, cells: number) => (cells > 0 ? Math.round(min / cell) : Math.floor((min + max) / 2 / cell)) * cell;
		return [from(minX, maxX, columns), from(minY, maxY, rows), Math.max(1, columns) * cell, Math.max(1, rows) * cell];
	}

	/** A single point left: twice, so that there is a path to paint. */
	repeatFirst(): void {
		const { xy } = this;
		xy[2] = xy[0];
		xy[3] = xy[1];
		this.n = 2;
	}

	/** The curve of every stroke: a quadratic per point, from midpoint to midpoint (drawSmoothLine, utils/canvasUtils.ts). */
	traceSmooth(ctx: CanvasRenderingContext2D): void {
		const { xy, n } = this;
		if (n < 2) return;
		ctx.beginPath();
		ctx.moveTo(xy[0], xy[1]);
		let x = xy[2], y = xy[3];
		for (let i = 4; i < 2 * n; i += 2) {
			const nx = xy[i], ny = xy[i + 1];
			ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
			x = nx;
			y = ny;
		}
		ctx.lineTo(x, y);
	}

	/** Point to point: pixel art keeps to its cells. */
	traceStraight(ctx: CanvasRenderingContext2D): void {
		const { xy, n } = this;
		if (n < 2) return;
		ctx.beginPath();
		ctx.moveTo(xy[0], xy[1]);
		for (let i = 2; i < 2 * n; i += 2) ctx.lineTo(xy[i], xy[i + 1]);
	}

	private box() {
		const { xy, n } = this;
		let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
		for (let i = 0; i < 2 * n; i += 2) {
			const x = xy[i], y = xy[i + 1];
			if (x < minX) minX = x;
			if (x > maxX) maxX = x;
			if (y < minY) minY = y;
			if (y > maxY) maxY = y;
		}
		return { minX, maxX, minY, maxY };
	}

	/** The gradient of a layer in gradient mode, laid over the box of these points. */
	gradient(ctx: CanvasRenderingContext2D, color: string, params: LayerGradParams | undefined): CanvasGradient {
		const { minX, maxX, minY, maxY } = this.box();
		const { angle, intensity, gradType } = params || GRADIENT_DEFAULTS;
		const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
		const ang = (angle * Math.PI) / 180;
		const r = Math.hypot(maxX - minX, maxY - minY) / 2;
		const grad = ctx.createLinearGradient(
			cx - Math.cos(ang) * r, cy - Math.sin(ang) * r,
			cx + Math.cos(ang) * r, cy + Math.sin(ang) * r,
		);
		if (gradType === 'fade') {
			grad.addColorStop(0, hexToRgba(color, 1));
			grad.addColorStop(1, hexToRgba(color, Math.max(0, 1 - (0.2 + intensity * 0.8))));
		} else {
			grad.addColorStop(0, getVibrantVariant(color, intensity, 'light'));
			grad.addColorStop(0.5, color);
			grad.addColorStop(1, getVibrantVariant(color, intensity, 'dark'));
		}
		return grad;
	}
}
