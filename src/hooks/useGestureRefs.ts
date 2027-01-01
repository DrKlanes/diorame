import { useState } from 'react';
import type { CanvasHandlerEnv } from '../components/strata/canvas/handlerEnv';
import { createQuickShapeGesture } from '../components/strata/canvas/quickShapeGesture';

/** The refs of the canvas's gestures: what the pointer, touch and key handlers share, and the render loop reads. */
export type GestureRefs = Pick<CanvasHandlerEnv,
	| 'canvasRectRef' | 'currentPointsRef' | 'isDrawingRef' | 'drawingPointerTypeRef' | 'drawingPressureRef' | 'organicPhaseRef' | 'activePointerIdRef' | 'quickShapeRef' | 'sweepRef' | 'penTouchRef'
	| 'gestureRef' | 'pinchEndTimestampRef' | 'isPanningRef' | 'isSpaceDownRef' | 'spacePanEngagedRef'
	| 'orbitRef' | 'lastClickTimeRef' | 'lastClickPosRef'
	| 'moveRef' | 'transformRef' | 'hoverGizmoModeRef' | 'pendingDeselectRef' | 'layerTapRef'>;

const createGestureRefs = (): GestureRefs => ({
	canvasRectRef: { current: null },

	// Stroke in progress
	currentPointsRef: { current: [] },
	isDrawingRef: { current: false },
	drawingPointerTypeRef: { current: null },
	drawingPressureRef: { current: 0.5 },
	organicPhaseRef: { current: 0 },
	// Last captured pointer: resetGestureState releases it when the app comes back from the background mid-gesture (no
	// pointerup / cancel delivered).
	activePointerIdRef: { current: null },
	quickShapeRef: { current: createQuickShapeGesture() },
	sweepRef: { current: null },
	penTouchRef: { current: { isListed: false, waiting: null } },

	// Touch, pan and zoom
	gestureRef: {
		current: {
			isPinching: false,
			startDist: 0,
			startZoom: 1,
			startPan: { x: 0, y: 0 },
			startCenter: { x: 0, y: 0 },
			isOrbitTouch: false,
			orbitTouchStartAzimuth: 0,
			orbitTouchStartElevation: 0,
			orbitTouchStartPanX: 0,
			orbitTouchStartPanY: 0,
			orbitTouchStartZoom: 0,
			orbitTouchLastPos: { x: 0, y: 0 },
			tapStartTime: 0,
			tapMoved: false,
			tapTouchCount: 0,
		},
	},
	// Cooldown after a pinch, so its last finger does not start a stroke.
	pinchEndTimestampRef: { current: 0 },
	isPanningRef: { current: false },
	// Space = hold to pan, tap to reset the view: a graphics tablet has no middle button. `spacePanEngaged` = this press became a
	// real pan (crossed the 3 px dead zone); on release, a press that never did is a tap.
	isSpaceDownRef: { current: false },
	spacePanEngagedRef: { current: false },

	// CINEMA
	orbitRef: { current: { azimuth: 0, elevation: 0.2, targetAzimuth: 0, targetElevation: 0.2, panOffsetX: 0, panOffsetY: 0 } },
	// The click that may become a double click: it has to be close in space (canvas px) as well as in time.
	lastClickTimeRef: { current: 0 },
	lastClickPosRef: { current: { x: 0, y: 0 } },

	// Move tool
	moveRef: { current: null },
	transformRef: {
		current: {
			isActive: false, mode: 'none', startP: { x: 0, y: 0 },
			startTransform: { x: 0, y: 0, scale: 1, rotation: 0 },
			centerX: 0, centerY: 0,
			layerBB: null,
			currentTransform: { x: 0, y: 0, scale: 1, rotation: 0 },
			engaged: false,
		},
	},
	// Mirrors the gizmo cursor of the component: a move that stays over the same handle costs one hit test and no render.
	hoverGizmoModeRef: { current: null },
	// A deselection the pointerdown decided and the release confirms (decideMoveSelection, canvas/moveGizmoInteraction.ts).
	pendingDeselectRef: { current: false },
	layerTapRef: { current: { press: null, cycle: null } },
});

/** One set for the life of the canvas. None is React state: a pointermove must not cause a render. */
export const useGestureRefs = (): GestureRefs => useState(createGestureRefs)[0];
