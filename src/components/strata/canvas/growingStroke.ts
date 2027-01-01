// The stroke of the Pincel under the pen (docs/suavizado-pincel.md): the stroke that would stay if it lifted now.
//
// A short one is made and painted whole on every frame, like any shape. In a long one that would cost more with every second:
// the frames get slow, the line falls behind the pen and, as Safari gives one point of the pen per frame, a circle ends up
// with three corners. So what no longer changes is kept in a picture, and each frame only makes and paints the tip: a stroke
// costs the same after one second as after one minute. In WebKit, copying a picture that has just been touched costs ten times
// more than copying one that has not, or than painting a long tip: the picture is touched now and then, in big pieces.
//
// In Fluido the thickness is shared out along the whole stroke, so all of it changes while it grows, but the older, the slower.
// Its picture has only the part that hardly changes. The next one is painted a piece per frame on a second canvas, and comes
// out when it is finished: it never is more than a fraction of a pixel off.
import type { AppState, Point } from '../../../types/strataTypes';
import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { penOf } from '../../../utils/eraserStroke';
import { layerIndexOf } from '../../../utils/layerDepth';
import { brushSmoothingFor, growLine, strokeSeed, type BrushSmoothing, type GrowingLine } from '../../../utils/strokeSmoothing';
import { inkSegment } from '../../../utils/strokeGenerators';
import { mirrorOf, type Mirror } from '../../../utils/symmetryAxis';
import { isSeenLit, type CommitStrokeState } from './commitStroke';
import { acrossOf, GrowingOutline, LEAD, traceLine, traceStretch } from './growingOutline';
import type { LayerProjector } from './layerProjector';
import { layerLight, lightOfGrowing, paintOf, seenLight, waysOf } from './light';
import { liveBrushShapes } from './liveBrushShapes';
import { passingOutline } from './outline';
import { renderPathShape, type PathShapeParams } from './renderPathShape';
import { ScreenRun } from './screenRun';
import { PEN } from './underLine';

type P = { x: number; y: number };
type Ctx = CanvasRenderingContext2D;
/** minX, minY, maxX, maxY and, where the gradient needs it, how far it goes in each of `ways` (light.ts). */
type Box = number[];

/** Samples of the pen, and settled points of the line, from which a stroke is painted by stretches. */
const LONG = 60, SETTLED = 30;
/** The same in a layer with a gradient, where picture and tip have to be put together on another canvas on every frame. */
const LONG_GRADIENT = 180;
/** Points of the outline that go into the picture at once, at least. */
const PIECE = 1000;
/** Fluido: points of the line that are always painted, up to the pen, and the fewest that are worth a picture. */
const FLUID_TIP = 1600, FLUID_LEAST = 600;
/** Fluido: points of the line that go into the next picture on each frame. */
const FLUID_PIECE = 1200;
/** Fluido: how far from its thickness a picture can be, in device px. */
const FLUID_OFF = 0.2;
/** Fluido: frames without growing after which its picture is made again to the point, for nothing to move when the pen lifts. */
const FLUID_STILL = 3;
/** Ms without painting a long stroke after which its canvases are given back: they are as big as the view. */
const IDLE = 4000;

/** Canvases of the size of the view: what is settled and Fluido's next one, the same two for the other half of a symmetric stroke with
 *  a gradient, and the one where a gradient is laid. */
const sheets: (Ctx | null)[] = [null, null, null, null, null];
const GRADED = 4;
let idle: ReturnType<typeof setTimeout> | undefined;
function sheet(i: number, w: number, h: number, color: string): Ctx | null {
	const ctx = sheets[i] ??= document.createElement('canvas').getContext('2d');
	if (!ctx || ctx.isContextLost?.()) return null;
	if (ctx.canvas.width !== w || ctx.canvas.height !== h) { ctx.canvas.width = w; ctx.canvas.height = h; }
	else ctx.clearRect(0, 0, w, h);
	ctx.fillStyle = ctx.strokeStyle = color;
	return ctx;
}
function giveBack(): void {
	kept = [];
	for (const ctx of sheets) if (ctx) ctx.canvas.width = ctx.canvas.height = 0;
	sheets.fill(null);
}

type Fluid = { ctx: Ctx; box: Box; i: number; to: number; goal: number; total: number };
type Growing = {
	points: Point[];
	key: string;
	/** Which of the canvases are its own: this one and the next. */
	first: number;
	grown: GrowingLine;
	/** The points of the line, as an array: another one is another line. */
	line: Point[];
	/** Uniforme: up to which of them it is painted. */
	paintedTo: number;
	outlines: GrowingOutline[];
	/** What is settled, painted. Null until there is enough of it. */
	picture: Ctx | null;
	box: Box;
	fluid: Fluid | null;
	nextFluid: Fluid | null;
	/** Fluido: the points of the line in the frame before, and for how many frames they have been the same. */
	total: number;
	still: number;
};
/** The stroke, or each half of it when they are painted apart. */
let kept: Growing[] = [];

const run = new ScreenRun(), NO_WAYS = new Float64Array(0);
/** The directions the stroke is measured in, or null: a gradient along a line over each shape does with the box. */
let ways: Float64Array | null = null;
const nothing = (): Box => [Infinity, Infinity, -Infinity, -Infinity, ...(ways ? Array(ways.length / 2).fill(-Infinity) : [])];

/** The points on screen, in `run`, and `box` grown to hold those between two of them. */
function onScreen(points: readonly P[], project: LayerProjector): Float64Array {
	const { xy, n } = passingOutline(points as Point[]), out = run.resize(n);
	project.run(xy, n, 0, 0, out);
	return out;
}
function hold(box: Box, xy: Float64Array, from: number, to: number): void {
	for (let i = 2 * from; i <= 2 * to; i += 2) {
		if (xy[i] < box[0]) box[0] = xy[i];
		if (xy[i + 1] < box[1]) box[1] = xy[i + 1];
		if (xy[i] > box[2]) box[2] = xy[i];
		if (xy[i + 1] > box[3]) box[3] = xy[i + 1];
	}
	if (ways) for (let k = 0; k < ways.length; k += 2) {
		const x = ways[k], y = ways[k + 1];
		let far = box[4 + k / 2];
		for (let i = 2 * from; i <= 2 * to; i += 2) far = Math.max(far, xy[i] * x + xy[i + 1] * y);
		box[4 + k / 2] = far;
	}
}

type Brush = { thickness: number; project: LayerProjector; sides: (Mirror | null)[]; overlap: number; color: string; w: number; h: number };

const hasPicture = (k: Growing, { w, h, color }: Brush): boolean => !!(k.picture ??= sheet(k.first, w, h, color));

/** Uniforme: the line itself, stroked. */
function paintUniform(k: Growing, to: Ctx, tip: Box, brush: Brush): boolean {
	const { thickness, project, sides } = brush;
	const { line } = k, settled = k.grown.settled - 2, from = k.paintedTo, isMore = settled - from >= PIECE;
	if (isMore && !hasPicture(k, brush)) return false;
	const first = Math.max(0, from - 2), rest = line.slice(first);
	for (const side of sides) {
		const xy = onScreen(acrossOf(rest, side), project), n = rest.length;
		const stroke = (ctx: Ctx, box: Box, a: number, b: number | null) => {
			ctx.lineWidth = thickness * project.scale;
			ctx.lineCap = 'round';
			ctx.lineJoin = 'round';
			traceLine(ctx, xy, n, a, b);
			ctx.stroke();
			hold(box, xy, a, b ?? n - 1);
		};
		if (isMore) stroke(k.picture!, k.box, from - first, settled - first);
		stroke(to, tip, (isMore ? settled : from) - first, null);
	}
	if (isMore) k.paintedTo = settled;
	return true;
}

/** Tinta and «Tinta limpia»: their outline, made by stretches. */
function paintInk(k: Growing, to: Ctx, tip: Box, brush: Brush): boolean {
	const { project, overlap } = brush;
	for (const outline of k.outlines) {
		const { outline: points, cap, size, from, settled } = outline.next(k.line, k.grown.settled), xy = onScreen(points, project), n = points.length;
		const isMore = settled - from >= PIECE;
		const fill = (ctx: Ctx, box: Box, a: number, b: number | null) => {
			traceStretch(ctx, xy, n, cap, a, b);
			ctx.fill();
			hold(box, xy, cap + a, cap + (b ?? size - 1));
			hold(box, xy, n - 1 - (b ?? size - 1), n - 1 - a);
		};
		const back = (i: number) => (i === 0 ? 0 : Math.max(1, i - overlap));
		if (isMore) {
			if (!hasPicture(k, brush)) return false;
			fill(k.picture!, k.box, back(from), settled);
			outline.paintedTo(settled);
		}
		fill(to, tip, back(isMore ? settled : from), null);
	}
	return true;
}

/** The side of the hand. */
const AS_IS = { xx: 1, xy: 0, x0: 0, yy: 1, y0: 0 };

/** Fluido: a stretch of the line, from one of its points to another, with half its width at each one. */
function fillFluid(ctx: Ctx, box: Box, line: Point[], from: number, to: number | null, half: (i: number) => number, { project, sides }: Brush): void {
	const last = line.length - 1, a = Math.max(0, from - 1), b = Math.min(last, (to ?? last) + 1);
	for (const side of sides) {
		const left: P[] = [], right: P[] = [], { xx, xy, x0, yy, y0 } = side ?? AS_IS;
		let nx = 0, ny = 0;
		for (let i = a; i <= b; i++) {
			const p = line[Math.max(0, i - 1)], q = line[Math.min(last, i + 1)], rx = q.x - p.x, ry = q.y - p.y, dx = xx * rx + xy * ry, dy = xy * rx + yy * ry, d = Math.hypot(dx, dy);
			if (d > 0) { nx = -dy / d; ny = dx / d; }
			const w = half(i), at = line[i], x = xx * at.x + xy * at.y + x0, y = xy * at.x + yy * at.y + y0;
			left.push({ x: x + nx * w, y: y + ny * w });
			right.push({ x: x - nx * w, y: y - ny * w });
		}
		const points = [...left, ...right.reverse()], seen = onScreen(points, project);
		traceStretch(ctx, seen, points.length, 0, from - a, to === null ? null : to - a);
		ctx.fill();
		hold(box, seen, 0, points.length - 1);
	}
}

/** Fluido: how much a point of the line can change, of those before a share of the stroke: nothing at its start, all at the pen. */
const change = (share: number) => Math.max(Math.min(share, 0.27) * Math.cos(Math.min(share, 0.27) * Math.PI), -share * Math.cos(share * Math.PI));

function paintFluid(k: Growing, to: Ctx, tip: Box, brush: Brush): boolean {
	const { line } = k, total = line.length, most = brush.thickness / 2, back = (i: number) => (i === 0 ? 0 : i - Math.max(4, brush.overlap));
	const halfOf = (total: number) => (i: number) => most * Math.sin(i / (total - 1) * Math.PI), now = halfOf(total);
	const goal = Math.min(k.grown.settled - 2, total - FLUID_TIP), frames = Math.ceil(goal / FLUID_PIECE), then = total + frames * Math.max(0, total - (k.total || total));
	k.still = total === k.total ? k.still + 1 : 0;
	k.total = total;
	const isStill = k.still >= FLUID_STILL;
	/** Points the stroke can grow, or be short of, before a picture up to `end` is off. */
	const lasts = (end: number) => FLUID_OFF * then / (Math.PI * most * brush.project.scale * change(end / then));
	if (!k.nextFluid && goal >= FLUID_LEAST && (!k.fluid || (isStill ? k.fluid.total !== total : then - k.fluid.total > lasts(k.fluid.to)))) {
		const i = k.fluid?.i === k.first ? k.first + 1 : k.first, ctx = sheet(i, brush.w, brush.h, brush.color);
		if (!ctx) return false;
		// Made for how long the stroke will be when the picture is half way through its time.
		k.nextFluid = { ctx, box: nothing(), i, to: 0, goal, total: isStill ? total : Math.round(then + lasts(goal)) };
	}
	const next = k.nextFluid;
	if (next) {
		const end = Math.min(next.goal, next.to + FLUID_PIECE);
		fillFluid(next.ctx, next.box, line, back(next.to), end, halfOf(next.total), brush);
		next.to = end;
		if (end === next.goal) { k.fluid = next; k.nextFluid = null; k.picture = next.ctx; k.box = next.box; }
	}
	if (!k.fluid) { fillFluid(to, tip, line, 0, null, now, brush); return true; }
	// The tip has the thickness of now, and comes out of the picture with the picture's.
	const { to: from, total: was } = k.fluid, before = halfOf(was), step = before(from) - now(from);
	fillFluid(to, tip, line, back(from), null, i => (i <= from ? before(i) : now(i) + step * Math.max(0, 1 - (i - from) / 200)), brush);
	return true;
}

type LiveState = CommitStrokeState & Pick<AppState, 'tool'>;

/** Paints a long stroke. False if it has to be painted whole. */
function paintGrowing(ctx: Ctx, points: Point[], state: LiveState, z: number, smoothing: BrushSmoothing | null, project: LayerProjector, params: PathShapeParams, isEraser: boolean): boolean {
	const layer = layerIndexOf(z), isGradient = !isEraser && params.layerRenderModes?.[layer] === 'grad', grad = params.layerGradParams?.[layer] ?? GRADIENT_DEFAULTS;
	if (points.length < (isGradient ? LONG_GRADIENT : LONG) || !smoothing || smoothing.hand || params.isPixelArt || !project.isStraight || project.opacity < 1) return false;
	const { w, h } = params, { brushMode: mode, currentBrushThickness: thickness } = state, color = state.palette[state.currentColorIndex];
	const origin = project.point(0, 0), key = [mode, thickness, color, isGradient, state.isSymmetryEnabled, state.symmetryAxis?.angle, state.symmetryAxis?.offset, grad.angle, grad.radial, grad.whole, smoothing.pxPerWorld, smoothing.reachPx, w, h, origin.x, origin.y, project.scale].join();
	const mirror = mirrorOf(state);
	// Each half of a symmetric stroke has its own gradient, unless it is the layer's: then they are painted apart.
	const halves: (Mirror | null)[][] = !mirror ? [[null]] : isGradient && !grad.whole ? [[null], [mirror]] : [[null, mirror]];
	ways = isGradient && !params.light && (grad.whole || grad.radial) ? waysOf(grad.angle) : null;
	const was = kept[0]?.points === points && kept[0].key === key ? kept : null;
	const grown = growLine(points, mode, thickness, smoothing, was?.[0].grown), { line } = grown;
	if (was?.[0].line !== line) kept = halves.map((_, i) => ({ points, key, first: 2 * i, grown, line, paintedTo: 0, outlines: [], picture: null, box: nothing(), fluid: null, nextFluid: null, total: 0, still: 0 }));
	for (const k of kept) k.grown = grown;
	if (grown.settled < SETTLED) return false;
	clearTimeout(idle);
	idle = setTimeout(giveBack, IDLE);

	const blend = isEraser ? 'destination-out' : state.isDrawBehind ? 'destination-over' : state.isDrawInside ? 'source-atop' : 'source-over';
	const overlap = Math.min(LEAD / 2, Math.max(1, Math.ceil(2 / (inkSegment(thickness) * project.scale))));
	for (const [i, sides] of halves.entries()) {
		const k = kept[i];
		if (!k.outlines.length && (mode === 'ink' || mode === 'cleanInk')) {
			k.outlines = sides.map(side => new GrowingOutline(mode === 'cleanInk', thickness, strokeSeed(points, mode, smoothing, side)!.inkSeed, side));
		}
		// A gradient is laid over the whole stroke, picture and tip together.
		const to = isGradient ? sheet(GRADED, w, h, color) : ctx;
		if (!to) return false;
		const tip = nothing(), brush: Brush = { thickness, project, sides, overlap, color, w, h };
		to.globalAlpha = 1;
		to.globalCompositeOperation = isGradient ? 'source-over' : blend;
		to.fillStyle = to.strokeStyle = color;
		const isPainted = mode === 'uniform' ? paintUniform(k, to, tip, brush) : mode === 'tapered' ? paintFluid(k, to, tip, brush) : paintInk(k, to, tip, brush);
		if (!isPainted) return false;
		if (k.picture) to.drawImage(k.picture.canvas, 0, 0);
		if (isGradient) {
			const whole = k.box.map((v, i) => (i < 2 ? Math.min(v, tip[i]) : Math.max(v, tip[i])));
			to.globalCompositeOperation = 'source-in';
			// With Dentro, the light of the very line that will stay.
			const seen = !params.light && params.layer && seenLight.of && isSeenLit(state)
				? seenLight.of(params.layer, { id: PEN + i, points: [], color, zIndex: z, originalPoints: acrossOf(k.line, sides[0]), brushThickness: thickness, brushMode: mode === 'cleanInk' ? 'ink' : mode }, grad, project, 0, 0) : null;
			to.fillStyle = paintOf(to, params.light ?? seen ?? lightOfGrowing(whole, ways ?? NO_WAYS, grad, mode === 'uniform' ? thickness * project.scale / 2 : 0), color, grad);
			// Only where the stroke is: the view can be many times larger.
			const reach = thickness * project.scale / 2 + 2, x = Math.max(0, Math.floor(whole[0] - reach)), y = Math.max(0, Math.floor(whole[1] - reach));
			const across = Math.min(w, Math.ceil(whole[2] + reach)) - x, down = Math.min(h, Math.ceil(whole[3] + reach)) - y;
			if (across <= 0 || down <= 0) continue;
			to.save();
			to.beginPath();
			to.rect(x, y, across, down);
			to.clip();
			to.fillRect(x, y, across, down);
			to.restore();
			ctx.globalAlpha = 1;
			ctx.globalCompositeOperation = blend;
			ctx.drawImage(to.canvas, x, y, across, down, x, y, across, down);
		}
	}
	ctx.globalCompositeOperation = 'source-over';
	return true;
}

/** Paints the stroke of the Pincel under the pen, what the Eraser that works with a stroke takes away, and Blob in a layer with a gradient: whether there was anything to paint, or null
 *  for the rest (renderLiveStroke.ts). */
export function paintLiveBrush(
	ctx: Ctx, points: Point[], state: LiveState, z: number, hand: Point[] | null | undefined, project: LayerProjector, params: PathShapeParams,
	smoothing: BrushSmoothing | null = brushSmoothingFor(state, z, hand),
): boolean | null {
	const pen = penOf(state), isBrush = pen.tool === 'brush';
	if (!isBrush && !(state.tool === 'blob' && params.layerRenderModes?.[layerIndexOf(z)] === 'grad')) return null;
	if (isBrush && paintGrowing(ctx, points, pen, z, smoothing, project, params, pen !== state)) return true;
	let hasContent = false;
	const shapes = liveBrushShapes(points, state, z, hand, smoothing) ?? [], layer = layerIndexOf(z), { layerRenderModes: modes, layerGradParams: grads } = params;
	// Over the whole layer, the light is the one there is: the first stroke of all brings its own.
	const look = modes?.[layer] === 'grad' && !params.light ? { ...params, light: layerLight(shapes, grads?.[layer], project) } : params;
	shapes.forEach((shape, i) => { if (renderPathShape(ctx, { ...shape, id: PEN + i }, shape.points, project, 0, 0, look, true)) hasContent = true; });
	return hasContent;
}
