// Where the light of a gradient falls. Over each shape, as always, or over all that is drawn in the layer as if it were one piece
// (`whole`); along a line, or from a point, as on a ball (`radial`). Every painter asks here, so DRAW, CINEMA, the small pictures of
// the layers, the viewer, the table and the exports show the same.
//
// The angle and the place of the light are the screen's and not the layer's: a view that turns does not turn them.
import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { fluidDot } from '../../../utils/brushTap';
import { getVibrantVariant, hexToRgba } from '../../../utils/colorUtils';
import { boxCorners, measureTextBlock } from '../../../utils/textMetrics';
import { textMatrix } from '../../../utils/textTransform';
import { outlineOf } from './outline';
import type { LayerProjector } from './layerProjector';
import type { LayerGradParams, Shape } from '../../../types/strataTypes';

/** On the canvas: from `a`, the light, to `b`, the dark. With `r`, `a` is a point of light in the circle of centre `b` where it ends. */
export type Light = { ax: number; ay: number; bx: number; by: number; r?: number };

/** What a gradient does to a colour from its light to its dark. `alpha`: how solid it is there, in the one that fades. */
export type Stop = { at: number; color: string; alpha?: number };
export const stopsOf = (color: string, { intensity, gradType }: LayerGradParams = GRADIENT_DEFAULTS): Stop[] => (gradType === 'fade'
	? [{ at: 0, color, alpha: 1 }, { at: 1, color, alpha: Math.max(0, 1 - (0.2 + intensity * 0.8)) }]
	: [{ at: 0, color: getVibrantVariant(color, intensity, 'light') }, { at: 0.5, color }, { at: 1, color: getVibrantVariant(color, intensity, 'dark') }]);

/** The paint of a colour under a light. */
export function paintOf(ctx: CanvasRenderingContext2D, { ax, ay, bx, by, r }: Light, color: string, params?: LayerGradParams): CanvasGradient {
	const grad = r === undefined ? ctx.createLinearGradient(ax, ay, bx, by) : ctx.createRadialGradient(ax, ay, 0, bx, by, r);
	for (const { at, color: ink, alpha } of stopsOf(color, params)) grad.addColorStop(at, alpha === undefined ? ink : hexToRgba(ink, alpha));
	return grad;
}

/** A circle with no size paints nothing. */
const around = (cx: number, cy: number, r: number, { lightX = 0, lightY = 0 }: LayerGradParams): Light => {
	r = Math.max(r, 0.01);
	return { ax: cx + lightX * r, ay: cy + lightY * r, bx: cx, by: cy, r };
};

/** Over the box of one shape. `farthest`: how far from its centre the shape goes; without it, as far as its corners. */
export function overBox(minX: number, maxX: number, minY: number, maxY: number, params: LayerGradParams = GRADIENT_DEFAULTS, farthest?: (cx: number, cy: number) => number): Light {
	const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, r = Math.hypot(maxX - minX, maxY - minY) / 2;
	if (params.radial) return around(cx, cy, farthest ? farthest(cx, cy) : r, params);
	const ang = (params.angle * Math.PI) / 180;
	return { ax: cx - Math.cos(ang) * r, ay: cy - Math.sin(ang) * r, bx: cx + Math.cos(ang) * r, by: cy + Math.sin(ang) * r };
}

/** Points that take the light, and how far around each one there is ink. */
type Piece = { xy: Float64Array; n: number; pad: number };
/** The four numbers of a projection, without where it is laid. */
type Turn = readonly [a: number, b: number, c: number, d: number];

let known = new WeakMap<readonly Shape[], { pieces: Piece[]; key: string; light: Light }>();
let isListening = false;
function forgetWithFonts(): void {
	if (isListening) return;
	isListening = true;
	document.fonts?.addEventListener?.('loadingdone', () => { known = new WeakMap(); });
}

/** What the light of a layer is measured with: not what erases, nor the pictures, which do not take it, nor what is drawn inside the
 *  rest, which never goes past it. */
function piecesOf(shapes: readonly Shape[]): Piece[] {
	const inked = shapes.filter(s => !s.isEraser && s.type !== 'image' && s.points.length > 0 && (s.type !== 'text' || s.text)), over = inked.filter(s => !s.isDrawInside);
	return (over.length ? over : inked).map(s => {
		if (s.type === 'text') {
			forgetWithFonts();
			return { xy: Float64Array.from(boxCorners(measureTextBlock(s).ink, s.points[0], textMatrix(s)).flatMap(p => [p.x, p.y])), n: 4, pad: 0 };
		}
		const dot = fluidDot(s);
		if (dot) return { xy: Float64Array.of(dot.x, dot.y), n: 1, pad: dot.r };
		const spine = s.brushMode === 'uniform' && s.originalPoints?.length ? s.originalPoints : null, { xy, n } = outlineOf(spine ?? s.points);
		return { xy, n, pad: spine ? (s.brushThickness || 20) / 2 : 0 };
	});
}

/** From one end of the pieces to the other in the direction of the gradient, or around them all. */
function measure(pieces: Piece[], params: LayerGradParams, [a, b, c, d]: Turn): Light {
	if (!params.radial) {
		const ang = (params.angle * Math.PI) / 180, dx = Math.cos(ang), dy = Math.sin(ang), u = a * dx + b * dy, v = c * dx + d * dy;
		let from = Infinity, to = -Infinity;
		for (const { xy, n, pad } of pieces) for (let i = 0; i < 2 * n; i += 2) {
			const at = xy[i] * u + xy[i + 1] * v;
			if (at - pad < from) from = at - pad;
			if (at + pad > to) to = at + pad;
		}
		return lineOf(dx, dy, from, to);
	}
	let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, far = 0;
	for (const { xy, n, pad } of pieces) for (let i = 0; i < 2 * n; i += 2) {
		const x = xy[i] * a + xy[i + 1] * c, y = xy[i] * b + xy[i + 1] * d;
		if (x - pad < minX) minX = x - pad;
		if (x + pad > maxX) maxX = x + pad;
		if (y - pad < minY) minY = y - pad;
		if (y + pad > maxY) maxY = y + pad;
	}
	const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
	for (const { xy, n, pad } of pieces) for (let i = 0; i < 2 * n; i += 2) {
		far = Math.max(far, Math.hypot(xy[i] * a + xy[i + 1] * c - cx, xy[i] * b + xy[i + 1] * d - cy) + pad);
	}
	return around(cx, cy, far, params);
}
/** A line with no length paints nothing. */
const lineOf = (dx: number, dy: number, from: number, to: number): Light => {
	to = Math.max(to, from + 0.01);
	return { ax: dx * from, ay: dy * from, bx: dx * to, by: dy * to };
};

/**
 * The light of a layer whose gradient goes over all of it; null when it goes over each shape, or there is nothing drawn. `shapes`:
 * all that is drawn in the layer. Measured once while they are the same: moving the view and coming closer only move it.
 */
export function layerLight(shapes: readonly Shape[], params: LayerGradParams | undefined, project: LayerProjector): Light | null {
	if (!params?.whole) return null;
	let k = known.get(shapes);
	if (!k) known.set(shapes, k = { pieces: piecesOf(shapes), key: '', light: { ax: 0, ay: 0, bx: 0, by: 0 } });
	const { pieces } = k;
	if (!pieces.length) return null;
	// Under a lens, or while everything is being transformed, each point goes where it goes.
	if (!project.isStraight) {
		return measure(pieces.map(p => { const xy = new Float64Array(2 * p.n); project.run(p.xy, p.n, 0, 0, xy); return { xy, n: p.n, pad: p.pad * project.scale }; }), params, [1, 0, 0, 1]);
	}
	const o = project.point(0, 0), x = project.point(1000, 0), y = project.point(0, 1000), size = Math.hypot(x.x - o.x, x.y - o.y) / 1000;
	const turn = [x.x - o.x, x.y - o.y, y.x - o.x, y.y - o.y].map(v => Math.round(v / size * 1e3) / 1e6) as unknown as Turn;
	const key = [...turn, params.angle, params.radial, params.lightX, params.lightY].join();
	if (k.key !== key) { k.key = key; k.light = measure(pieces, params, turn); }
	const { ax, ay, bx, by, r } = k.light;
	return { ax: o.x + ax * size, ay: o.y + ay * size, bx: o.x + bx * size, by: o.y + by * size, r: r && r * size };
}

/**
 * The same light seen from within a text, which is painted through a matrix (a point p of the text is at p.x·(a, b) + p.y·(c, d) +
 * (ox, oy)). Null when there is none: through a stretch, a round light would have to be oval.
 */
export function lightWithin({ ax, ay, bx, by, r }: Light, [a, b, c, d]: Turn, ox: number, oy: number): Light | null {
	if (r === undefined) {
		// What has to hold is how far along the line each point is, not where its ends fall.
		const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy, gx = (a * dx + b * dy) / long, gy = (c * dx + d * dy) / long, g = gx * gx + gy * gy;
		const from = ((ox - ax) * dx + (oy - ay) * dy) / long;
		return { ax: -from * gx / g, ay: -from * gy / g, bx: (1 - from) * gx / g, by: (1 - from) * gy / g };
	}
	const wide = Math.hypot(a, b), high = Math.hypot(c, d), det = a * d - b * c;
	if (Math.abs(wide - high) > wide * 1e-3 || Math.abs(a * c + b * d) > wide * wide * 1e-3) return null;
	const back = (x: number, y: number) => [(d * (x - ox) - c * (y - oy)) / det, (a * (y - oy) - b * (x - ox)) / det];
	const [px, py] = back(ax, ay), [qx, qy] = back(bx, by);
	return { ax: px, ay: py, bx: qx, by: qy, r: r / wide };
}

/**
 * The light of a shape of Dentro, over what is seen of it: canvas/seenLight.ts, in a file of its own. `layer`: all that is drawn in the
 * layer, where the shape is known by its name; the stroke under the pen, by PEN. `moved`: what is being done to the layer. Null where
 * nothing of it is seen, or before that file arrives: then, the light of always.
 */
export type SeenLight = (layer: readonly Shape[], shape: Shape, grad: LayerGradParams | undefined, project: LayerProjector, dx: number, dy: number, moved?: (s: Shape) => Shape) => Light | null;
export const seenLight: { of: SeenLight | null } = { of: null };

/** Directions in which a stroke that grows is measured, for its light not to need its points again: the first, the gradient's own. */
const WAYS = 32;
export const waysOf = (angle: number): Float64Array => Float64Array.from({ length: 2 * WAYS }, (_, i) => {
	const a = angle * Math.PI / 180 + (i >> 1) * 2 * Math.PI / WAYS;
	return i & 1 ? Math.sin(a) : Math.cos(a);
});

/** The light of a stroke by its box and, behind it, how far it goes in each direction. `pad`: how much ink there is around its points. */
export function lightOfGrowing([minX, minY, maxX, maxY, ...far]: readonly number[], ways: Float64Array, params: LayerGradParams, pad: number): Light {
	const { whole } = params, more = whole ? pad : 0;
	if (whole && !params.radial) return lineOf(ways[0], ways[1], -far[WAYS / 2] - more, far[0] + more);
	return overBox(minX, maxX, minY, maxY, params, (cx, cy) => Math.max(...far.map((f, i) => f - cx * ways[2 * i] - cy * ways[2 * i + 1])) + more);
}
