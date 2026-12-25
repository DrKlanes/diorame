// The line of a stroke of the Pincel (docs/suavizado-pincel.md): what the hand drew → the line the stroke is made of. Uniforme and
// Fluido are always drawn on Ink's own light line; the switch «Suavizado» makes it, in every mode, one long clean curve.
//
// The render loop (what is seen under the pen) and the release (what stays) ask this same file, so there is no jump between
// them. The line IS the stroke's `originalPoints`: nothing new travels in the .dior, and a drawing made before, or opened in
// an older version, is built again from its own points like always.
import type { AppState, BrushMode, Point } from '../types/strataTypes';
import { SMOOTHING } from '../constants/brushSmoothing';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import { longCurve, type Curve } from './longCurve';
import { isSmallStroke } from './smallStroke';
import { inkCentreLine, inkSeedFor, inkSegment } from './strokeGenerators';

export type BrushSmoothing = {
	/** CSS px of the screen in one unit of the layer. */
	pxPerWorld: number;
	/** How far «Suavizado» reaches, in those px (constants/brushSmoothing.ts). 0: the switch is off. */
	reachPx: number;
	/** The points are a recognized shape (QuickShape), already clean, and this is what the hand drew before it: the shape stays as it is. */
	hand?: Point[] | null;
};

type ViewState = Pick<AppState, 'drawingZoom'> & { camera?: { z: number } };
type SmoothingState = ViewState & Pick<AppState, 'tool' | 'brushMode'> & { brushSmoothing?: AppState['brushSmoothing'] };

/** CSS px of the screen in one unit of a layer of Dibujar. */
export const pxPerWorldOf = (state: ViewState, layerZ: number): number => (state.drawingZoom || 1) * DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + layerZ - (state.camera?.z ?? 0));

/**
 * Null for every other tool. Also for a state that knows nothing of these switches, which only the frozen references of the
 * tests have: the stroke is then the hand's, as it was when they were written.
 */
export const brushSmoothingFor = (state: SmoothingState, layerZ: number, hand?: Point[] | null): BrushSmoothing | null =>
	state.tool === 'brush' && state.brushSmoothing
		? { pxPerWorld: pxPerWorldOf(state, layerZ), reachPx: state.brushSmoothing[state.brushMode] ? SMOOTHING : 0, hand }
		: null;

/** Points of Fluido between two samples, at most: enough for the fastest flick to be a curve. */
const FLUID_SPLIT = 8;

/** Where along the samples the stroke has its points. */
function places(points: Point[], mode: BrushMode, thickness: number): number[] {
	const last = points.length - 1, step = inkSegment(thickness), spans = Array.from({ length: last }, (_, i) => Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y));
	// Ink's grain is dealt point by point: with as many as it has without «Suavizado», its finish is the same. Just under its own
	// step, so that it hardly puts any of its own between them and the grain stays with its point as the stroke grows.
	// Fluido gives its thickness out by point: every span gets as many as the others, or its belly would move.
	const even = Math.min(FLUID_SPLIT, Math.ceil(spans.reduce((most, d) => Math.max(most, d), 0) / step));
	return [...spans.flatMap((d, i) => {
		const split = Math.max(1, mode === 'tapered' ? even : Math.ceil(d / (0.95 * step)));
		return Array.from({ length: split }, (_, j) => i + j / split);
	}), last];
}

/** The points of a curve at those places, with what the samples carry: the pressure is shared out, the rest is the sample's before. */
function along(points: Point[], { line, at }: Curve, wanted: number[]): Point[] {
	const last = points.length - 1;
	let k = 0;
	const out = wanted.map((place): Point => {
		while (k < line.length - 2 && at[k + 1] <= place) k++;
		const t = Math.min(1, Math.max(0, (place - at[k]) / (at[k + 1] - at[k] || 1))), p = line[k], q = line[k + 1];
		const s = Math.min(last - 1, Math.floor(place)), a = points[s], b = points[s + 1];
		const pressure = a.pressure !== undefined && b.pressure !== undefined ? { pressure: a.pressure + (b.pressure - a.pressure) * (place - s) } : {};
		return { ...a, x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, ...pressure };
	});
	out[0] = { ...points[0] };
	out[out.length - 1] = { ...points[last] };
	return out;
}

/** The line a stroke is made of. A tap, a flick and a stroke shorter than it is wide are left as the hand made them. */
export function smoothSpine(points: Point[], mode: BrushMode, thickness: number, how: BrushSmoothing | null): Point[] {
	if (!how || how.hand || points.length < 4 || isSmallStroke(points, thickness)) return points;
	if (how.reachPx > 0) {
		return along(points, longCurve(points, { reach: how.reachPx / how.pxPerWorld, pxPerWorld: how.pxPerWorld, from: thickness }), places(points, mode, thickness));
	}
	if (mode === 'ink' || mode === 'cleanInk') return points;
	const at: number[] = [], line = inkCentreLine(points, thickness, at);
	return along(points, { line, at }, mode === 'tapered' ? places(points, mode, thickness) : at);
}

/**
 * The seed of a stroke of Ink, from its first two samples: one that looked at the last would deal another thick and thin with
 * every move of the pen. Null: the seed of always. `mirrored`: for the other side of the symmetry, which has a grain of its own.
 */
export function strokeSeed(points: Point[], mode: BrushMode, how: BrushSmoothing | null, mirrored = false): { inkSeed: number } | null {
	if (!how || (mode !== 'ink' && mode !== 'cleanInk') || points.length < 2) return null;
	const first = (how.hand ?? points).slice(0, 2);
	return { inkSeed: inkSeedFor(mirrored ? first.map(p => ({ x: -p.x, y: p.y })) : first) };
}
