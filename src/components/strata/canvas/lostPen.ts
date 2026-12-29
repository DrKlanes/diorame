import type { AppState } from '../../../types/strataTypes';
import type { CanvasHandlerEnv } from './handlerEnv';
import { createPointerMoveUpHandlers } from './pointerMoveUpHandlers';

/**
 * The pen left the screen and the browser never said so: its gesture ends here as if it had lifted, and what it drew is kept.
 * Returns the state after it, for the contact that comes next.
 */
export function endLostPen(env: CanvasHandlerEnv): AppState {
	let live = env.state;
	const { handlePointerUp } = createPointerMoveUpHandlers({ ...env, dispatch: action => { live = env.dispatchNow(action); } });
	const press = env.layerTapRef.current.press;
	handlePointerUp({
		pointerId: env.activePointerIdRef.current!, clientX: press?.x ?? 0, clientY: press?.y ?? 0, currentTarget: env.canvasRef.current!,
	});
	return live;
}
