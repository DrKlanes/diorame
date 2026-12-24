// «Tinta viva», the frame side (docs/tinta-viva.md): which instant a frame shows, which strokes are worth animating
// in it, and the work kept from one frame to the next. The arithmetic of a stroke is livingInk.ts.
import type { AppState, Point, Shape } from '../../../types/strataTypes';
import type { ExportFrame } from './renderContext';
import type { Projection } from './transformPoint';
import { inkBaseOf, inkHalfWidths, inkOutline, inkSpeed, INK_CAP, type InkBase } from './livingInk';

/** «Ritmo»: steps per second. 0 = continuous. */
export const INK_RATES: readonly number[] = [0, 12, 4];
export const INK_FORCE_MIN = 0.5;
export const INK_FORCE_MAX = 3.5;
/**
 * «Tamaño de la mancha», in the sample's scale: 1 is the length of the marks an Ink stroke is drawn with. The sample
 * stopped at 0.2; under it (Moisés, 24 Dec 2026) the marks are short enough to read as the rough edge of the stroke
 * as drawn. Near the bottom they are as short as the points of the axis are apart: they change shape more than they walk.
 */
export const INK_MARK_MIN = 0.05;
export const INK_MARK_MAX = 1.5;
/** A stroke thinner than `from` px on screen stays still; from `to` px on it moves in full. Gradual in between: see inkAmount. */
export const INK_THIN = { from: 2.5, to: 5 } as const;

export type InkFrame = {
	force: number;
	mark: number;
	/** Seconds the marks have walked, held to the step of the rhythm. */
	time: number;
	/** In a loop: the seconds of one turn (0 = no loop) and how far through it the frame is, eased (0–1). */
	turn: number;
	fade: number;
};

/**
 * The instant of «Tinta viva» for a frame. `seconds` is the frame's clock (accumulatedHandheldTimeRef: real seconds of
 * CINEMA live, the frame's own time in an export). An export of several frames closes on itself: through the turn the
 * marks fade into the same marks one turn back, so the frame after the last is the first, whatever the length and
 * with no mark repeated along the stroke. There the steps of the rhythm are fitted to a whole number per turn.
 */
export function inkFrameOf(state: AppState, seconds: number, exportFrame?: ExportFrame): InkFrame {
	const pp = state.postProcessing;
	const rate = INK_RATES.includes(pp.livingInkRate) ? pp.livingInkRate : 12;
	const force = Math.min(INK_FORCE_MAX, Math.max(INK_FORCE_MIN, pp.livingInk));
	const mark = Math.min(INK_MARK_MAX, Math.max(INK_MARK_MIN, pp.livingInkMark));
	if (!exportFrame || exportFrame.count < 2) {
		return { force, mark, time: rate ? Math.floor(seconds * rate + 1e-6) / rate : seconds, turn: 0, fade: 0 };
	}
	const turn = exportFrame.count / exportFrame.fps;
	const at = exportFrame.index / exportFrame.fps;
	const steps = rate ? Math.max(1, Math.round(turn * rate)) : 0;
	const held = steps ? Math.floor(at * steps / turn + 1e-6) * turn / steps : at;
	const k = held / turn;
	return { force, mark, time: seconds - (at - held), turn, fade: k * k * (3 - 2 * k) };
}

/**
 * How much of the strength a stroke takes for its thickness on screen (px): 0 still, 1 in full. The strength is what
 * fades, on the smooth outline: mixing with the stored outline would show its grain trembling as the stroke comes in.
 * So with the effect on every Ink stroke in frame is painted smooth, and a thin one with an even width.
 */
export function inkAmount(screenThickness: number): number {
	const k = (screenThickness - INK_THIN.from) / (INK_THIN.to - INK_THIN.from);
	if (k <= 0) return 0;
	if (k >= 1) return 1;
	return k * k * (3 - 2 * k);
}

type Entry = {
	line: Point[];
	base: InkBase | null;
	halfL: Float32Array;
	halfR: Float32Array;
	layer: number;
	time: number;
	force: number;
	mark: number;
	turn: number;
	fade: number;
};
const entries = new WeakMap<Shape, Entry>();
const NONE = new Float32Array(0);

// One outline at a time: painting is synchronous and one shape after another (as renderPathShape's own pool).
const pool: Point[] = [];
const outline: Point[] = [];
const corner: Projection = { x: 0, y: 0, scale: 0, opacity: 0 };

function inFrame(base: InkBase, projectInto: (x: number, y: number, out: Projection) => void, w: number, h: number): boolean {
	// The moving edge can reach a few thicknesses past the still outline; the lens bends straight edges.
	const pad = base.th * 2, slack = Math.max(w, h) * 0.1;
	let left = true, right = true, above = true, below = true;
	for (let i = 0; i < 4; i++) {
		projectInto(i & 1 ? base.maxX + pad : base.minX - pad, i & 2 ? base.maxY + pad : base.minY - pad, corner);
		if (corner.x >= -slack) left = false;
		if (corner.x <= w + slack) right = false;
		if (corner.y >= -slack) above = false;
		if (corner.y <= h + slack) below = false;
	}
	return !(left || right || above || below);
}

/**
 * The outline to paint an Ink stroke with in this frame, or null to paint it as always (not an Ink stroke, out of
 * frame). The array is reused: valid until the next call.
 *
 * @param thicknessScale  Screen px per unit of the stroke's points, on this layer
 * @param w, h            Size of the canvas `projectInto` projects to
 */
export function livingInkPoints(
	shape: Shape,
	frame: InkFrame,
	layerIndex: number,
	thicknessScale: number,
	projectInto: (x: number, y: number, out: Projection) => void,
	w: number,
	h: number,
): Point[] | null {
	let e = entries.get(shape);
	if (!e || e.line !== shape.originalPoints) {
		const base = inkBaseOf(shape);
		e = {
			line: shape.originalPoints!, base,
			halfL: base ? new Float32Array(base.m) : NONE, halfR: base ? new Float32Array(base.m) : NONE,
			layer: -1, time: 0, force: 0, mark: 0, turn: 0, fade: 0,
		};
		entries.set(shape, e);
	}
	const base = e.base;
	if (!base || !inFrame(base, projectInto, w, h)) return null;
	const force = frame.force * inkAmount(base.th * thicknessScale);

	if (e.layer !== layerIndex || e.time !== frame.time || e.force !== force || e.mark !== frame.mark || e.turn !== frame.turn || e.fade !== frame.fade) {
		const speed = inkSpeed(base, layerIndex);
		inkHalfWidths(base, speed * frame.time, speed * frame.turn, force, frame.mark, frame.fade, e.halfL, e.halfR);
		e.layer = layerIndex; e.time = frame.time; e.force = force; e.mark = frame.mark; e.turn = frame.turn; e.fade = frame.fade;
	}
	const n = 2 * INK_CAP + 2 * base.m;
	for (let i = pool.length; i < n; i++) pool.push({ x: 0, y: 0 });
	for (let i = 0; i < n; i++) outline[i] = pool[i];
	outline.length = n;
	inkOutline(base, e.halfL, e.halfR, outline);
	return outline;
}
