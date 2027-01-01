import type { Point, Shape, LayerGradParams } from '../../../types/strataTypes';
import { fluidDot, isTap } from '../../../utils/brushTap';
import { layerIndexOf } from '../../../utils/layerDepth';
import { paintOf, seenLight, type Light } from './light';
import { outlineOf, passingOutline, type Outline } from './outline';
import { ScreenRun } from './screenRun';
import type { LayerProjector } from './layerProjector';
import type { Projection } from './transformPoint';

export type PathShapeParams = {
	isPixelArt: boolean;
	/** Pixel art: the cell in device px (pfc.pSize · S) every point falls on. */
	pSize: number;
	pixelArtSize: number;
	layerRenderModes: Record<number, 'flat' | 'grad'>;
	layerGradParams: Record<number, LayerGradParams>;
	/** The light of the layer, when its gradient goes over all of it (light.ts): then no shape measures its own. */
	light?: Light | null;
	/** All that is drawn in the layer, and what is being done to it: for the light of what is drawn with Dentro (seenLight.ts). */
	layer?: readonly Shape[];
	moved?: (s: Shape) => Shape;
	/** The canvas: a shape that falls whole outside it is not painted. */
	w: number;
	h: number;
};

const run = new ScreenRun();
const still = new ScreenRun();
const corner: Projection = { x: 0, y: 0, scale: 0, opacity: 0 };

/** Whether nothing of the outline, nor of `reach` px around it, falls on the canvas. Only where straight lines stay straight. */
function isOffCanvas(o: Outline, project: LayerProjector, reach: number, w: number, h: number): boolean {
	let left = true, right = true, above = true, below = true;
	for (let i = 0; i < 4; i++) {
		project.into(i & 1 ? o.maxX : o.minX, i & 2 ? o.maxY : o.minY, corner);
		if (corner.x >= -reach) left = false;
		if (corner.x <= w + reach) right = false;
		if (corner.y >= -reach) above = false;
		if (corner.y <= h + reach) below = false;
	}
	return left || right || above || below;
}

/** A dot as wide as the line. In pixel art (`cell`) it keeps to the cells, and one narrower than two of them fills the cell it is in. */
function paintDot(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, color: string | CanvasGradient, cell: number | null): void {
	const cells = cell ? Math.round(width / cell) : 0;
	if (cell && cells < 2) {
		// Round, it would fall between the points where the layer is read when it is reduced to its cells.
		ctx.fillStyle = color;
		ctx.fillRect(Math.floor(x / cell) * cell, Math.floor(y / cell) * cell, cell, cell);
		return;
	}
	if (cell) {
		x = Math.round(x / cell) * cell;
		y = Math.round(y / cell) * cell;
		width = cells * cell;
	}
	ctx.strokeStyle = color;
	ctx.lineWidth = width;
	ctx.lineCap = 'round';
	ctx.beginPath();
	ctx.moveTo(x, y);
	// A hair of length: Chrome and Edge paint nothing for a line from a point to itself, round caps or not.
	ctx.lineTo(x + 0.01, y);
	ctx.stroke();
}

/**
 * Paints one stroke, blob or eraser of a layer (texts and pictures have painters of their own).
 *
 * Returns whether the shape counts as layer content: true as soon as it has more than one point and its layer can be seen,
 * also when it falls off the canvas and for a brush tap in pixel art, both skipped without touching the context.
 *
 * @param points          The shape's own points or, with `passing`, some that last this frame (the Move preview, «Tinta viva»)
 * @param gradientPoints  «Tinta viva»: `points` is a moving outline and this the still one. A layer in gradient mode lays its
 *                        gradient over the still one, so the colour does not breathe with the marks
 */
export function renderPathShape(
	ctx: CanvasRenderingContext2D,
	shape: Shape,
	points: Point[],
	project: LayerProjector,
	wiggleX: number,
	wiggleY: number,
	params: PathShapeParams,
	passing = false,
	gradientPoints?: Point[],
): boolean {
	const { isPixelArt, pSize } = params;
	const alpha = Math.min(1, project.opacity);
	if (!(points.length > 1 && alpha > 0.01)) return false;

	const spine = shape.originalPoints;
	// A uniform line is its spine, stroked; everything else is an outline, filled.
	const isUniform = shape.brushMode === 'uniform' && !!spine && spine.length > 0;
	// A tap in pixel art leaves artifacts.
	if (isPixelArt && !isUniform && !shape.isEraser && shape.points.length <= 3) return true;

	const read = passing ? passingOutline : outlineOf;
	const line = read(isUniform ? spine : points);
	const thickness = shape.brushThickness || 20;
	const reach = thickness * project.scale / 2 + Math.max(Math.abs(wiggleX), Math.abs(wiggleY)) + 2;
	if (!isPixelArt && project.isStraight && isOffCanvas(line, project, reach, params.w, params.h)) return true;

	const layer = layerIndexOf(shape.zIndex);
	const isGradient = params.layerRenderModes?.[layer] === 'grad';
	const grad = params.layerGradParams?.[layer];
	const light = isGradient ? params.light ?? (shape.seenLight && params.layer && seenLight.of?.(params.layer, shape, grad, project, wiggleX, wiggleY, params.moved)) : null;
	const lit = light ? paintOf(ctx, light, shape.color, grad) : null;
	const gradient = (over: ScreenRun) => lit ?? over.gradient(ctx, shape.color, grad);

	ctx.globalAlpha = alpha;
	ctx.globalCompositeOperation = !isUniform && shape.isEraser ? 'destination-out'
		: shape.isDrawBehind ? 'destination-over'
		: shape.isDrawInside ? 'source-atop' : 'source-over';

	const isTapped = isUniform ? isPixelArt && isTap(spine) : !!fluidDot(shape);
	if (!isTapped) {
		project.run(line.xy, line.n, wiggleX, wiggleY, run.resize(line.n));
		if (isUniform && isPixelArt) run.snap(pSize);
	}
	// A tap is a dot: an outline of its two points would have no area (Fluido). So is a line of Uniforme that pixel art takes to
	// one single point: with no path of its own, the canvas would paint the line before it again, in this one's colour.
	if (isTapped || (isUniform && run.n < 2)) {
		const p = project.point(spine![0].x, spine![0].y);
		paintDot(ctx, p.x + wiggleX, p.y + wiggleY, thickness * p.scale, lit ?? shape.color, isPixelArt ? pSize : null);
	} else {
		let cells: ReturnType<ScreenRun['snapOutline']> = null;
		if (isUniform) {
			const width = thickness * project.scale;
			ctx.strokeStyle = isGradient ? gradient(run) : shape.color;
			ctx.lineWidth = isPixelArt ? Math.max(width, params.pixelArtSize || 4) : width;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
		} else {
			if (shape.isEraser) ctx.fillStyle = '#000000';
			else if (!isGradient) ctx.fillStyle = shape.color;
			else if (lit || !gradientPoints) ctx.fillStyle = gradient(run);
			else {
				const s = outlineOf(gradientPoints);
				project.run(s.xy, s.n, wiggleX, wiggleY, still.resize(s.n));
				ctx.fillStyle = gradient(still);
			}
			if (isPixelArt) {
				cells = run.snapOutline(pSize);
				if (run.n < 2) run.repeatFirst();
			}
		}
		if (cells && !shape.isEraser) ctx.fillRect(...cells);
		else {
			if (isPixelArt) run.traceStraight(ctx);
			else run.traceSmooth(ctx);
			if (isUniform) ctx.stroke();
			else ctx.fill();
		}
	}

	ctx.globalCompositeOperation = 'source-over';
	ctx.globalAlpha = 1;
	return true;
}
