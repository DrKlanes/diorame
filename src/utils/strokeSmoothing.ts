// «Suavizado» of the Pincel (docs/suavizado-pincel.md): what the hand drew → the line the stroke is made of.
//
// The render loop (what is seen under the pen) and the release (what stays) ask this same file, so there is no jump between
// them. The smoothed line IS the stroke's `originalPoints`: nothing new travels in the .dior, and a drawing made before, or
// opened in an older version, is built again from its own points like always.
import type { AppState, BrushMode, Point } from '../types/strataTypes';
import { INK_EXTRA } from '../constants/brushSmoothing';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import { longCurve } from './longCurve';
import { isSmallStroke, lengthOf } from './smallStroke';
import { inkCentreLine, inkSeedFor, inkSegment } from './strokeGenerators';

/** How a stroke of the Pincel is smoothed. */
export type BrushSmoothing = {
	/** CSS px of the screen in one unit of the layer. */
	pxPerWorld: number;
	/** The strength of Ink's extra (constants/brushSmoothing.ts). */
	inkExtra: number;
	/** The points are a recognized shape (QuickShape), already clean, and this is what the hand drew before it: the shape stays as it is. */
	hand?: Point[] | null;
};

type ViewState = Pick<AppState, 'drawingZoom'> & { camera?: { z: number } };
type SmoothingState = ViewState & Pick<AppState, 'tool' | 'brushMode'> & { brushSmoothing?: AppState['brushSmoothing'] };

/** CSS px of the screen in one unit of a layer of Dibujar. */
export const pxPerWorldOf = (state: ViewState, layerZ: number): number => (state.drawingZoom || 1) * DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + layerZ - (state.camera?.z ?? 0));

/** Null with the switch of its mode off, and for every other tool: the stroke is then made as it always was. */
export const brushSmoothingFor = (state: SmoothingState, layerZ: number, hand?: Point[] | null): BrushSmoothing | null =>
	state.tool === 'brush' && state.brushSmoothing?.[state.brushMode]
		? { pxPerWorld: pxPerWorldOf(state, layerZ), inkExtra: INK_EXTRA, hand }
		: null;

/** Between two samples, whatever they carry: the pressure is shared out, the rest is the first one's. */
const between = (a: Point, b: Point, t: number, x: number, y: number): Point =>
	({ ...a, x, y, ...(a.pressure !== undefined && b.pressure !== undefined ? { pressure: a.pressure + (b.pressure - a.pressure) * t } : {}) });

/** Points of Fluido between two samples, at most: enough for the fastest flick to be a curve. */
const FLUID_SPLIT = 8;

/** Ink's centre line, as it is under its thick and thin and its wobble. */
function light(points: Point[], mode: BrushMode, thickness: number): Point[] {
	const at: number[] = [], line = inkCentreLine(points, thickness, at), last = points.length - 1;
	const pointAt = (i: number, x: number, y: number) => {
		const s = Math.min(last - 1, Math.floor(at[i]));
		return between(points[s], points[s + 1], at[i] - s, x, y);
	};
	if (mode !== 'tapered') return line.map((p, i) => pointAt(i, p.x, p.y));
	// Fluido gives its thickness out by point, so every span gets as many as the others: its belly stays where it falls
	// without the smoothing, on the same line.
	const starts: number[] = [];
	at.forEach((v, i) => { if (Number.isInteger(v)) starts.push(i); });
	let split = 1;
	for (let s = 0; s < last; s++) split = Math.max(split, starts[s + 1] - starts[s]);
	split = Math.min(split, FLUID_SPLIT);
	const out: Point[] = [];
	for (let s = 0; s < last; s++) {
		for (let j = 0; j < split; j++) {
			const place = starts[s] + (starts[s + 1] - starts[s]) * j / split, i = Math.floor(place), t = place - i, a = line[i], b = line[i + 1];
			out.push(between(points[s], points[s + 1], j / split, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
		}
	}
	return [...out, { ...points[last] }];
}

/** The line a stroke is made of. A tap, a flick and a stroke shorter than it is wide are left as the hand made them. */
export function smoothSpine(points: Point[], mode: BrushMode, thickness: number, how: BrushSmoothing | null): Point[] {
	if (!how || how.hand || points.length < 4 || isSmallStroke(points, thickness)) return points;
	if (mode !== 'ink') return light(points, mode, thickness);
	// Just under Ink's own step, so that Ink puts nothing between: its grain stays with its point as the stroke grows.
	return longCurve(points, { reach: how.inkExtra / how.pxPerWorld, spacing: 0.95 * inkSegment(thickness), pxPerWorld: how.pxPerWorld, from: thickness });
}

/** Ink's wobble goes away as the stroke grows, and is gone when it is this many times longer than wide. */
const WOBBLE_GONE = 3;

/**
 * The grain of a stroke of Ink with its extra on. The wobble would hide the clean line it is for, so only the thick and thin
 * stay; a stroke as short as wide keeps it, because it does not change. The seed comes from the first two samples: one that
 * looked at the last would deal another thick and thin with every move of the pen. Null: the grain of always.
 * `mirrored`: for the other side of the symmetry, which has a grain of its own.
 */
export function smoothGrain(points: Point[], mode: BrushMode, thickness: number, how: BrushSmoothing | null, mirrored = false): { inkSeed: number; inkWobble?: number } | null {
	if (!how || mode !== 'ink' || points.length < 2) return null;
	const first = (how.hand ?? points).slice(0, 2);
	const inkSeed = inkSeedFor(mirrored ? first.map(p => ({ x: -p.x, y: p.y })) : first);
	const inkWobble = Math.min(1, Math.max(0, (WOBBLE_GONE - lengthOf(points) / thickness) / (WOBBLE_GONE - 1)));
	return inkWobble < 1 ? { inkSeed, inkWobble } : { inkSeed };
}
