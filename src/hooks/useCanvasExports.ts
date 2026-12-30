import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type RefObject } from 'react';
import { toast } from 'sonner';
import { exportAsPNG, exportAsMP4 } from '../components/strata/canvas/exportHandlers';
import { exportAsTimelapse, exportAsCinemaVideo, exportAsSVG, renderAnimationFrames, exportAsPNGSequence, exportAsGIF } from '../components/strata/canvas/exportLazy';
import type { FrameRefs } from '../components/strata/canvas/frameRefs';
import { whenGrungeReady } from '../components/strata/canvas/grungeTexture';
import { shownInPicture } from '../components/strata/canvas/layersZip';
import { liveCanvas } from '../components/strata/canvas/movingPictures';
import { registerOrbitTakeSource } from '../components/strata/canvas/orbitTake';
import { registerThumbnailSource } from '../components/strata/canvas/projectThumbnail';
import { createParticles, type Particle } from '../components/strata/canvas/renderParticles';
import { whenSuperRisoExportReady, watchSuperRisoRecording, fxAtClick } from '../components/strata/canvas/superRiso/exportWait';
import { watchSuperRisoExport } from '../components/strata/canvas/superRiso/failure';
import { PARTICLE_COUNT } from '../constants/renderConstants';
import { useTranslation } from '../i18n';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';
import { getAnimationFrames } from '../utils/animationFrames';
import { flatExportState } from '../utils/formatGate';
import { NEW_INTERFACE } from '../utils/newInterface';
import type { CanvasTextures } from './useCanvasTextures';
import type { GestureRefs } from './useGestureRefs';
import type { SceneIndex } from './useSceneIndex';

/**
 * What leaves the canvas: the exports (state.exportRequest), the thumbnail of the .dior and the take of Órbita. Each one
 * photographs what the live canvas holds at that moment, and renders it away from the live loop.
 */
export function useCanvasExports({ canvasRef, containerRef, state, stateRef, dispatch, scene, textures, grungeMissedByExport, particlesRef, frame, orbitRef, getActiveZ }: {
	canvasRef: RefObject<HTMLCanvasElement>;
	containerRef: RefObject<HTMLDivElement>;
	state: AppState;
	stateRef: MutableRefObject<AppState>;
	dispatch: Dispatch<Action>;
	scene: SceneIndex;
	textures: CanvasTextures;
	grungeMissedByExport: () => void;
	particlesRef: MutableRefObject<Particle[]>;
	frame: FrameRefs;
	orbitRef: GestureRefs['orbitRef'];
	getActiveZ: (layerIndex: number) => number;
}): void {
	const { t } = useTranslation();
	const recordedChunksRef = useRef<Blob[]>([]);

	// What any render away from the live loop needs, photographed now: the exports and the thumbnail add the state and their particles.
	const sceneInputs = useCallback((canvas: HTMLCanvasElement) => ({
		shapesByZ: scene.shapesByZRef.current, waypoints: scene.waypointsRef.current,
		sortedZs: scene.sortedZsRef.current,
		camera: { ...frame.cameraRef.current },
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
			liveCanvas.withStrokes();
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
			// In the new interface, only what the picture shows; if that leaves nothing to write, it is said.
			const isShown = shownInPicture(state), shapes = NEW_INTERFACE ? state.shapes.filter(s => isShown(s.zIndex)) : state.shapes;
			if (NEW_INTERFACE && !shapes.some(s => s.type !== 'image')) toast.warning(t(shapes.length ? 'toast.export.vector.imagesLeftOutTitle' : 'topbar.snapshot.drawingEmpty'));
			exportAsSVG(state.exportRequest, shapes, state.projectName, onFinish, t, state.mode);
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
	}), [canvasRef, particlesRef, sceneInputs, stateRef]);

	// «Grabar toma» of Órbita (canvas/orbitTake.ts): reads the live orbit and state each frame, never writes them.
	useEffect(() => registerOrbitTakeSource(() => ({ orbit: orbitRef.current, state: stateRef.current })), [orbitRef, stateRef]);
}
