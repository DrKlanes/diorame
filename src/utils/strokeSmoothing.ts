// The line of a stroke of the Pincel (docs/suavizado-pincel.md): what the hand drew → the line the stroke is made of. Uniforme and
// Fluido are always drawn on Ink's own light line; the switch «Suavizado» makes it, in every mode, one long clean curve.
//
// The render loop (what is seen under the pen) and the release (what stays) ask this same file, so there is no jump between
// them. The line IS the stroke's `originalPoints`: nothing new travels in the .dior, and a drawing made before, or opened in
// an older version, is built again from its own points like always.
import type { Mirror } from './symmetryAxis';
import type { AppState, BrushMode, Point } from '../types/strataTypes';
import { SMOOTHING } from '../constants/brushSmoothing';
import { DRAW_FOCAL_LENGTH } from '../constants/renderConstants';
import { penOf } from './eraserStroke';
import { isTablet } from './isTablet';
import { NEW_INTERFACE } from './newInterface';
import { roundCorners } from './roundCorners';
import { fullReachFrom, longCurve, type Curve } from './longCurve';
import { isSmallStroke } from './smallStroke';
import { inkCentreLine, inkSeedFor, inkSegment } from './strokeGenerators';

export type BrushSmoothing = {
	/** CSS px of the screen in one unit of the layer. */
	pxPerWorld: number;
	/** How far «Suavizado» reaches, in those px (constants/brushSmoothing.ts). 0: the switch is off. */
	reachPx: number;
	/** The points are a recognized shape (QuickShape), already clean, and this is what the hand drew before it: of it, only the corners are smoothed. */
	hand?: Point[] | null;
};

type ViewState = Pick<AppState, 'drawingZoom'> & { camera?: { z: number } };
type SmoothingState = ViewState & Pick<AppState, 'tool' | 'brushMode'> & { brushSmoothing?: AppState['brushSmoothing']; eraser?: AppState['eraser'] };

/** CSS px of the screen in one unit of a layer of Dibujar. */
export const pxPerWorldOf = (state: ViewState, layerZ: number): number => (state.drawingZoom || 1) * DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + layerZ - (state.camera?.z ?? 0));

/** How far «Suavizado» reaches in a line mode on this device, in CSS px. */
export const smoothingReach = (mode: BrushMode): number => SMOOTHING[isTablet() ? 'tablet' : 'computer'][mode];

/**
 * Null for every tool but the Pincel and the Eraser that works with a stroke. Also for a state that knows nothing of these switches, which only the frozen references of the
 * tests have: the stroke is then the hand's, as it was when they were written.
 */
export const brushSmoothingFor = (state: SmoothingState, layerZ: number, hand?: Point[] | null): BrushSmoothing | null => {
	const { tool, brushMode, brushSmoothing } = penOf(state);
	return tool === 'brush' && brushSmoothing
		? { pxPerWorld: pxPerWorldOf(state, layerZ), reachPx: brushSmoothing[brushMode] ? smoothingReach(brushMode) : 0, hand }
		: null;
};

/** Points of Fluido between two samples, at most: enough for the fastest flick to be a curve. */
const FLUID_SPLIT = 8;
const fluidSplit = (widest: number, thickness: number) => Math.max(1, Math.min(FLUID_SPLIT, Math.ceil(widest / inkSegment(thickness))));

const far = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/** Where along the samples, from one to another, the stroke has its points. `widest`: the longest way between two samples of the stroke. */
function places(points: Point[], from: number, to: number, mode: BrushMode, thickness: number, widest: number): number[] {
	const step = inkSegment(thickness), out: number[] = [];
	// Ink's grain is dealt point by point: with as many as it has without «Suavizado», its finish is the same. Just under its own
	// step, so that it hardly puts any of its own between them and the grain stays with its point as the stroke grows.
	// Fluido gives its thickness out by point: every span gets as many as the others, or its belly would move.
	const even = fluidSplit(widest, thickness);
	for (let i = from; i < to; i++) {
		const split = mode === 'tapered' ? even : Math.max(1, Math.ceil(far(points[i], points[i + 1]) / (0.95 * step)));
		for (let j = 0; j < split; j++) out.push(i + j / split);
	}
	return out;
}

/** The points of a curve at those places, with what the samples carry: the pressure is shared out, the rest is the sample's before. */
function along(points: Point[], { line, at }: Curve, wanted: number[]): Point[] {
	const last = points.length - 1;
	let k = 0;
	return wanted.map((place): Point => {
		if (place === 0 || place === last) return { ...points[place] };
		while (k < line.length - 2 && at[k + 1] <= place) k++;
		const t = Math.min(1, Math.max(0, (place - at[k]) / (at[k + 1] - at[k] || 1))), p = line[k], q = line[k + 1];
		const s = Math.min(last - 1, Math.floor(place)), a = points[s], b = points[s + 1];
		const pressure = a.pressure !== undefined && b.pressure !== undefined ? { pressure: a.pressure + (b.pressure - a.pressure) * (place - s) } : {};
		return { ...a, x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, ...pressure };
	});
}

/**
 * A long stroke is made piece by piece, every piece from its own samples and those around it. What lies farther no longer moves
 * it (every reach away it counts 40 % less), so the pieces meet, and a stroke under the pen only has its tip to make again.
 * In reaches: how long a piece is, and what is looked at on each side of it. And in samples, at least.
 */
const PIECE = 12, AROUND = 18, PIECE_SAMPLES = 8, AROUND_SAMPLES = 6;

/** A recognized shape with Suavizado: the inner edge of the stroke is what gets the reach, however thick it is. */
export const roundShape = (points: Point[], reach: number, thickness: number): Point[] => roundCorners(points, reach + thickness / 2);

export type GrowingLine = {
	line: Point[];
	/** Of its points, the first ones that will not change however the stroke goes on. */
	settled: number;
	/** What is needed to go on: the length up to each sample, the longest way between two, and the sample the next piece begins at. */
	arc: number[];
	widest: number;
	next: number;
};

/** The line a stroke is made of. `was`: what this gave for the same stroke with fewer samples; its `line` is written over. */
export function growLine(points: Point[], mode: BrushMode, thickness: number, how: BrushSmoothing | null, was?: GrowingLine | null): GrowingLine {
	const asDrawn = (settled: number): GrowingLine => ({ line: points, settled, arc: [], widest: 0, next: 0 });
	// A tap, a flick and a stroke shorter than it is wide are left as the hand made them.
	if (!how || (how.hand && !NEW_INTERFACE) || points.length < 4 || isSmallStroke(points, thickness)) return asDrawn(0);
	const isOn = how.reachPx > 0, reach = how.reachPx / how.pxPerWorld, last = points.length - 1;
	if (how.hand) return { ...asDrawn(0), line: isOn ? roundShape(points, reach, thickness) : points };
	if (!isOn && (mode === 'ink' || mode === 'cleanInk')) return asDrawn(points.length);

	const arc = was?.arc.length ? was.arc : [0];
	let widest = was?.widest ?? 0;
	for (let i = arc.length; i <= last; i++) {
		const d = far(points[i - 1], points[i]);
		arc.push(arc[i - 1] + d);
		widest = Math.max(widest, d);
	}
	const isSame = !!was && was.next > 0 && (mode !== 'tapered' || fluidSplit(widest, thickness) === fluidSplit(was.widest, thickness));
	const line = isSame ? was.line : [];
	let next = isSame ? was.next : 0;
	if (isSame) line.length = was.settled;

	/** The samples at each side of one that are that far from it, in samples and in length. */
	const after = (i: number, length: number, samples: number) => { let j = i + samples; while (j <= last && arc[j] - arc[i] < length) j++; return j; };
	const before = (i: number, length: number, samples: number) => { let j = i - samples; while (j > 0 && arc[i] - arc[j] < length) j--; return Math.max(0, j); };
	const isWhole = isOn && arc[last] < fullReachFrom(reach, thickness);
	for (;;) {
		const end = after(next, PIECE * reach, PIECE_SAMPLES), seen = isWhole ? last + 1 : after(end, AROUND * reach, AROUND_SAMPLES);
		const isTip = seen > last, first = before(next, AROUND * reach, AROUND_SAMPLES), piece = first === 0 && isTip ? points : points.slice(first, isTip ? last + 1 : seen + 1);
		const at: number[] = [], from = next - first, to = (isTip ? last : end) - first;
		const curve: Curve = isOn ? longCurve(piece, { reach, pxPerWorld: how.pxPerWorld, from: isWhole ? thickness : -Infinity }) : { line: inkCentreLine(piece, thickness, at), at };
		const wanted = isOn || mode === 'tapered' ? places(piece, from, to, mode, thickness, widest) : at.filter(p => p >= from && p < to);
		if (isTip) wanted.push(to);
		const settled = line.length;
		for (const p of along(piece, curve, wanted)) line.push(p);
		if (isTip) return { line, settled, arc, widest, next };
		next = end;
	}
}

/** The line of a finished stroke. */
export const smoothSpine = (points: Point[], mode: BrushMode, thickness: number, how: BrushSmoothing | null): Point[] => growLine(points, mode, thickness, how).line;

/**
 * The seed of a stroke of Ink, from its first two samples: one that looked at the last would deal another thick and thin with
 * every move of the pen. Null: the seed of always. `mirror`: for the other side of the symmetry, which has a grain of its own.
 */
export function strokeSeed(points: Point[], mode: BrushMode, how: BrushSmoothing | null, mirror: Mirror | null = null): { inkSeed: number } | null {
	if (!how || (mode !== 'ink' && mode !== 'cleanInk') || points.length < 2) return null;
	const first = (how.hand ?? points).slice(0, 2);
	return { inkSeed: inkSeedFor(mirror ? first.map(mirror.point) : first) };
}
