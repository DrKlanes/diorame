import type { Point, Shape } from '../types/strataTypes';

/** A spine that never goes farther than this (world units) is a tap: its second point is put 0.1 away on each axis (0.1414). */
const DOT_REACH = 0.15;
/** With two points it still is one in a layer made up to seven times larger: a stroke is drawn with its points more than 3 apart. */
const PAIR_REACH = 1;
/** A stroke that comes back to where it began is not one: its last point is looked at first, then the rest. */
export const isTap = (spine: Point[]): boolean => {
	const { x, y } = spine[0], reach = spine.length === 2 ? PAIR_REACH : DOT_REACH, isNear = (p: Point) => Math.hypot(p.x - x, p.y - y) < reach;
	return isNear(spine[spine.length - 1]) && spine.every(isNear);
};

/** A tap of the Fluido brush: its outline has no area, so it is a dot as wide as the line. Null for any other shape. */
export const fluidDot = ({ isEraser, brushMode, originalPoints, brushThickness }: Shape): { x: number; y: number; r: number } | null =>
	!isEraser && brushMode === 'tapered' && !!originalPoints && originalPoints.length >= 2 && isTap(originalPoints)
		? { x: originalPoints[0].x, y: originalPoints[0].y, r: (brushThickness || 20) / 2 }
		: null;
