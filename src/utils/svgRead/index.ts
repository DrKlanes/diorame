// An SVG file as Blobs, layer by layer: the text in, plain numbers out. No DOM, so it runs in the worker
// (workers/svgRead.worker.ts), on the main thread if there is none, and in Node for the tests.
// Everything or nothing: what does not fit is told, never cut.
import { NODE_NUMBERS_ALWAYS, NODE_NUMBERS_PER_POINT, SHAPE_WEIGHT } from '../../constants/svgImport';
import { intoLayers } from './layers';
import { tracer } from './nodes';
import { outerFirst, outlinePoints } from './outline';
import type { Curve } from './pathData';
import { boxOf, type Box, type Piece } from './regions';
import { FLAT_TOL, Reader, SvgTooHeavyError, type Painted, type SvgLost } from './walk';
import { parseXml } from './xml';

export type { SvgLost } from './walk';

/** One Blob: `xy` is x0, y0, x1, y1… around the centre of the drawing; `kin` is shared by those that move together in the
 *  Wiggle (kin.ts). `curves`: the path it was in the file, in the same place, when it is still that one. */
export type SvgBlob = { color: string; kin: number; xy: Float64Array; curves?: Curve[] };
export type SvgOutcome =
	| { kind: 'ok'; layers: SvgBlob[][]; lost: SvgLost }
	/** More layers than `most`; it does fit whole on one (`oneLayer`). */
	| { kind: 'tooMany'; count: number }
	| { kind: 'tooHeavy' }
	| { kind: 'empty'; lost: SvgLost }
	| { kind: 'read' };

export type SvgOptions = {
	/** Long side the drawing gets, in units of Diorame. */
	side: number;
	/** Weight it may have (constants/svgImport.ts). */
	budget: number;
	/** Layers free in the drawing. */
	most: number;
	/** Everything on one layer, whatever its groups. */
	oneLayer?: boolean;
};

/** How far the soft curve may stray from the outline, finest first: the last one is still under a pixel on screen. */
const FITS = [0.05, 0.1, 0.17, 0.25] as const;

export const inkBox = (items: readonly Painted[]): Box => items.reduce<Box>((b, i) => [Math.min(b[0], i.box[0]), Math.min(b[1], i.box[1]), Math.max(b[2], i.box[2]), Math.max(b[3], i.box[3])], [Infinity, Infinity, -Infinity, -Infinity]);
const sideOf = (b: Box) => Math.max(b[2] - b[0], b[3] - b[1]);

/** Reads it at the size it will have: its precision depends on it, and the size on how much of the page is drawn. */
export function readToSize(reader: Reader, side: number): { items: Painted[]; scale: number } {
	const win = reader.window();
	let scale = win ? side / Math.max(win.box.w, win.box.h) : 1;
	for (let round = 0; ; round++) {
		const items = reader.read(scale);
		const long = items.length ? sideOf(inkBox(items)) : 0;
		if (!(long > 0)) return { items: [], scale: 1 };
		const k = side / long;
		if (round === 3 || (k > 0.8 && k < 1.25)) return { items, scale: k };
		scale *= k;
	}
}

/** What is smaller than the tolerance in both directions cannot be seen. */
const seenOf = (piece: Piece, tol: number, scale: number): Piece => outerFirst(piece.filter(p => sideOf(boxOf([p])) * scale > tol * 2));

function pointsOf(seen: Piece, tol: number, scale: number, place: (v: number[]) => number[]): Float64Array {
	const points = outlinePoints(seen.map(place), FLAT_TOL * scale, tol);
	const xy = new Float64Array(points.length * 2);
	points.forEach((p, i) => { xy[i * 2] = p.x; xy[i * 2 + 1] = p.y; });
	return xy;
}

/** Next to each Blob, the curves it comes from. If all of them weigh too much, those with the most nodes go without. */
function keepCurves(drawn: readonly { blob: SvgBlob; seen: Piece; item: Painted }[], place: (v: number[]) => number[]) {
	const traces = new Map<Painted, ReturnType<typeof tracer>>();
	for (const { blob, seen, item } of drawn) {
		if (!item.from.length) continue;
		if (!traces.has(item)) traces.set(item, tracer(item.from));
		const curves = traces.get(item)!(seen);
		if (curves) blob.curves = curves.map(c => ({ ...c, xy: place(c.xy) }));
	}
	const numbers = ({ curves }: SvgBlob) => curves?.reduce((n, c) => n + c.xy.length, 0) ?? 0;
	const most = Math.max(NODE_NUMBERS_ALWAYS, NODE_NUMBERS_PER_POINT * drawn.reduce((n, d) => n + d.blob.xy.length / 2, 0));
	let total = drawn.reduce((n, d) => n + numbers(d.blob), 0);
	if (total <= most) return;
	for (const { blob } of [...drawn].sort((a, b) => numbers(b.blob) - numbers(a.blob))) {
		if (total <= most) return;
		total -= numbers(blob);
		delete blob.curves;
	}
}

export function readSvg(text: string, options: SvgOptions): SvgOutcome {
	try {
		const root = parseXml(text);
		if (root.name !== 'svg') return { kind: 'read' };
		// Every piece weighs as a shape: a halftone in one path may only fit with its dots by the handful.
		return fit(new Reader(root), options) ?? fit(new Reader(root, true), options) ?? { kind: 'tooHeavy' };
	} catch (e) {
		return { kind: e instanceof SvgTooHeavyError ? 'tooHeavy' : 'read' };
	}
}

/** Null: it weighs more than it may. */
function fit(reader: Reader, { side, budget, most, oneLayer }: SvgOptions): SvgOutcome | null {
	const { items, scale } = readToSize(reader, side);
	if (!items.length) return { kind: 'empty', lost: reader.lost };
	const split = oneLayer ? [items] : intoLayers(items, reader.thin, most);
	const tooMany = split.length > most && !oneLayer;
	// `items` go in the order they are painted. Weighed as one layer, so that it is offered only if it fits.
	const groups = tooMany ? [items] : split;
	const pieces = items.reduce((n, i) => n + i.pieces.length, 0);
	// Not even with a handful of points each.
	if (pieces * (SHAPE_WEIGHT + 6) > budget * 1.5) return null;
	const box = inkBox(items), cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
	const place = (xy: number[]) => xy.map((v, i) => (v - (i % 2 ? cy : cx)) * scale);
	for (const tol of FITS) {
		let weight = 0;
		const layers: SvgBlob[][] = [], drawn: { blob: SvgBlob; seen: Piece; item: Painted }[] = [];
		for (const group of groups) {
			const blobs: SvgBlob[] = [];
			for (const item of group) {
				for (const [i, piece] of item.pieces.entries()) {
					const seen = weight > budget ? [] : seenOf(piece, tol, scale);
					if (!seen.length) continue;
					const blob: SvgBlob = { color: item.color, kin: item.kin[i], xy: pointsOf(seen, tol, scale, place) };
					weight += blob.xy.length / 2 + SHAPE_WEIGHT;
					blobs.push(blob);
					drawn.push({ blob, seen, item });
				}
			}
			if (blobs.length) layers.push(blobs);
		}
		if (!layers.length) return { kind: 'empty', lost: reader.lost };
		if (weight > budget) continue;
		if (tooMany) return { kind: 'tooMany', count: split.length };
		keepCurves(drawn, place);
		return { kind: 'ok', layers, lost: reader.lost };
	}
	return null;
}
