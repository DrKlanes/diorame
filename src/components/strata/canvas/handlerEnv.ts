import type React from 'react';
import type { AppState, Point, GestureState } from '../../../types/strataTypes';
import type { Action } from '../../../types/strataActions';
import type { TransformRefState, DrawnFrameOptics } from './renderContext';
import type { OrbitState } from './cinematicCamera';
import type { GizmoHandles } from './drawGizmo';
import type { TransformMode } from './moveGizmoInteraction';
import type { QuickShapeGesture } from './quickShapeGesture';
import type { LayerTapState } from './layerTap';
import type { PenTouch } from './penStroke';
import type { Sweep } from './sweep';

/**
 * What the pointer and touch handlers of the canvas (canvas/touchHandlers.ts, canvas/pointer*Handler.ts) read from
 * the component: the state of THIS render, dispatch, the refs (the objects: every handler reads `.current` when its
 * event arrives) and the two cursor setters. StrataCanvas builds one per render and creates the handlers from it. The
 * refs stay declared in the component, because the
 * render loop, the Space hook and resetGestureState read the same ones.
 *
 * A type only: nothing here runs.
 */
export type CanvasHandlerEnv = {
	state: AppState;
	dispatch: React.Dispatch<Action>;
	/** Dispatches and renders before it returns, with the state that the render loop reads from then on. */
	dispatchNow: (action: Action) => AppState;
	/** For the toasts a handler shows. */
	t: (key: string) => string;

	canvasRef: React.RefObject<HTMLCanvasElement>;
	canvasRectRef: React.MutableRefObject<DOMRect | null>;

	// Stroke in progress
	currentPointsRef: React.MutableRefObject<Point[]>;
	isDrawingRef: React.MutableRefObject<boolean>;
	drawingPointerTypeRef: React.MutableRefObject<string | null>;
	drawingPressureRef: React.MutableRefObject<number>;
	organicPhaseRef: React.MutableRefObject<number>;
	activePointerIdRef: React.MutableRefObject<number | null>;
	// QuickShape: the stillness timer and, once snapped, the stroke as drawn (canvas/quickShapeGesture.ts)
	quickShapeRef: React.MutableRefObject<QuickShapeGesture>;
	// The Eraser that takes elements whole, while it does (canvas/sweep.ts)
	sweepRef: React.MutableRefObject<Sweep | null>;
	// Whether the pen is really there, by the touches (canvas/penStroke.ts)
	penTouchRef: React.MutableRefObject<PenTouch>;

	// Touch gestures, pan and zoom
	gestureRef: React.MutableRefObject<GestureState>;
	pinchEndTimestampRef: React.MutableRefObject<number>;
	isPanningRef: React.MutableRefObject<boolean>;
	isSpaceDownRef: React.MutableRefObject<boolean>;
	spacePanEngagedRef: React.MutableRefObject<boolean>;

	// CINEMA
	orbitRef: React.MutableRefObject<OrbitState>;
	lastClickTimeRef: React.MutableRefObject<number>;
	lastClickPosRef: React.MutableRefObject<{ x: number; y: number }>;
	drawnFrameRef: React.MutableRefObject<DrawnFrameOptics | null>;

	// Move tool
	moveRef: React.MutableRefObject<{ startX: number; startY: number; offsetX: number; offsetY: number } | null>;
	transformRef: React.MutableRefObject<TransformRefState>;
	transformHandlesRef: React.MutableRefObject<GizmoHandles | null>;
	hoverGizmoModeRef: React.MutableRefObject<TransformMode | null>;
	pendingDeselectRef: React.MutableRefObject<boolean>;
	// The press that may choose a layer, and the last one that did (canvas/layerTap.ts)
	layerTapRef: React.MutableRefObject<LayerTapState>;

	setIsDrawing: (v: boolean) => void;
	setCursorOverride: (v: string | null) => void;
	setGizmoCursor: (v: string | null) => void;
	getActiveZ: (layerIndex: number) => number;
	MAX_PAN: number;
};
