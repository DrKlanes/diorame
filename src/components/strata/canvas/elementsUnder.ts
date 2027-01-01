// Which elements of a layer are under the Eraser that takes them whole: a stroke, a blob or a text, by what one sees of them. Only a
// patch of the layer around the hand is painted, by the painters of the render (canvas/layerInk.ts) and with each element in a colour of
// its own: what is read back says whose each pixel is. So what an eraser took is not there, what is on top is what counts, and the
// groups, Dentro and Detrás need nothing here. A picture keeps its colours, that are nobody's: it covers, and it is never taken.
import type { Shape } from '../../../types/strataTypes';
import { layerIndexOf } from '../../../utils/layerDepth';
import type { Mirror } from '../../../utils/symmetryAxis';
import { MIN_ALPHA, paintLayerInk, type InkLook } from './layerInk';
import { outlineOf } from './outline';

type P = { x: number; y: number };

/** Px of the patch for each one of the screen: with them, a line of half a px has pixels that are all its own. */
const SHARP = 4;
/** The longest stretch looked at in one patch (screen px). Of a longer one, aslant, nearly all would be empty. */
const STRETCH = 48;
/** How far from the edge between two elements, which is of neither, one of them is still right there (px of the patch). */
const EDGE = 3;
/** With something else right there, the margin for the thin lines over it or beside it: this much of the one there is on paper. */
const OVER = .5;
/** How far the other half of an element may be from where the mirror says (units of the layer): a file rounds them. */
const TWIN = .5;

/** With every shape in a colour of its own, a gradient would mix them. */
export const FLAT: InkLook = { layerRenderModes: {}, layerGradParams: {} };
const NOBODY = 0, OTHER = -1;

const isElement = (s: Shape) => !s.isEraser && s.type !== 'image' && s.points.length > 0;
/** A line or some letters: what one may mean and miss by a little. */
const isThin = (s: Shape) => !!s.originalPoints || s.type === 'text';
/** A colour of its own for each one, far from the others': the mixture of two at an edge is nobody's. */
const tint = (i: number) => Math.imul(i + 1, 0x9E3779B1) >>> 8;
export const tinted = (i: number): string => `#${tint(i).toString(16).padStart(6, '0')}`;
/** As it comes back from the canvas, which has the red first. */
export const tintRead = (i: number): number => asRead(tint(i));
const asRead = (rgb: number) => (0xff000000 | (rgb & 255) << 16 | (rgb & 0xff00) | rgb >> 16) >>> 0;

const discs = new Map<number, Int16Array>();
/** Every step (dx, dy) to a pixel no further than `r`, the nearest first. */
function disc(r: number): Int16Array {
	let steps = discs.get(r);
	if (!steps) {
		const all: [number, number][] = [];
		for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) all.push([x, y]);
		steps = Int16Array.from(all.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2).flat());
		discs.set(r, steps);
	}
	return steps;
}

let patch: CanvasRenderingContext2D | null = null;

/** The elements under a stretch the hand goes along, or under a point, as the layer was when this was made. */
export type ElementFinder = (from: P, to: P, reach: number) => Shape[];

/** `shapes`: those of the layer. `k`: px of the screen per unit of it. What is asked for goes in units of the layer, and `reach` in px. */
export function elementFinder(shapes: Shape[], look: InkLook, k: number): ElementFinder {
	const layer = layerIndexOf(shapes[0]?.zIndex ?? 0), scale = k * SHARP;
	const fades = look.layerRenderModes[layer] === 'grad' && look.layerGradParams[layer]?.gradType === 'fade';

	/** Who is at each pixel of a patch with the point (x, y) of the layer at its corner: NOBODY, OTHER or its place in `near`, from 1. */
	const ownersOf = (x: number, y: number, w: number, h: number): { near: Shape[]; owners: Int16Array } | null => {
		const right = x + w / scale, bottom = y + h / scale;
		const near = shapes.filter(s => {
			if (s.type === 'text') return true;
			const o = outlineOf(s.points), more = (s.brushThickness ?? 0) / 2;
			return o.maxX + more >= x && o.minX - more <= right && o.maxY + more >= y && o.minY - more <= bottom;
		});
		patch ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
		const g = patch;
		if (!g || !near.some(isElement)) return null;
		const paint = (of: Shape[], as: InkLook) => {
			// Also clears it, and whatever a painter left set.
			g.canvas.width = w; g.canvas.height = h;
			paintLayerInk(g, of, as, x, y, scale);
			return new Uint32Array(g.getImageData(0, 0, w, h).data.buffer);
		};
		// A group is only painted apart when something in it reaches the others: it takes a canvas of its own.
		const isApart = near.some(s => s.group && (s.isEraser || s.isDrawInside || s.isDrawBehind));
		const read = paint(near.map((s, i) => ({ ...s, color: tinted(i), group: isApart ? s.group : undefined })), FLAT);
		const real = fades ? paint(shapes, look) : null;
		const of = new Map(near.map((s, i) => [tintRead(i), isElement(s) ? i + 1 : OTHER])), owners = new Int16Array(w * h);
		for (let i = 0, last = 0, who = NOBODY; i < read.length; i++) {
			const v = read[i];
			if (v !== last) { last = v; who = v >>> 24 < MIN_ALPHA ? NOBODY : of.get(v) ?? OTHER; }
			owners[i] = real && real[i] >>> 24 < MIN_ALPHA ? NOBODY : who;
		}
		return { near, owners };
	};

	return (from, to, reach) => {
		const found = new Set<Shape>(), margin = Math.ceil(reach * SHARP), long = Math.hypot(to.x - from.x, to.y - from.y) * k;
		const stretches = Math.max(1, Math.ceil(long / STRETCH)), at = (t: number) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
		for (let i = 0; i < stretches; i++) {
			const a = at(i / stretches), b = at((i + 1) / stretches), pad = margin + EDGE + 1;
			const x = Math.min(a.x, b.x) - pad / scale, y = Math.min(a.y, b.y) - pad / scale;
			const w = Math.ceil(Math.abs(b.x - a.x) * scale) + 2 * pad, h = Math.ceil(Math.abs(b.y - a.y) * scale) + 2 * pad;
			const seen = ownersOf(x, y, w, h);
			if (!seen) continue;
			const { near, owners } = seen;
			/** The nearest one within `r` of a pixel, of those that will do. */
			const nearest = (px: number, py: number, r: number, will: (s: Shape) => boolean): Shape | null => {
				const steps = disc(r);
				for (let n = 0; n < steps.length; n += 2) {
					const qx = px + steps[n], qy = py + steps[n + 1], who = qx < 0 || qy < 0 || qx >= w || qy >= h ? NOBODY : owners[qy * w + qx];
					if (who > 0 && will(near[who - 1])) return near[who - 1];
				}
				return null;
			};
			const steps = Math.ceil(long / stretches);
			for (let n = Math.min(1, steps); n <= steps; n++) {
				const t = steps ? n / steps : 0, px = Math.floor((a.x + (b.x - a.x) * t - x) * scale), py = Math.floor((a.y + (b.y - a.y) * t - y) * scale);
				const who = owners[py * w + px], here = who === NOBODY ? null : nearest(px, py, EDGE, isElement);
				const it = here && isThin(here) ? here : who === NOBODY ? nearest(px, py, margin, isElement) : nearest(px, py, Math.ceil(margin * OVER), isThin) ?? here;
				if (it) found.add(it);
			}
		}
		return [...found];
	};
}

/** The other half of an element drawn with the symmetry, if it is where the mirror says. */
export function twinOf(shape: Shape, shapes: Shape[], mirror: Mirror): Shape | undefined {
	const lineOf = (s: Shape) => s.originalPoints ?? s.points, line = lineOf(shape);
	if (shape.type === 'text') return undefined;
	return shapes.find(s => s !== shape && isElement(s) && s.type !== 'text' && !s.originalPoints === !shape.originalPoints && lineOf(s).length === line.length
		&& lineOf(s).every((p, i) => { const q = mirror.point(line[i]); return Math.abs(p.x - q.x) <= TWIN && Math.abs(p.y - q.y) <= TWIN; }));
}
