import type { CanvasPointerInput } from '../../../types/strataTypes';
import type { CanvasHandlerEnv } from './handlerEnv';

type PenRefs = Pick<CanvasHandlerEnv, 'isDrawingRef' | 'drawingPointerTypeRef' | 'activePointerIdRef' | 'layerTapRef'>;

/**
 * What the touches of the browser say of the pen. `isListed`: the pen of this gesture was seen among them, marked `stylus` (Safari),
 * so a list without it means the pen has left the screen. `waiting`: the finger turned away by the pen, until its `touchstart` says.
 */
export type PenTouch = { isListed: boolean; waiting: CanvasPointerInput | null };

/** The pen is drawing, erasing, moving a layer or choosing one: no other contact may start, feed or end anything on the canvas. */
export const isPenAtWork = ({ isDrawingRef, drawingPointerTypeRef, layerTapRef }: Omit<PenRefs, 'activePointerIdRef'>): boolean =>
	(isDrawingRef.current && drawingPointerTypeRef.current === 'pen') || layerTapRef.current.press?.pointerType === 'pen';

/** An event of another contact (the palm, a finger) while the pen is at work. */
export const isNotThePen = (refs: PenRefs, pointerId: number): boolean => isPenAtWork(refs) && refs.activePointerIdRef.current !== pointerId;

/** Whether these touches, all there are on the screen, say that the pen is no longer one of them. Never by time: a pen may rest. */
export function hasPenLeft(pen: PenTouch, touches: ArrayLike<object>): boolean {
	const types = Array.from(touches, (t: { touchType?: string }) => t.touchType);
	if (types.includes('stylus')) pen.isListed = true;
	return pen.isListed && types.length > 0 && types.every(type => type === 'direct');
}
