import type { AppState } from '../types/strataTypes';

/** True when two states differ at most in the drawing view: the interface (useStrata) keeps the first one and is not repainted. */
export const onlyViewChanged = (a: AppState, b: AppState): boolean =>
	(Object.keys(b) as (keyof AppState)[]).every(k => k === 'drawingZoom' || k === 'drawingPan' || a[k] === b[k]);
