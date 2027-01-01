import type { AppState, Point, Shape } from '../../../types/strataTypes';
import type { StrokeHand } from '../../../types/strokeHand';
import { NEW_INTERFACE } from '../../../utils/newInterface';
import { drawnHand } from '../../../utils/strokeHand';
import { pxPerWorldOf, smoothingReach } from '../../../utils/strokeSmoothing';
import { isSmallStroke } from '../../../utils/smallStroke';
import { mirrorOf } from '../../../utils/symmetryAxis';

/** Where the hand was at a sample, before Orgánico, and the phase of its tremor there: it goes on with every event, also with those that leave no sample. */
const seen = new WeakMap<Point, { x: number; y: number; phase: number }>();

/** Told by the handlers as each sample is taken. */
export const noteSample = (sample: Point, x: number, y: number, phase: number): void => { if (NEW_INTERFACE) seen.set(sample, { x, y, phase }); };

/** Of the points of a recognized shape (quickShapeGesture.ts): its clean outline, which is its hand, and the phase of the tremor. With Orgánico on,
 *  at each point of the outline, or -1 where it left none; its corners, that come twice, count once. */
const forms = new WeakMap<Point[], { outline: Point[]; phase: number | number[] }>();
export const noteForm = (points: Point[], outline: Point[], phase: number | number[]): Point[] => { if (NEW_INTERFACE) forms.set(points, { outline, phase }); return points; };

type P = { x: number; y: number };
type Built = { shapeOriginal: Shape; shapeMirrored?: Shape };
type HandState = Pick<AppState, 'tool' | 'isOrganicMode' | 'blobSmoothing' | 'brushSmoothing' | 'brushMode' | 'currentBrushThickness' | 'drawingZoom' | 'camera' | 'isSymmetryEnabled' | 'symmetryAxis'>;

/** The shapes of a stroke with the hand they come from. As they came: with today's interface, for the eraser, and when there is nothing Suavizado or Orgánico would change. */
export function withHand(built: Built, points: Point[], state: HandState, layerZ: number): Built {
	const form = forms.get(points), first = NEW_INTERFACE && points.length >= 4 ? form ?? seen.get(points[0]) : undefined;
	if (!first) return built;
	const px = pxPerWorldOf(state, layerZ), flat = (samples: readonly P[]) => samples.flatMap(p => [p.x, p.y]);
	let hand: StrokeHand;
	if (state.tool === 'brush') {
		const mode = state.brushMode, thick = state.currentBrushThickness, isOn = state.brushSmoothing[mode];
		if (isSmallStroke(points, thick)) return built;
		hand = {
			...(isOn ? { on: 'smooth' as const } : {}), px, reach: smoothingReach(mode), ...(form ? {} : { mode }), thick,
			...(isOn || (!form && mode !== 'ink' && mode !== 'cleanInk') ? { xy: flat(points) } : {}),
		};
	} else if (state.tool === 'blob' && form) {
		const on = state.isOrganicMode ? 'organic' as const : state.blobSmoothing ? 'smooth' as const : undefined;
		hand = { ...(on ? { on, xy: flat(form.outline) } : {}), px, phase: form.phase };
	} else if (state.tool === 'blob') {
		const told = state.isOrganicMode ? points.map(p => seen.get(p)) : null;
		if (told?.includes(undefined)) return built;
		hand = told ? { on: 'organic', px, xy: flat(told as P[]), phase: told.map(p => p!.phase) }
			: { ...(state.blobSmoothing ? { on: 'smooth' as const, xy: flat(points) } : {}), px, phase: first.phase as number };
	} else return built;

	const mirror = mirrorOf(state), { shapeOriginal, shapeMirrored } = built;
	const mirrored: StrokeHand | null = mirror && { ...hand, [state.tool === 'brush' ? 'made' : 'moved']: [mirror.xx, mirror.xy, mirror.xy, mirror.yy, mirror.x0, mirror.y0] };
	return {
		shapeOriginal: { ...shapeOriginal, hand: drawnHand(hand) },
		...(shapeMirrored && { shapeMirrored: { ...shapeMirrored, ...(mirrored && { hand: drawnHand(mirrored) }) } }),
	};
}
