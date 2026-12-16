// The diorama viewer's light depth of field (v3.31.35): where the focus is and how soft each layer is drawn. The blur
// itself is made once per layer (viewer/viewerDofBake.ts); a frame only mixes the sharp bitmap and the soft one.
// Pure: numbers in, numbers out.
import { dofSweepAt } from '../components/strata/canvas/dofSweep';

/** Seconds the focus takes from one layer to the next (CINEMA's «Barrido» default). */
export const VIEWER_DOF_HOLD = 3;
/** The blur of a layer fully out of focus, as a share of the screen's short side (device px). */
export const VIEWER_DOF_BLUR = 0.005;
// A layer this close to the focus (in layers) is drawn sharp; this far, fully soft. In between, a smooth mix: the
// neighbours of the layer in focus are only a little soft, so the scene is never all blurred alike.
const SHARP_WITHIN = 0.25, SOFT_FROM = 2.5;

/**
 * The focus at `seconds`, as a position among the layers counted from the front (0 = the front one, fractions = between
 * two): CINEMA's rack focus (dofSweep.ts), front to back and back, slowing down on each stop. `stops`: the positions it
 * visits, front first — the layers that are not pinned: with the focus on a pinned backdrop the whole scene would be
 * out of focus for seconds.
 */
export function viewerDofFocus(seconds: number, stops: readonly number[]): number {
	const at = dofSweepAt(seconds / VIEWER_DOF_HOLD, stops);
	return at ? at.from + (at.to - at.from) * at.k : 0;
}

/** How soft a layer at `position` is drawn with the focus at `focus`: 0 = sharp … 1 = the soft bitmap alone. */
export function viewerDofAmount(position: number, focus: number): number {
	const t = Math.min(1, Math.max(0, (Math.abs(position - focus) - SHARP_WITHIN) / (SOFT_FROM - SHARP_WITHIN)));
	return t * t * (3 - 2 * t);
}
