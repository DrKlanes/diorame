// The keyboard while a stroke is in flight (v3.26.111, docs/quickshape-investigacion.md §3.2). Listened for on the
// document, bubbling (hooks/useStrokeKeys.ts), so it runs BEFORE the window listeners of the app's shortcuts
// (useKeyboardShortcuts, useSpacePan, the gizmo's Escape) and AFTER the document listeners of modals and popovers.
//
// - Shift (down and up, drawing or not: a key state): QuickShape's perfect form while snapped.
// - Esc while a QuickShape is snapped: the stroke goes back to the hand (cancelQuickShape). Any other Esc passes on
//   untouched: the gizmo drag's cancel and everything else keep doing what they did.
// - Every other keydown while isDrawing: stopped here — undo / redo, tool and modifier shortcuts do not act and are
//   not queued. Measured before this guard (v3.26.110): B mid-stroke committed the brush stroke as a blob, M dropped
//   it, E after a snap committed the shape as an eraser, Ctrl+Z undid the previous stroke and the stroke in flight
//   then wiped its redo.
import type { CanvasHandlerEnv } from './handlerEnv';
import { setQuickShapeShift, cancelQuickShape } from './quickShapeGesture';

export type StrokeKeyEvent = Pick<KeyboardEvent, 'type' | 'key' | 'ctrlKey' | 'metaKey' | 'preventDefault' | 'stopPropagation'>;

export const createStrokeKeyHandler = (env: CanvasHandlerEnv) => (e: StrokeKeyEvent): void => {
	if (e.key === 'Shift') setQuickShapeShift(env, e.type === 'keydown');
	if (e.type !== 'keydown' || !env.isDrawingRef.current) return;
	if (e.key === 'Escape') {
		if (cancelQuickShape(env)) { e.preventDefault(); e.stopPropagation(); }
		return;
	}
	// Ctrl/Cmd combos: the app's own (Z, Y, S, E) would otherwise fall to the browser's default.
	if (e.ctrlKey || e.metaKey) e.preventDefault();
	e.stopPropagation();
};
