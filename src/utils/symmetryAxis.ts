// The mirror of the symmetry, in one place: the stroke under the pen, the one that stays and the line that is painted all ask here.
import type { Point } from '../types/strataTypes';

/** The line, in px of the drawing at 100 %. `angle`: clockwise from the vertical, in radians; `offset`: how far it passes from the centre
 *  of the canvas, along its normal. The layer being drawn is always at scale 1 (ControlsV2.tsx), so it is the same in all of them. */
export type SymmetryAxis = { angle: number; offset: number };

export const CENTRED_AXIS: SymmetryAxis = { angle: 0, offset: 0 };

/** The other side: (x, y) goes to (xx·x + xy·y + x0, xy·x + yy·y + y0). As numbers, for the stroke under the pen, that asks for thousands of
 *  points on every frame; `point`, for the shapes that stay. */
export type Mirror = { xx: number; xy: number; x0: number; yy: number; y0: number; point: (p: Point) => Point };

/** Null with the symmetry off. Without an axis, or with it where it always was, the arithmetic of always: x changes its sign. */
export function mirrorOf(state: { isSymmetryEnabled: boolean; symmetryAxis?: SymmetryAxis }): Mirror | null {
	if (!state.isSymmetryEnabled) return null;
	const { angle, offset } = state.symmetryAxis ?? CENTRED_AXIS;
	if (!angle && !offset) return { xx: -1, xy: 0, x0: 0, yy: 1, y0: 0, point: p => ({ ...p, x: -p.x }) };
	const nx = Math.cos(angle), ny = Math.sin(angle), xx = 1 - 2 * nx * nx, xy = -2 * nx * ny, x0 = 2 * offset * nx, yy = 1 - 2 * ny * ny, y0 = 2 * offset * ny;
	return { xx, xy, x0, yy, y0, point: p => ({ ...p, x: xx * p.x + xy * p.y + x0, y: xy * p.x + yy * p.y + y0 }) };
}
