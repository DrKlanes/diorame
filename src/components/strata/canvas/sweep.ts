import type { CanvasPointerInput } from '../../../types/strataTypes';
import type { CanvasHandlerEnv } from './handlerEnv';

export type SweepMove = { clientX: number; clientY: number; nativeEvent?: { getCoalescedEvents?: () => { clientX: number; clientY: number }[] } };
/** The Eraser that takes elements whole, from the hand coming down to it lifting (canvas/elementSweep.ts). */
export type Sweep = {
	/** The drawing when the hand came down. */
	from: CanvasHandlerEnv['state']['shapes'];
	begin: (env: CanvasHandlerEnv) => void;
	follow: (env: CanvasHandlerEnv, e: SweepMove) => void;
	/** The hand has lifted. True if something fell. */
	end: (env: CanvasHandlerEnv) => boolean;
	/** Whether something has fallen that is not a step yet. */
	hasTaken: () => boolean;
};
type Start = (env: CanvasHandlerEnv, e: CanvasPointerInput, from: Sweep['from']) => Sweep;

let start: Start | null = null;
/** It comes with the new interface, the only one that has it: nothing of it is in the app's main file. */
export const setSweep = (to: Start) => { start = to; };

/** False when it is not for it: the Eraser goes on as always. */
export function startSweep(env: CanvasHandlerEnv, e: CanvasPointerInput): boolean {
	const { state, sweepRef } = env;
	if (!start || state.tool !== 'eraser' || state.eraser?.as !== 'element') return false;
	// The pen came down with the palm already there: what the palm took comes back.
	const from = sweepRef.current?.from ?? state.shapes;
	dropSweep(env);
	env.currentPointsRef.current = [];
	sweepRef.current = start(env, e, from);
	sweepRef.current.begin(env);
	return true;
}

/** It was another gesture's (a second finger, the palm, the app going to the background): what fell comes back. */
export function dropSweep({ dispatch, sweepRef }: Pick<CanvasHandlerEnv, 'dispatch' | 'sweepRef'>): void {
	const sweep = sweepRef.current;
	sweepRef.current = null;
	if (sweep?.hasTaken()) dispatch({ type: 'GIVE_BACK_ELEMENTS', payload: sweep.from });
}
