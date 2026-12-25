import type { Point, Shape, LayerGradParams } from '../../../types/strataTypes';
import { layerIndexOf } from '../../../utils/layerDepth';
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
	/** The canvas: a shape that falls whole outside it is not painted. */
	w: number;
	h: number;
};

/** A spine whose ends are closer than this (world units) is a tap: its second point is put 0.1 away on each axis (0.1414). */
const DOT_REACH = 0.15;
const isTap = (spine: Point[]): boolean => {
	const a = spine[0], b = spine[spine.length - 1];
	return Math.hypot(a.x - b.x, a.y - b.y) < DOT_REACH;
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
	const gradient = (over: ScreenRun) => over.gradient(ctx, shape.color, params.layerGradParams?.[layer]);

	ctx.globalAlpha = alpha;
	ctx.globalCompositeOperation = !isUniform && shape.isEraser ? 'destination-out'
		: shape.isDrawBehind ? 'destination-over'
		: shape.isDrawInside ? 'source-atop' : 'source-over';

	// A tap: a round dot as wide as the line. An outline of its two points would have no area (Fluido), and pixel art would
	// collapse them into one cell (Uniforme).
	if (isUniform ? isPixelArt && isTap(spine) : shape.brushMode === 'tapered' && !shape.isEraser && !!spine && spine.length >= 2 && isTap(spine)) {
		const p = project.point(spine![0].x, spine![0].y);
		let x = p.x + wiggleX, y = p.y + wiggleY, size = thickness * p.scale;
		if (isPixelArt) {
			x = Math.round(x / pSize) * pSize;
			y = Math.round(y / pSize) * pSize;
			size = Math.max(pSize, Math.round(size / pSize) * pSize);
		}
		ctx.strokeStyle = shape.color;
		ctx.lineWidth = size;
		ctx.lineCap = 'round';
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x, y);
		ctx.stroke();
	} else {
		project.run(line.xy, line.n, wiggleX, wiggleY, run.resize(line.n));
		if (isUniform) {
			// A line within one cell of pixel art leaves no path of its own (docs/nucleo.md, «Dudas»).
			if (isPixelArt) run.snap(pSize);
			const width = thickness * project.scale;
			ctx.strokeStyle = isGradient ? gradient(run) : shape.color;
			ctx.lineWidth = isPixelArt ? Math.max(width, params.pixelArtSize || 4) : width;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
		} else {
			if (shape.isEraser) ctx.fillStyle = '#000000';
			else if (!isGradient) ctx.fillStyle = shape.color;
			else if (!gradientPoints) ctx.fillStyle = gradient(run);
			else {
				const s = outlineOf(gradientPoints);
				project.run(s.xy, s.n, wiggleX, wiggleY, still.resize(s.n));
				ctx.fillStyle = gradient(still);
			}
			if (isPixelArt) {
				run.snap(pSize);
				if (run.n < 2) run.repeatFirst();
			}
		}
		if (isPixelArt) run.traceStraight(ctx);
		else run.traceSmooth(ctx);
		if (isUniform) ctx.stroke();
		else ctx.fill();
	}

	ctx.globalCompositeOperation = 'source-over';
	ctx.globalAlpha = 1;
	return true;
}
