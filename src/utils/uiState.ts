import type { AppState } from '../types/strataTypes';

type Key = keyof AppState;

const DRAWING_VIEW: ReadonlySet<Key> = new Set<Key>(['drawingZoom', 'drawingPan']);
/** CINEMA's camera, moved step by step by a drag, a pinch, the wheel or a slider. */
const CAMERA: ReadonlySet<Key> = new Set<Key>(['viewZoomOffset', 'askedDistance', 'focalLength', 'layerSpacingFactor', 'cinematicSpeed']);

/** True when two states differ at most in the drawing view: the camera's own controls (useStrataCamera) keep the first one and are not repainted. */
export const onlyViewChanged = (a: AppState, b: AppState): boolean =>
	(Object.keys(b) as Key[]).every(k => DRAWING_VIEW.has(k) || a[k] === b[k]);

/** True when two states differ at most in the drawing view or in CINEMA's camera: the interface (useStrata) keeps the
 *  first one and is not repainted. Of the point of interest only whether there is one is shown («Centrar vista»). */
export const onlyViewOrCameraChanged = (a: AppState, b: AppState): boolean =>
	(Object.keys(b) as Key[]).every(k => DRAWING_VIEW.has(k) || CAMERA.has(k) || a[k] === b[k]
		|| (k === 'pointOfInterest' && !!a.pointOfInterest && !!b.pointOfInterest));
