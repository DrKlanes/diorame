// The paint of each piece of an SVG: its plain colour or, in a layer with a gradient, the one Canvas gives it, as a gradient that
// Illustrator and Figma edit. The light is the painters' own (light.ts), and it is measured on the whole shape, never on what an
// eraser or a clip leaves of it: erasing a corner does not move where it shines.
import { GRADIENT_DEFAULTS } from '../../../constants/palette';
import { fluidDot } from '../../../utils/brushTap';
import { measureTextBlock } from '../../../utils/textMetrics';
import { textMatrix } from '../../../utils/textTransform';
import { projectorOf } from './layerProjector';
import { layerLight, lightWithin, overBox, seenLight, stopsOf, type Light, type Stop } from './light';
import { outlineOf } from './outline';
import { ScreenRun } from './screenRun';
import { insideStops, rgbOf } from './svgInside';
import type { GeometryPiece } from './svgGeometry';
import { runMatrix, type Matrix, type TextRun } from './svgText';
import type { AppState, LayerGradParams, Shape } from '../../../types/strataTypes';

/** The gradient of a layer; null when its colours are plain. */
export type GradientOf = (layer: number) => LayerGradParams | null;
export const gradientsOf = ({ layerRenderModes, layerGradParams }: Pick<AppState, 'layerRenderModes' | 'layerGradParams'>): GradientOf =>
	i => (layerRenderModes[i] === 'grad' ? layerGradParams[i] ?? GRADIENT_DEFAULTS : null);

/** A light in the drawing and, where no light would do as it is (a round one over a stretched text), what lays it there. */
type Laid = { light: Light; by?: Matrix };

const inverse = ([a, b, c, d, e, f]: Matrix): Matrix => {
	const k = a * d - b * c;
	return [d / k, -b / k, -c / k, a / k, (c * f - d * e) / k, (b * e - a * f) / k];
};
const times = ([a, b, c, d, e, f]: Matrix, [u, v, w, x, y, z]: Matrix): Matrix =>
	[a * u + c * v, b * u + d * v, a * w + c * x, b * w + d * x, a * y + c * z + e, b * y + d * z + f];

const lay = (light: Light, by: Matrix): Laid => {
	const [a, b, c, d, e, f] = inverse(by), plain = lightWithin(light, [a, b, c, d], e, f);
	return plain ? { light: plain } : { light, by };
};
/** The same, for live text: its gradient is read from within its own matrix. */
const layWithin = ({ light, by }: Laid, run: TextRun): Laid => {
	const out = inverse(runMatrix(run));
	return lay(light, by ? times(out, by) : out);
};

/** How far a point is from the light to the dark: 0 to 1. */
function along({ light: { ax, ay, bx, by: to, r }, by }: Laid, x: number, y: number): number {
	if (by) {
		const [a, b, c, d, e, f] = inverse(by);
		[x, y] = [a * x + c * y + e, b * x + d * y + f];
	}
	const dx = bx - ax, dy = to - ay, px = x - ax, py = y - ay, along = px * dx + py * dy, long = dx * dx + dy * dy;
	// Round: of the circles that go from the light to the edge, the one the point is on.
	const t = r === undefined ? along / long : (-along + Math.sqrt(along * along + (r * r - long) * (px * px + py * py))) / (r * r - long);
	return Math.min(1, Math.max(0, t));
}

const shown = (v: number, decimals: number) => String(+v.toFixed(decimals) || 0);
const attrs = (of: Record<string, number>, decimals = 2) => Object.entries(of).map(([name, v]) => ` ${name}="${shown(v, decimals)}"`).join('');

function written({ light: { ax, ay, bx, by: to, r }, by }: Laid, stops: readonly Stop[]): string {
	const name = r === undefined ? 'linearGradient' : 'radialGradient';
	const where = r === undefined ? attrs({ x1: ax, y1: ay, x2: bx, y2: to }) : attrs({ cx: bx, cy: to, r, fx: ax, fy: ay });
	const laid = by ? ` gradientTransform="matrix(${by.map((v, i) => shown(v, i < 4 ? 6 : 2)).join(' ')})"` : '';
	const inks = stops.map(({ at, color, alpha = 1 }) => `<stop offset="${shown(at, 4)}" stop-color="${color}"${alpha < 1 ? ` stop-opacity="${shown(alpha, 4)}"` : ''}/>`).join('');
	return `<${name} id="" gradientUnits="userSpaceOnUse"${where}${laid}>${inks}</${name}>`;
}

const run = new ScreenRun();

export type SvgPaints = {
	/** What fills each piece of a layer, or each run of live text of it. `shapes`: all that is drawn in the layer. `ox`, `oy` and
	 *  `scale` take its plane to the drawing. */
	ofLayer(pieces: readonly GeometryPiece[], shapes: Shape[], params: LayerGradParams | null, ox: number, oy: number, scale: number): (piece: GeometryPiece, run?: TextRun) => string;
	/** Every gradient in use, once each; nothing when there is none. */
	defs(): string;
};

export function svgPaints(): SvgPaints {
	const ids = new Map<string, string>();
	const idOf = (text: string) => {
		if (!ids.has(text)) ids.set(text, `gradient-${ids.size + 1}`);
		return ids.get(text)!;
	};

	return {
		defs: () => (ids.size ? `  <defs>\n${[...ids].map(([text, id]) => `    ${text.replace('id=""', `id="${id}"`)}\n`).join('')}  </defs>\n` : ''),
		ofLayer(pieces, shapes, params, ox, oy, scale) {
			if (!params) return piece => piece.color;
			const project = projectorOf((x, y, out) => { out.x = x * scale + ox; out.y = y * scale + oy; out.scale = scale; out.opacity = 1; });
			const whole = layerLight(shapes, params, project), fades = params.gradType === 'fade';

			const lit = new Map<Shape, Laid | null>();
			/** The light of a shape; null for a tap with a light of its own, which is a dot of plain colour. */
			const lightOf = (s: Shape): Laid | null => {
				let laid = lit.get(s);
				if (laid !== undefined) return laid;
				if (whole) laid = { light: whole };
				else if (s.type === 'text') {
					const { x0, x1, y0, y1 } = measureTextBlock(s).block, [a, b, c, d] = textMatrix(s), o = project.point(s.points[0].x, s.points[0].y);
					laid = lay(overBox(x0, x1, y0, y1, params), [a * scale, b * scale, c * scale, d * scale, o.x, o.y]);
				} else if (fluidDot(s)) laid = null;
				else {
					const seen = s.seenLight && seenLight.of?.(shapes, s, params, project, 0, 0), line = outlineOf(s.brushMode === 'uniform' && s.originalPoints?.length ? s.originalPoints : s.points);
					if (!seen) project.run(line.xy, line.n, 0, 0, run.resize(line.n));
					laid = { light: seen || run.light(params) };
				}
				if (laid && !Object.values(laid.light).concat(laid.by ?? []).every(v => v === undefined || Number.isFinite(v))) laid = null;
				lit.set(s, laid);
				return laid;
			};

			const alphaAt = (s: Shape, x: number, y: number) => {
				const laid = lightOf(s);
				return laid ? solid(along(laid, x, y)) : 1;
			};
			/** In a gradient that fades: how solid the ink is, from its light to its dark. */
			const solid = (at: number) => 1 - (1 - stopsOf('#000000', params)[1].alpha!) * at;
			const paths = new Map<string, Path2D>();
			const pathOf = (d: string) => {
				if (!paths.has(d)) paths.set(d, new Path2D(d));
				return paths.get(d)!;
			};
			const faded = new Map<Shape, Stop[]>();
			const stopsInside = (s: Shape, laid: Laid): Stop[] => {
				let stops = faded.get(s);
				if (stops) return stops;
				const own = pieces.flatMap(({ from, d, under }) => {
					if (from !== s || !d || !under) return [];
					const { box, below } = under();
					return [{ path: pathOf(d), box, below: below.map(b => ({ path: pathOf(b.d), box: b.box, rgb: rgbOf(b.from.color), isInside: b.isInside, alphaAt: (x: number, y: number) => alphaAt(b.from, x, y) })) }];
				});
				stops = insideStops(own, s.color, (x, y) => along(laid, x, y), solid) ?? stopsOf(s.color, params);
				faded.set(s, stops);
				return stops;
			};

			return (piece, run) => {
				const laid = lightOf(piece.from);
				if (!laid) return piece.color;
				const stops = fades && piece.under ? stopsInside(piece.from, laid) : stopsOf(piece.color, params);
				return `url(#${idOf(written(run ? layWithin(laid, run) : laid, stops))})`;
			};
		},
	};
}
