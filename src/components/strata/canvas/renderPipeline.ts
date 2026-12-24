import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { RENDER_THROTTLE_MS } from '../../../constants/renderConstants';
import { getOnionGhostZs } from '../../../utils/animationFrames';
import { isFlatView, flatViewCamera } from '../../../utils/flatView';
import { formatDistortOrigin } from '../../../utils/formatGate';
import { CINEMATIC_DEPTH_MULTIPLIER, computeCinematicTick } from './cinematicCamera';
import { depthPositions, depthSpan, depthZ } from '../../../utils/layerDepth';
import type { dofSweepAt } from './dofSweep';
import { applyDofOverPrint, beginDofOverPrint, dofOverPrintEnabled } from './dofOverPrint';
import { drawBackground } from './drawBackground';
import { paintLayersCached } from './drawLayerCache';
import { prepareFrameBuffers } from './frameBuffers';
import { frameFocalLength, resolveFocus } from './frameFocus';
import { drawOverlays } from './frameOverlays';
import { transferAndFinish } from './framePost';
import { frameLayers, frameViewPan } from './frameView';
import { createPixelArtBatch, pixelArtBatchEnabled } from './pixelArtBatch';
import { pixelArtGlFor } from './pixelArtGl';
import { applyRisoV2 } from './postProcessing';
import { quantizePixelArtCamera } from './quantizePixelArtCamera';
import type { PerFrameComputed, RenderContext } from './renderContext';
import { inkFrameOf } from './livingInkFrame';
import { renderLayer } from './renderLayerBody';
import type { SuperRisoInput } from './superRiso/applySuperRiso';
import { isSuperRisoSessionOff } from './superRiso/failure';
import { getSuperRiso } from './superRiso/flag';

export type { RenderContext, TransformRefState } from './renderContext';

// Onion skin opacities. The previous frame (where you came from) is more visible.
const ONION_ALPHA_PREV = 0.40;
const ONION_ALPHA_NEXT = 0.22;

/** The previous and next frames, faint, under the one being drawn. */
function drawOnionSkin(rc: RenderContext, offCtx: CanvasRenderingContext2D, pfc: PerFrameComputed): void {
	const ghosts = getOnionGhostZs(rc.state);
	for (const [layer, alpha] of [[ghosts.prev, ONION_ALPHA_PREV], [ghosts.next, ONION_ALPHA_NEXT]] as const) {
		if (layer === null) continue;
		offCtx.globalAlpha = alpha;
		renderLayer(layer * -BASE_DEPTH_STEP, rc, offCtx, pfc);
		offCtx.globalAlpha = 1.0;
	}
}

/**
 * Tells Super Riso what moved. `motion` and `scene`: what the USER moves (camera without the handheld shake — cameraRef,
 * unquantised, minus lastShakeRef —, optics, a running camera preset, the gizmo) and edits; while none of it changes, preview
 * devices refine to full quality. `anim`: what animates on its own (wiggle, particles, handheld, the stop-motion playback
 * via `playing`, and the step of «Tinta viva»): preview devices re-refine at ≤ 8/s.
 */
function describeMotion(input: SuperRisoInput, rc: RenderContext, FL: number, sweep: ReturnType<typeof dofSweepAt>, renderTime: number): void {
	const state = rc.state;
	const cam = rc.cameraRef.current, sh = rc.lastShakeRef.current, q = (v: number) => Math.round(v * 1e4) / 1e4;
	input.scene = state;
	input.motion = [
		q(cam.x - sh.x), q(cam.y - sh.y), q(cam.z - sh.z), q((cam.rotation || 0) - (sh.r ?? 0)), FL,
		sweep ? sweep.from + sweep.k * (sweep.to - sweep.from) : rc.storyFocusRef.current ?? -1,
		rc.transformState.isActive ? renderTime : 0,
	];
	input.anim = [
		state.postProcessingEnabled.wiggle ? rc.wiggleFrameRef.current : 0,
		state.postProcessingEnabled.particles ? renderTime : 0,
		sh.x, sh.y, sh.z, sh.r ?? 0,
		state.postProcessingEnabled.livingInk ? inkFrameOf(state, rc.accumulatedHandheldTimeRef.current, rc.exportFrame).time : 0,
	];
	input.playing = state.isAnimationMode && state.isAnimationPlaying;
}

/** Moves the clocks and, in CINEMA, leaves the camera ready for the NEXT frame. */
function advanceCinema(rc: RenderContext, pfc: PerFrameComputed): void {
	const state = rc.state;
	const now = Date.now();
	const dt = Math.min((now - rc.lastTimeRef.current) / 1000, 0.1);
	rc.lastTimeRef.current = now;
	if (!pfc.isCinematic) return;

	const tick = computeCinematicTick(
		dt, now,
		rc.accumulatedTimeRef.current, rc.accumulatedHandheldTimeRef.current,
		state.cinematicSpeed ?? 1.0,
		state.cinematicType,
		state.camera,
		// «Espacio»: the cameras travel the depth the layers take up, not their count (the same while none is moved).
		depthSpan(depthPositions(state), state.totalLayers),
		state.isHandheldEnabled,
		state.handheldIntensity,
		pfc.poiX, pfc.poiY, pfc.centerZ,
		rc.orbitRef.current,
		rc.waypoints,
		state.focalLength,
		state.viewZoomOffset,
		state.layerSpacingFactor,
		Math.min(pfc.logicalCenterX, pfc.logicalCenterY) * 2,
	);
	rc.accumulatedTimeRef.current = tick.accumulatedTime;
	rc.accumulatedHandheldTimeRef.current = tick.accumulatedHandheldTime;
	rc.wiggleFrameRef.current = tick.wiggleFrame;
	rc.cameraRef.current = tick.newCamera;
	rc.storyFocusRef.current = tick.focusLayerIndex;
	rc.lastShakeRef.current = tick.newShake;
}

/**
 * Renders one full frame into ctx. The ORDER of what follows is the contract: see REFERENCE.md §10, «Render Pipeline
 * Architecture».
 *
 *   - Optics: camera, focal length, plane in focus
 *   - Buffers, and Super Riso's upload of the previous frame
 *   - 1. Background
 *   - 2. Layers, onto the offscreen canvas
 *   - 3. Post-processing, transfer to ctx and the effects over the whole picture
 *   - 4. Overlays (not when rc.skipCinematicOverlays)
 *   - 5. Tick: writes the camera of the next frame to the refs
 *
 * While drawing it may return without painting (throttle), and then nothing has changed: the caller asks for the next
 * animation frame either way. It writes to the refs of `rc` that renderContext.ts marks as such.
 */
export function renderFrame(
	ctx: CanvasRenderingContext2D,
	rc: RenderContext,
): void {
	const state = rc.state;
	const isCinematic = state.mode === 'cinematic';
	const fxEnabled = isCinematic && state.fxMasterEnabled;
	const isPixelArt = fxEnabled && state.postProcessingEnabled.pixelArt;
	// Flat front view (docs/flat-view-proposal.md): CINEMA's FX on DRAW's projection. Its camera is DRAW's (the active
	// layer), read from the state every frame and never from cameraRef, which the tick writes one frame ahead.
	const isFlat = isFlatView(state);

	const renderTime = performance.now();
	if (rc.isDrawing && state.mode === 'drawing' && renderTime - rc.lastRenderTimeRef.current < RENDER_THROTTLE_MS) {
		return;
	}
	rc.lastRenderTimeRef.current = renderTime;

	// renderScale (S): an HQ export renders the whole raster at S× with the framing untouched, so the centres and the view
	// are multiplied by it and the logical size is not.
	const S = rc.renderScale ?? 1;
	const logicalW = rc.w || ctx.canvas.width;
	const logicalH = rc.h || ctx.canvas.height;
	const w = logicalW * S;
	const h = logicalH * S;

	const pSize = isPixelArt ? Math.max(2, state.postProcessing.pixelArtSize || 4) : 1;
	const currentCamera = isFlat ? flatViewCamera(state) : { ...rc.cameraRef.current };
	// «Espacio»: the layers' depth positions, for everything in this frame that measures a distance. Null (and every
	// number below untouched) while no layer is moved, in DRAW and in a flat animation.
	const positions = isCinematic ? depthPositions(state) : null;
	const poiDepth = positions && state.pointOfInterest ? { ...state.pointOfInterest, z: depthZ(positions, state.pointOfInterest.z) } : state.pointOfInterest;
	const { viewZoomOffset } = quantizePixelArtCamera(
		currentCamera,
		state.viewZoomOffset,
		isPixelArt && !isFlat, // the flat view's drawing must not jump (fx-in-draw.md §3)
		isCinematic,
		poiDepth,
		state.currentLayerIndex,
		state.focalLength,
		pSize,
		logicalW,
		positions ? (i: number) => depthZ(positions, rc.getActiveZ(i)) : rc.getActiveZ,
	);

	const effectiveCameraZ = currentCamera.z + (isCinematic ? viewZoomOffset : 0);
	const FL = frameFocalLength(state, rc.accumulatedTimeRef.current);
	const { fxFocusDist, sweep } = resolveFocus(rc, { isCinematic, isFlat, FL, cameraZ: currentCamera.z, effectiveCameraZ });

	const grainUsed = fxEnabled && state.postProcessingEnabled.grain && state.postProcessing.grain > 0.01;
	const offCtx = prepareFrameBuffers(ctx, rc, { w, h, logicalW, logicalH, S }, grainUsed);

	// Super Riso — loaded on demand the first time the state has it on, in any mode (superRiso/flag.ts); applied only with the FX on. BEFORE any 2D of
	// this frame: with a pipelined level it uploads the previous frame's flatten while nothing 2D is
	// pending (what WebKit waits for). Otherwise superRiso is null and nothing happens here or in
	// phase 3.
	const superRisoLoaded = state.postProcessingEnabled.superRiso && !isSuperRisoSessionOff() ? getSuperRiso() : null;
	const superRiso = fxEnabled ? superRisoLoaded : null;
	const superRisoInput: SuperRisoInput | null = superRiso && {
		settings: state.postProcessing.superRiso,
		isDarkMode: state.isDarkMode,
		isPixelArt,
		shapes: state.shapes,
		hiddenLayers: state.hiddenLayers,
		isLive: !rc.skipCinematicOverlays,
		renderScale: S,
		exportFrame: rc.exportFrame,
		info: { preset: state.cinematicType, speed: state.cinematicSpeed ?? 1 },
	};
	if (superRiso && superRisoInput) superRiso.beginSuperRisoFrame(w, h, superRisoInput);

	// --- 1. Background ---
	drawBackground(ctx, w, h, state.isDarkMode, isPixelArt, rc.paperImg);

	// --- 2. Layers ---
	offCtx.setTransform(1, 0, 0, 1, 0, 0);
	offCtx.clearRect(0, 0, w, h);

	const viewZoom = (state.mode === 'drawing' || isFlat) ? state.drawingZoom : 1;
	const viewPan = frameViewPan(state, rc.accumulatedTimeRef.current, isPixelArt ? pSize : null);
	const activeZ = rc.getActiveZ(state.currentLayerIndex);
	const renderZs = frameLayers(rc, activeZ);

	const camRot = currentCamera.rotation || 0;
	const poi = state.pointOfInterest;
	const poiX = poi ? poi.x : 0;
	const poiY = poi ? poi.y : 0;
	const centerZ = poi ? depthZ(positions, poi.z) * CINEMATIC_DEPTH_MULTIPLIER : ((depthSpan(positions, state.totalLayers) - 1) / 2) * -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER;
	const isArcOrOrbit = (state.cinematicType === 'arc' || state.cinematicType === 'orbit') && isCinematic;
	const dzCenter = isArcOrOrbit ? centerZ - effectiveCameraZ : 0;
	const arcPivotScale = isArcOrOrbit ? FL / (FL + dzCenter) : 0;

	// Stamp the optics this frame is about to be drawn with. HERE and not earlier:
	// currentCamera has been through quantizePixelArtCamera, FL through the zoom
	// override, and the arc/orbit pivot is only known once poi/centerZ are resolved.
	// HERE and not later either: the cinematic tick in phase 5 advances the camera for
	// the NEXT frame, so anything read after it is one frame ahead of the screen.
	rc.drawnFrameRef.current = {
		camera: { x: currentCamera.x, y: currentCamera.y, z: currentCamera.z, rotation: camRot },
		viewZoomOffset,
		focalLength: FL,
		isArcOrOrbit,
		arcPivotScale,
		pivotPoiX: poiX,
		pivotPoiY: poiY,
		cinematicType: state.cinematicType,
		shake: { ...rc.lastShakeRef.current },
	};

	const fxDistortion = (fxEnabled && state.postProcessingEnabled.distortion) ? state.postProcessing.distortion : 0;
	const distortionK = Math.abs(fxDistortion) > 0.01 ? (fxDistortion * -0.8) * (500 / FL) : 0;

	// DoF over Super Riso (?dofprint=0 turns it off): only with Super Riso and DoF on.
	const dofRmax = 30 * state.postProcessing.dof * S;
	const dofPrint = dofOverPrintEnabled() && superRisoInput && state.postProcessingEnabled.dof && dofRmax > 0.5
		? beginDofOverPrint(w, h, dofRmax) : null;

	const pfc: PerFrameComputed = {
		isCinematic, fxEnabled, isPixelArt, pSize,
		currentCamera, effectiveCameraZ, FL, fxFocusDist,
		viewZoom: viewZoom * S, viewPan: { x: viewPan.x * S, y: viewPan.y * S },
		centerXScreen: w / 2, centerYScreen: h / 2, logicalCenterX: logicalW / 2, logicalCenterY: logicalH / 2, w, h,
		camRot, cosR: camRot !== 0 ? Math.cos(camRot) : 1, sinR: camRot !== 0 ? Math.sin(camRot) : 0,
		poiX, poiY, centerZ, isArcOrOrbit, arcPivotScale,
		distortionK,
		distortOrigin: distortionK !== 0 ? formatDistortOrigin(state, viewZoom) : null,
		activeZ,
		wiggleFrame: rc.wiggleFrameRef.current,
		shapePattern: rc.shapePatternRef.current,
		dofPrint,
	};

	// Before the active frame, which composites on top at full opacity. In DRAW composeLayer is a plain drawImage, so the
	// globalAlpha set there has no side effects. Off while exporting: the MP4 recorder captures THIS live canvas, and the
	// re-render exports already force isOnionSkinEnabled = false. Ghosts are an editing aid; no exported video carries them.
	if (!isCinematic && state.isAnimationMode && state.isOnionSkinEnabled && !state.isExporting) drawOnionSkin(rc, offCtx, pfc);

	// Pixel art: the layers are drawn first and their pixel art read afterwards, all at once (pixelArtBatch.ts).
	const pixelBatch = isPixelArt && pixelArtBatchEnabled() && !pixelArtGlFor(state.postProcessing.pixelArtDepth ?? 4) ? createPixelArtBatch() : null;
	// The live DRAW canvas keeps the layers that are not being drawn on (drawLayerCache.ts); everything else paints them all.
	if (!paintLayersCached(ctx, rc, pfc, offCtx, renderZs, (z, base) => renderLayer(z, rc, offCtx, pfc, null, base))) {
		renderZs.forEach(z => {
			renderLayer(z, rc, offCtx, pfc, pixelBatch);
		});
	}
	pixelBatch?.flush();

	// --- 3. Post-processing ---
	// Super Riso — see the start of the frame. When it returns true offCtx is opaque (paper included), so the transfer must
	// not multiply it with the background.
	if (superRisoInput) describeMotion(superRisoInput, rc, FL, sweep, renderTime);
	const superRisoApplied = superRiso !== null && superRisoInput !== null && superRiso.applySuperRiso(offCtx, w, h, superRisoInput);

	// RISO Texture — after Super Riso when both are on (texture over the print).
	if (fxEnabled && state.postProcessingEnabled.riso && state.postProcessing.riso > 0.01 && rc.risoGrain) {
		applyRisoV2(offCtx, w, h, state.postProcessing.riso, rc.risoGrain, rc.helperCanvasRef.current!.getContext('2d')!, S);
	}
	// DoF over the print: the printed sheet, out of focus by depth.
	if (dofPrint) applyDofOverPrint(offCtx, rc.offscreenCanvasRef.current!, dofPrint);

	transferAndFinish(ctx, rc, w, h, fxEnabled, superRisoApplied);

	// --- 4. Overlays ---
	if (!rc.skipCinematicOverlays) drawOverlays(ctx, rc, pfc);

	// --- 5. Tick ---
	advanceCinema(rc, pfc);
}
