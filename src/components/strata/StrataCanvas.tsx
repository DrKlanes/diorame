import { useEffect, useRef, useState, useCallback } from 'react';
import { useStrataLive } from './StrataContext';
import { BASE_DEPTH_STEP } from '../../constants/layers';
import { useCanvasRecovery } from '../../hooks/useCanvasRecovery';
import { useCanvasTextures } from '../../hooks/useCanvasTextures';
import { useCanvasWheelZoom } from '../../hooks/useCanvasWheelZoom';
import { useCinemaGesture } from '../../hooks/useCinemaGesture';
import { useGestureRefs } from '../../hooks/useGestureRefs';
import { useGizmoEscape, useMoveBox } from '../../hooks/useMoveGizmo';
import { useSpacePan } from '../../hooks/useSpacePan';
import { useOrbitPose } from '../../hooks/useOrbitPose';
import { useSceneIndex } from '../../hooks/useSceneIndex';
import { useStrokeKeys } from '../../hooks/useStrokeKeys';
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
import { toast } from 'sonner';
import { OnboardingOverlayConnected as OnboardingOverlay } from './OnboardingOverlayConnected';
import { GizmoButtons } from './viewport/GizmoButtons';
import { PARTICLE_COUNT } from '../../constants/renderConstants';
import { exportAsPNG, exportAsMP4 } from './canvas/exportHandlers';
import { exportAsTimelapse, exportAsCinemaVideo, exportAsSVG, renderAnimationFrames, exportAsPNGSequence, exportAsGIF } from './canvas/exportLazy';
import { registerThumbnailSource } from './canvas/projectThumbnail';
import { registerOrbitTakeSource } from './canvas/orbitTake';
import { watchSuperRisoExport } from './canvas/superRiso/failure';
import { whenSuperRisoExportReady, watchSuperRisoRecording, fxAtClick } from './canvas/superRiso/exportWait';
import { useTranslation } from '../../i18n';
import { getAnimationFrames } from '../../utils/animationFrames';
import type { RenderContext } from './canvas/renderContext';
import { renderFrame } from './canvas/renderPipeline';
import { createIdleGuard, renderStats } from './canvas/idleGuard';
import { whenGrungeReady } from './canvas/grungeTexture';
import { useFormatGate } from '../../hooks/useFormatGate';
import { createGateBackdrop, GATE_VEIL } from './canvas/gateBackdrop';
import { flatExportState } from '../../utils/formatGate';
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
	// For the listeners of an effect that must not re-run on a language change (it owns the RAF loop).
	const tRef = useRef(t);
	tRef.current = t;

	const MAX_PAN = 1500;

	const stateRef = useRef(state);
	const {
		canvasRectRef, currentPointsRef, isDrawingRef, drawingPointerTypeRef, drawingPressureRef, organicPhaseRef, activePointerIdRef, quickShapeRef,
		gestureRef, pinchEndTimestampRef, isPanningRef, isSpaceDownRef, spacePanEngagedRef,
		orbitRef, lastClickTimeRef, lastClickPosRef, moveRef, transformRef, hoverGizmoModeRef, pendingDeselectRef,
	} = useGestureRefs();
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
	const recordedChunksRef = useRef<Blob[]>([]);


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

	// What any render away from the live loop needs, photographed now: the exports and the thumbnail add the state and their particles.
	const sceneInputs = useCallback((canvas: HTMLCanvasElement) => ({
		shapesByZ: scene.shapesByZRef.current, waypoints: scene.waypointsRef.current,
		sortedZs: scene.sortedZsRef.current,
		camera: { ...cameraRef.current },
		w: containerRef.current?.clientWidth ?? canvas.width,
		h: containerRef.current?.clientHeight ?? canvas.height,
		paperImg: textures.paperImgRef.current,
		risoGrain: textures.risoGrainRef.current,
		grungeImg: textures.grungeImgRef.current,
		noiseCanvas: frame.noiseCanvasRef.current,
		shapePattern: frame.shapePatternRef.current,
		getActiveZ,
	// eslint-disable-next-line react-hooks/exhaustive-deps -- refs, the same ones for the life of the canvas
	}), []);

	// --- Export Handling ---
	useEffect(() => {
		if (!state.exportRequest) return;
		const canvas = canvasRef.current;
		if (!canvas) { dispatch({ type: 'FINISH_EXPORT' }); return; }
		const onFinish = () => dispatch({ type: 'FINISH_EXPORT' });
		// Super Riso failed while rendering the frames: no file without the effect; the notice is SuperRisoHealth's.
		const missedSuperRiso = watchSuperRisoExport();
		// The frames render with the FX of this click, not with those of after the wait below (exportWait.ts).
		// Plana with its own camera: every export sees what the camera shows in the frame as the frame itself.
		const exportState = () => flatExportState(fxAtClick(stateRef.current, state));

		// The exports that render frames, and the video of the live canvas, wait for the grunge texture (canvas/grungeTexture.ts) and
		// for Super Riso while it compiles (superRiso/exportWait.ts), without blocking; otherwise they run here and now.
		const png = () => {
			// Snapshot all inputs so HQ can re-render the scene at 2× off the live RAF.
			// (device quality ignores these and upscales the live canvas bitmap.)
			const pngOptions = {
				state: exportState(),
				...sceneInputs(canvas),
				particles: particlesRef.current.map(p => ({ ...p })), // a copy: the render moves particles
				// «Tinta viva»: the re-render shows the ink of the instant on screen. Off, the clock stays at 0 as it always was.
				seconds: state.postProcessingEnabled.livingInk ? frame.accumulatedHandheldTimeRef.current : 0,
			};
			exportAsPNG(canvas, pngOptions, state.projectName, onFinish, t);
		};
		if (state.exportRequest === 'timelapse') {
			// Same snapshot as the PNG; the video is rendered off the live loop (canvas/timelapseExport.ts).
			exportAsTimelapse({
				state: stateRef.current,
				...sceneInputs(canvas),
				particles: particlesRef.current,
			}, state.projectName, onFinish, t);
		}
		if (state.exportRequest === 'svg' || state.exportRequest === 'svgz') {
			exportAsSVG(state.exportRequest, state.shapes, state.projectName, onFinish, t, state.mode);
		}
		const mp4 = () => {
			// In animation mode, record the live flipbook for the chosen loops.
			// Otherwise keep the legacy fixed-length static-scene recording.
			const animFrames = getAnimationFrames(state);
			const animationOptions = (state.isAnimationMode && animFrames.length > 0)
				? {
					dispatch,
					framerate: state.animationFramerate,
					frameCount: animFrames.length,
					firstFrameIndex: animFrames[0],
					loops: state.animationExportLoops,
				}
				: undefined;
			exportAsMP4(canvas, state.projectName, recordedChunksRef, onFinish, t, state.mode, animationOptions, onFail => watchSuperRisoRecording(stateRef.current, onFail));
		};
		const pngSequence = () => {
			// Snapshot all inputs so the frame-by-frame renderer is decoupled from the RAF.
			const exportOptions = {
				state: exportState(),
				...sceneInputs(canvas),
				particles: createParticles(PARTICLE_COUNT), // fresh, seeded: frame i is always the same
			};
			renderAnimationFrames(exportOptions).then(frames =>
				missedSuperRiso() ? onFinish() : exportAsPNGSequence(frames, state.projectName, onFinish, t, state.mode)
			);
		};
		const gif = () => {
			// Same snapshot pattern as png-sequence; exportAsGIF uses the same infrastructure.
			const exportOptions = {
				state: exportState(),
				...sceneInputs(canvas),
				particles: createParticles(PARTICLE_COUNT), // fresh, seeded: frame i is always the same
			};
			renderAnimationFrames(exportOptions).then(frames =>
				missedSuperRiso() ? onFinish() : exportAsGIF(frames, {
					framerate: state.animationFramerate,
					scale: state.gifExportScale,
					projectName: state.projectName,
					playbackMode: state.animationPlaybackMode,
					mode: state.mode,
				}, onFinish, t)
			);
		};
		const video = () => {
			// CINEMA video rendered frame by frame (canvas/cinemaVideo.ts): the snapshot of the GIF, plus the live
			// camera's clock and orbit, only read, for a clip that starts where the view is now.
			exportAsCinemaVideo({
				state: exportState(),
				...sceneInputs(canvas),
				particles: createParticles(PARTICLE_COUNT), // fresh, seeded: frame i is always the same
			}, {
				accumulatedTime: frame.accumulatedTimeRef.current,
				accumulatedHandheldTime: frame.accumulatedHandheldTimeRef.current,
				orbit: { ...orbitRef.current },
			}, state.projectName, onFinish, t, missedSuperRiso);
		};
		const framed = state.exportRequest === 'png' ? png : state.exportRequest === 'png-sequence' ? pngSequence : state.exportRequest === 'gif' ? gif : state.exportRequest === 'mp4' ? mp4 : state.exportRequest === 'video' ? video : null;
		if (!framed) return;
		let stopSuperRisoWait = () => {};
		const stopGrungeWait = whenGrungeReady(stateRef.current,
			() => { stopSuperRisoWait = whenSuperRisoExportReady(stateRef.current, framed, onFinish); },
			onFinish, () => { grungeMissedByExport(); onFinish(); });
		return () => { stopGrungeWait(); stopSuperRisoWait(); };
	// eslint-disable-next-line react-hooks/exhaustive-deps -- an export photographs the state it was asked with; it does not start again when anything else changes
	}, [state.exportRequest, dispatch, state.shapes, state.projectName, t]);

	// Thumbnail of the .dior: the save reads the same snapshot inputs as the PNG export, on demand.
	useEffect(() => registerThumbnailSource(() => {
		const canvas = canvasRef.current;
		if (!canvas) return null;
		return {
			state: stateRef.current,
			...sceneInputs(canvas),
			particles: particlesRef.current,
		};
	}), [sceneInputs]);

	// «Grabar toma» of Órbita (canvas/orbitTake.ts): reads the live orbit and state each frame, never writes them.
	useEffect(() => registerOrbitTakeSource(() => ({ orbit: orbitRef.current, state: stateRef.current })), [orbitRef]);

	// --- Event Handlers ---
	// What the handlers below close over (canvas/handlerEnv.ts): built once per render, right where the
	// handlers used to be written. Their bodies moved out as they were; the refs stay declared above.
	const handlerEnv: CanvasHandlerEnv = {
		state, dispatch, t, canvasRef, canvasRectRef,
		currentPointsRef, isDrawingRef, drawingPointerTypeRef, drawingPressureRef, organicPhaseRef, activePointerIdRef, quickShapeRef,
		gestureRef, pinchEndTimestampRef, isPanningRef, isSpaceDownRef, spacePanEngagedRef,
		orbitRef, lastClickTimeRef, lastClickPosRef, drawnFrameRef,
		moveRef, transformRef, transformHandlesRef, hoverGizmoModeRef, pendingDeselectRef,
		setIsDrawing, setCursorOverride, setGizmoCursor, getActiveZ, MAX_PAN,
	};

	const { handleTouchStart, handleTouchMove, handleTouchEnd, handleTouchCancel } = createTouchHandlers(handlerEnv);

	const handlePointerDown = createPointerDownHandler(handlerEnv);

	const { handlePointerMove, handlePointerUp } = createPointerMoveUpHandlers(handlerEnv);

	// Extracted to canvas/strokeKeyHandler.ts: Shift / Esc of QuickShape, no shortcuts mid-stroke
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

	// --- Render Loop ---
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext('2d', { alpha: false });
		if (!ctx) return;

		// Context Loss Detection Instrumentation
		let contextLossCount = 0;
		let lastContextLossTime = 0;

		const handleContextLost = (e: Event) => {
			e.preventDefault();
			contextLossCount++;
			lastContextLossTime = Date.now();
			console.warn(`[Diorame] Canvas 2D context lost (count: ${contextLossCount}) at ${new Date(lastContextLossTime).toISOString()}`);
			toast.error(tRef.current('toast.canvas.lostTitle'), {
				description: tRef.current('toast.canvas.lostDesc'),
				duration: 2000,
			});
		};

		// Idle-skip (canvas/idleGuard.ts): DRAW repaints only when something changed in the last ~500 ms.
		const idle = createIdleGuard();
		const backdrop = createGateBackdrop();

		const handleContextRestored = () => {
			idle.markDirty();
			console.warn(`[Diorame] Canvas 2D context restored at ${new Date().toISOString()}`);
			toast.success(tRef.current('toast.canvas.restoredTitle'), {
				duration: 2000,
			});
		};

		canvas.addEventListener('contextlost', handleContextLost);
		canvas.addEventListener('contextrestored', handleContextRestored);

		let animationFrameId: number;

		// Render loop — body extracted to canvas/renderPipeline.ts
		const buildRenderContext = (): RenderContext => ({
			...frame,
			state: stateRef.current,
			isDrawing: isDrawingRef.current,
			currentPoints: currentPointsRef.current,
			shapesByZ: scene.shapesByZRef.current, waypoints: scene.waypointsRef.current,
			sortedZs: scene.sortedZsRef.current,
			transformState: transformRef.current,
			poiMarkerSetAtRef,
			orbitRef,
			paperImg: textures.paperImgRef.current,
			risoGrain: textures.risoGrainRef.current,
			grungeImg: textures.grungeImgRef.current,
			particles: particlesRef.current,
			flipButtonsEl: gizmoButtonsRef.current,
			w: containerRef.current?.clientWidth ?? 0,
			h: containerRef.current?.clientHeight ?? 0,
			getActiveZ,
		});

		const render = () => {
			try {
				const rc = buildRenderContext();
				if (idle.shouldRender(rc)) {
					renderStats.count++;
					const snap = backdrop.before(rc);
					renderFrame(ctx, rc);
					const stage = containerRef.current?.parentElement;
					backdrop.after(rc, snap, backdropRef.current, stage?.clientWidth ?? 0, stage?.clientHeight ?? 0);
				}
			} catch (e) {
				console.error('Render loop error', e);
			}
			animationFrameId = requestAnimationFrame(render);
		};

		animationFrameId = requestAnimationFrame(render);
		return () => {
			cancelAnimationFrame(animationFrameId);
			idle.dispose();
			backdrop.release();
			canvas.removeEventListener('contextlost', handleContextLost);
			canvas.removeEventListener('contextrestored', handleContextRestored);
		};
	// eslint-disable-next-line react-hooks/exhaustive-deps -- refs, the same ones for the life of the canvas: nothing restarts the loop
	}, [dispatch]);

	return (
		<>
		{formatGateStyle && <>
			<canvas ref={backdropRef} aria-hidden className="absolute inset-0 z-0 w-full h-full pointer-events-none" />
			<div className="absolute inset-0 z-0 pointer-events-none" style={{ background: T.stage, opacity: GATE_VEIL }} />
		</>}
		<div ref={containerRef} className={cn("absolute inset-0 z-0 overflow-hidden touch-none", state.mode === 'drawing' ? (cursorOverride ? cursorOverride : (state.tool === 'move' ? (gizmoCursor || "cursor-move") : "cursor-crosshair")) : (isFlatView(state) || takesDistanceGesture(state) ? (cursorOverride || "cursor-grab") : "cursor-default"))} style={formatGateStyle ? { touchAction: 'none', ...formatGateStyle } : { touchAction: 'none' }}>
			<canvas ref={canvasRef} data-drawing-canvas tabIndex={0} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerLeave={handlePointerUp} onPointerCancel={resetGestureState} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd} onTouchCancel={handleTouchCancel} className="block w-full h-full" style={{ touchAction: 'none', outline: 'none' }} />
			<GizmoButtons overlayRef={gizmoButtonsRef} stateRef={stateRef} transformRef={transformRef} dispatch={dispatch} allLayers={state.moveAllLayers} />
			<OnboardingOverlay />
		</div>
		</>
	);
};

