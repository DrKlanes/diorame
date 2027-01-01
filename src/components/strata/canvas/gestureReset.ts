import type { CanvasHandlerEnv } from './handlerEnv';
import { dropSweep } from './sweep';
import { dropLayerPress } from './layerTap';
import { isNotThePen } from './penStroke';
import { clearQuickShape } from './quickShapeGesture';

type Env = Pick<CanvasHandlerEnv,
	| 'dispatch' | 'canvasRef' | 'activePointerIdRef' | 'gestureRef' | 'pinchEndTimestampRef' | 'isPanningRef' | 'setCursorOverride'
	| 'currentPointsRef' | 'quickShapeRef' | 'drawingPointerTypeRef' | 'transformRef' | 'pendingDeselectRef' | 'layerTapRef' | 'isDrawingRef' | 'sweepRef'>;

/**
 * Clears every gesture flag that can be left orphaned when the app is backgrounded mid-gesture (iOS may not deliver
 * pointerup / cancel / touchend). Called on foreground return (useCanvasRecovery) and by the canvas's onPointerCancel.
 * Nothing in progress is committed: an interrupted gesture is not a shape. The palm's cancel, with the pen at work, is not the pen's.
 */
export const createGestureReset = ({
	dispatch, canvasRef, activePointerIdRef, gestureRef, pinchEndTimestampRef, isPanningRef, setCursorOverride,
	currentPointsRef, quickShapeRef, drawingPointerTypeRef, transformRef, pendingDeselectRef, layerTapRef, isDrawingRef, sweepRef,
}: Env) => (e?: { pointerId: number }): void => {
	if (e && isNotThePen({ isDrawingRef, drawingPointerTypeRef, activePointerIdRef, layerTapRef }, e.pointerId)) return;
	// Same try/catch shape as handlePointerUp.
	const canvas = canvasRef.current;
	const pid = activePointerIdRef.current;
	if (canvas && pid !== null) {
		try { if (canvas.hasPointerCapture(pid)) canvas.releasePointerCapture(pid); } catch (err) {}
	}
	activePointerIdRef.current = null;

	// isPinching blocks both drawing (handlePointerDown) and stroke processing (handlePointerMove) while it stays true.
	gestureRef.current.isPinching = false;
	gestureRef.current.isOrbitTouch = false;
	pinchEndTimestampRef.current = Date.now();

	// Pan and stroke in progress.
	isPanningRef.current = false;
	setCursorOverride(null);
	currentPointsRef.current = [];
	clearQuickShape(quickShapeRef.current);
	drawingPointerTypeRef.current = null;

	// Gizmo drag in progress. Left active, the render loop would keep painting its deformed preview with nothing pending
	// underneath: a palm rejection or the app going to the background mid-drag gets here with no pointerup to clear it.
	transformRef.current.isActive = false;
	transformRef.current.mode = 'none';
	// The dead zone's hysteresis belongs to the gesture: left at true, the NEXT drag would skip its 3 px threshold.
	transformRef.current.engaged = false;
	pendingDeselectRef.current = false;
	dropLayerPress({ dispatch, layerTapRef });
	dropSweep({ dispatch, sweepRef });

	if (isDrawingRef.current) {
		isDrawingRef.current = false;
		dispatch({ type: 'SET_DRAWING_ACTIVE', payload: false });
	}
};
