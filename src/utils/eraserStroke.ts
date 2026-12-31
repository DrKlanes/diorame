// The Eraser that works with a stroke. The stroke is one of the Pincel, made by the Pincel's own code with the Eraser's line,
// thickness and Suavizado; what stays is an eraser like any other: its outline in `points` and nothing to make it again from.
// So whoever paints, saves or exports an eraser needs to know nothing of it, in this version or in an older one.
import type { AppState, Shape } from '../types/strataTypes';
import { fluidDot } from './brushTap';
import { roundOutline } from './roundOutline';

type PenState = Pick<AppState, 'tool' | 'brushMode'> & Partial<Pick<AppState, 'currentBrushThickness' | 'eraser' | 'brushSmoothing' | 'isDrawInside' | 'isDrawBehind' | 'isOrganicMode'>>;

const pens = new WeakMap<object, object>();

/** The state as the hand has it: that of a Pincel for the Eraser that works with a stroke, and the very same one for all the others. */
export function penOf<S extends PenState>(state: S): S {
	const { eraser } = state;
	if (state.tool !== 'eraser' || eraser?.as !== 'stroke') return state;
	let pen = pens.get(state) as S | undefined;
	if (!pen) {
		pen = { ...state, tool: 'brush', brushMode: eraser.mode, currentBrushThickness: eraser.thickness, brushSmoothing: eraser.smoothing, isDrawInside: false, isDrawBehind: false, isOrganicMode: false };
		pens.set(state, pen);
	}
	return pen;
}

/** A stroke of the Pincel as what it takes away. */
export function asEraser({ id, points, originalPoints, color, zIndex, brushMode, brushThickness, ...rest }: Shape): Shape {
	const dot = fluidDot({ id, points, originalPoints, color, zIndex, brushMode, brushThickness, ...rest });
	const hole = dot ? roundOutline([dot], 2 * dot.r) : brushMode === 'uniform' && originalPoints ? roundOutline(originalPoints, brushThickness!) : points;
	return { id, points: hole, color, zIndex, isEraser: true, isDrawInside: false, isDrawBehind: false, brushThickness };
}
