import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useStrataLive } from './StrataContext';
import { BASE_DEPTH_STEP } from '../../constants/layers';
import { useCanvasExports } from '../../hooks/useCanvasExports';
import { useCanvasRecovery } from '../../hooks/useCanvasRecovery';
import { useCanvasTextures } from '../../hooks/useCanvasTextures';
import { useCanvasWheelZoom } from '../../hooks/useCanvasWheelZoom';
import { useCinemaGesture } from '../../hooks/useCinemaGesture';
import { useGestureRefs } from '../../hooks/useGestureRefs';
import { useGizmoEscape, useMoveBox } from '../../hooks/useMoveGizmo';
import { useSpacePan } from '../../hooks/useSpacePan';
import { useOrbitPose } from '../../hooks/useOrbitPose';
import { useRenderLoop } from '../../hooks/useRenderLoop';
import { useSceneIndex } from '../../hooks/useSceneIndex';
import { useStrokeKeys } from '../../hooks/useStrokeKeys';
import type { Action } from '../../types/strataActions';
import type { CanvasHandlerEnv } from './canvas/handlerEnv';
import { createPointerMoveUpHandlers } from './canvas/pointerMoveUpHandlers';
import { createPointerDownHandler } from './canvas/pointerDownHandler';
import { createTouchHandlers } from './canvas/touchHandlers';
import { createFrameRefs } from './canvas/frameRefs';
import { createGestureReset } from './canvas/gestureReset';
import { createParticles, type Particle } from './canvas/renderParticles';
import { createStrokeKeyHandler } from './canvas/strokeKeyHandler';
import { cn } from '../ui/utils';
import { isFlatView } from '../../utils/flatView';
import { takesDistanceGesture } from './canvas/cinemaDistance';
import type { Framing } from './canvas/cinemaPan';
import { OnboardingOverlayConnected as OnboardingOverlay } from './OnboardingOverlayConnected';
import { useNewInterface } from './newInterfaceLazy';
import { GizmoButtons } from './viewport/GizmoButtons';
import { LayerFlash } from './viewport/LayerFlash';
import { PARTICLE_COUNT } from '../../constants/renderConstants';
import { useTranslation } from '../../i18n';
import { useFormatGate } from '../../hooks/useFormatGate';
import { GATE_VEIL } from './canvas/gateBackdrop';
import { T } from '../../design-system';

export const StrataCanvas = () => {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const containerRef = useRef<HTMLDivElement>(null);
	// Outside the 3D Formato gate: the scene without FX, veiled (canvas/gateBackdrop.ts).
	const backdropRef = useRef<HTMLCanvasElement>(null);
	const { state, dispatch } = useStrataLive();
	// Formato in CINEMA's 3D presets: the container is sized to the format gate (utils/formatGate.ts).
	const formatGateStyle = useFormatGate(containerRef, state, dispatch);
	const { t } = useTranslation();

	const MAX_PAN = 1500;

	const stateRef = useRef(state);
	const gestures = useGestureRefs();
	const {
		canvasRectRef, currentPointsRef, isDrawingRef, drawingPointerTypeRef, drawingPressureRef, organicPhaseRef, activePointerIdRef, quickShapeRef, sweepRef, penTouchRef,
		gestureRef, pinchEndTimestampRef, isPanningRef, isSpaceDownRef, spacePanEngagedRef,
		orbitRef, lastClickTimeRef, lastClickPosRef, moveRef, transformRef, hoverGizmoModeRef, pendingDeselectRef, layerTapRef,
	} = gestures;
	const [frame] = useState(createFrameRefs);
	const { cameraRef, drawnFrameRef, transformHandlesRef } = frame;
	const particlesRef = useRef<Particle[]>([]);
	// When the framing point was set (performance.now(), 0 = never): its marker fades by it.
	const poiMarkerSetAtRef = useRef(0);
	const draggedFramingRef = useRef<Framing | null>(null);
	const gizmoButtonsRef = useRef<HTMLDivElement>(null);

	// Of a pan or a zoom, and of the Move gizmo's handle under the pointer: apart, so that one left over from a hover cannot
	// reach another tool.
	const [cursorOverride, setCursorOverride] = useState<string | null>(null);
	const [gizmoCursor, setGizmoCursor] = useState<string | null>(null);

	// Sync isDrawingRef with React state for pass-through behavior on panels.
	// Guard avoids redundant dispatches when value is unchanged.
	const setIsDrawing = (v: boolean) => {
		if (isDrawingRef.current !== v) {
			isDrawingRef.current = v;
			dispatch({ type: 'SET_DRAWING_ACTIVE', payload: v });
		}
	};

	const dispatchNow = (action: Action) => {
		flushSync(() => dispatch(action));
		return stateRef.current;
	};

	// --- Event Listeners & Initialization ---

	// Ensure canvas is focusable and regains focus after external interactions
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		// Auto-focus canvas on mount and mode changes
		canvas.focus();
	}, [state.mode]);

	// Native touchstart, cancelled (protected: see CLAUDE.md «Comportamientos protegidos»).
	// Its preventDefault blocks Safari's compatibility mouse events and native gestures.
	// It does NOT block pointer events on iPad: the Pencil stroke starts in React's
	// onPointerDown. useAutoSave relies on the canvas cancelling touchstart (REFERENCE.md §10).
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;

		const nativeTouchStart = (e: TouchEvent) => {
			e.preventDefault();
		};

		canvas.addEventListener('touchstart', nativeTouchStart, { capture: true, passive: false });

		return () => {
			canvas.removeEventListener('touchstart', nativeTouchStart, { capture: true });
		};
	}, []);

	// Órbita's pose ↔ the project: hooks/useOrbitPose.ts
	useOrbitPose(orbitRef, state.orbitView, state.mode === 'cinematic' && state.cinematicType === 'orbit', dispatch, containerRef);
	useCanvasWheelZoom({ canvasRef, state, stateRef, drawnFrameRef, dispatch, MAX_PAN });
	useCinemaGesture({ canvasRef, state, stateRef, dispatch, drawnFrameRef, draggedFramingRef, setCursorOverride });

	// The orbit's pan is no longer reset when coming back to Órbita (Moisés: the pose he was working in was lost,
	// and the video, which takes the live orbit, showed it). Angle and pan are kept together until the session ends.

	useMoveBox(state, transformRef);

	// Initialize Particles (createParticles, fixed seed)
	useEffect(() => {
		particlesRef.current = createParticles(PARTICLE_COUNT);
	}, []);

	useEffect(() => {
		stateRef.current = state;
		if (state.mode === 'drawing') {
			cameraRef.current = { ...state.camera };
		}
	}, [state, cameraRef]);

	useEffect(() => {
		if (state.shouldFitToView) {
			// User requested "Reset View" behavior on load (Center 0,0, Zoom 1)
			// instead of calculating bounds to fit content.
			dispatch({ type: 'RESET_DRAWING_VIEW' });
			dispatch({ type: 'COMPLETE_FIT_TO_VIEW' });
		}
	}, [state.shouldFitToView, dispatch]);

	const scene = useSceneIndex(state);

	const { grungeMissedByExport, ...textures } = useCanvasTextures(containerRef, state);

	const getActiveZ = (layerIndex: number) => layerIndex * -BASE_DEPTH_STEP;

	useCanvasExports({ canvasRef, containerRef, state, stateRef, dispatch, scene, textures, grungeMissedByExport, particlesRef, frame, orbitRef, getActiveZ });

	// --- Event Handlers ---
	// What the handlers below close over (canvas/handlerEnv.ts), built once per render.
	const handlerEnv: CanvasHandlerEnv = {
		state, dispatch, dispatchNow, t, canvasRef, canvasRectRef,
		currentPointsRef, isDrawingRef, drawingPointerTypeRef, drawingPressureRef, organicPhaseRef, activePointerIdRef, quickShapeRef, sweepRef, penTouchRef,
		gestureRef, pinchEndTimestampRef, isPanningRef, isSpaceDownRef, spacePanEngagedRef,
		orbitRef, lastClickTimeRef, lastClickPosRef, drawnFrameRef,
		moveRef, transformRef, transformHandlesRef, hoverGizmoModeRef, pendingDeselectRef, layerTapRef,
		setIsDrawing, setCursorOverride, setGizmoCursor, getActiveZ, MAX_PAN,
	};

	const { handleTouchStart, handleTouchMove, handleTouchEnd, handleTouchCancel } = createTouchHandlers(handlerEnv);

	const handlePointerDown = createPointerDownHandler(handlerEnv);

	const { handlePointerMove, handlePointerUp } = createPointerMoveUpHandlers(handlerEnv);

	// Shift / Esc of QuickShape, no shortcuts mid-stroke
	const handleStrokeKey = createStrokeKeyHandler(handlerEnv);

	const resetGestureState = createGestureReset(handlerEnv);

	// Recover orphaned gesture state when the app returns to the foreground.
	useCanvasRecovery(resetGestureState);

	// Stamps when the framing point was set, so the marker knows when to fade
	// (canvas/drawPoiMarker.ts). Keyed on the POI object identity: the reducer builds a
	// new one on every SET_POINT_OF_INTEREST, so re-framing the same spot twice still
	// re-arms the marker. Clearing the POI stamps 0 — nothing to point at, nothing drawn.
	// A point that a drag moved (hooks/useCinemaGesture.ts) is not a new framing: the marker stays as it was.
	useEffect(() => {
		if (state.pointOfInterest && state.pointOfInterest === draggedFramingRef.current) return;
		poiMarkerSetAtRef.current = state.pointOfInterest ? performance.now() : 0;
	}, [state.pointOfInterest]);

	useGizmoEscape(state.tool, transformRef);
	useStrokeKeys(handleStrokeKey);

	useSpacePan({ state, dispatch, isDrawingRef, isPanningRef, isSpaceDownRef, spacePanEngagedRef, setCursorOverride });

	useRenderLoop({ canvasRef, containerRef, backdropRef, gizmoButtonsRef, stateRef, scene, textures, particlesRef, poiMarkerSetAtRef, frame, gestures, getActiveZ });

	const { New, today } = useNewInterface();
	const MoveButtons = New?.moveKeys ?? GizmoButtons;
	const cursor = state.mode === 'drawing'
		? cursorOverride || (state.tool === 'move' ? gizmoCursor || 'cursor-move' : 'cursor-crosshair')
		: isFlatView(state) || takesDistanceGesture(state) ? cursorOverride || 'cursor-grab' : 'cursor-default';

	return (
		<>
		{formatGateStyle && <>
			<canvas ref={backdropRef} aria-hidden className="absolute inset-0 z-0 w-full h-full pointer-events-none" />
			<div data-gate-veil className="absolute inset-0 z-0 pointer-events-none" style={{ background: T.stage, opacity: GATE_VEIL }} />
		</>}
		<div ref={containerRef} className={cn("absolute inset-0 z-0 overflow-hidden touch-none", cursor)} style={formatGateStyle ? { touchAction: 'none', ...formatGateStyle } : { touchAction: 'none' }}>
			<canvas ref={canvasRef} data-drawing-canvas tabIndex={0} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerLeave={handlePointerUp} onPointerCancel={resetGestureState} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchCancel} className="block w-full h-full" style={{ touchAction: 'none', outline: 'none' }} />
			<MoveButtons overlayRef={gizmoButtonsRef} stateRef={stateRef} transformRef={transformRef} dispatch={dispatch} allLayers={state.moveAllLayers} />
			<LayerFlash state={state} />
			<OnboardingOverlay />
		</div>
		{/* The edge of the frame, as DRAW's: over the canvas and never in it, so no export has it. */}
		{New && !today && formatGateStyle && !state.isUIHidden && <div className="nu-frame-line" aria-hidden style={formatGateStyle} />}
		</>
	);
};

