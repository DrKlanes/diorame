import React from 'react';
import { BASE_DEPTH_STEP } from '../../../constants/layers';
import { RENDER_THROTTLE_MS, NEAR_CLIP } from '../../../constants/renderConstants';
import { createInkTexture, createGrainNoise } from '../../../utils/canvasUtils';
import type { AppState, Shape, Point, Waypoint } from '../../../types/strataTypes';
import type { Particle } from './renderParticles';
import type { GizmoHandles } from './drawGizmo';
import type { OrbitState } from './cinematicCamera';
import { CINEMATIC_DEPTH_MULTIPLIER, computeCinematicTick } from './cinematicCamera';
import { drawBackground } from './drawBackground';
import { drawGizmo } from './drawGizmo';
import { drawPoiMarker } from './drawPoiMarker';
import { createTransformPoint } from './transformPoint';
import { drawSymmetryAxis } from './drawSymmetryAxis';
import { drawCompositionGuide } from './drawCompositionGuide';
import { drawFormatFrame } from './drawFormatFrame';
import { frameInView } from '../../../utils/formatFrame';
import { isFlatView, flatViewCamera } from '../../../utils/flatView';
import { formatGateApplies, formatGateShift, formatDistortOrigin } from '../../../utils/formatGate';
import { quantizePixelArtCamera } from './quantizePixelArtCamera';
import { dofSweepAt, dofSweepHold, dofSweepLivePhase } from './dofSweep';
import { applyDofOverPrint, beginDofOverPrint, dofOverPrintEnabled, type DofPrintFrame } from './dofOverPrint';
import {
	applyRisoV2,
	applyChromaticAberration,
	applyVignette,
	applyGrain,
	applyGrunge,
} from './postProcessing';
import { renderLayer } from './renderLayerBody';
import { paintLayersCached } from './drawLayerCache';
import { createPixelArtBatch, pixelArtBatchEnabled } from './pixelArtBatch';
import { pixelArtGlFor } from './pixelArtGl';
import { getOnionGhostZs } from '../../../utils/animationFrames';
import { getSuperRiso } from './superRiso/flag';
import { isSuperRisoSessionOff } from './superRiso/failure';
import type { SuperRisoInput } from './superRiso/applySuperRiso';
import { seededRandom, GRAIN_FRAME_SEED } from '../../../utils/seededRandom';

// Onion skin composite opacities. Prev (where you came from) is more visible.
// These constants are intentionally named for easy visual tuning.
const ONION_ALPHA_PREV = 0.40;
const ONION_ALPHA_NEXT = 0.22;

/**
 * Move tool's transform state (shape of transformRef.current in StrataCanvas L144).
 * Inline-defined here because StrataCanvas owns the ref and renderPipeline reads it.
 */
export type TransformRefState = {
	isActive: boolean;
	mode: 'none' | 'move' | 'scale_tl' | 'scale_tr' | 'scale_br' | 'scale_bl' | 'rotate' | 'scale_t' | 'scale_b' | 'scale_l' | 'scale_r';
	startP: { x: number; y: number };
	startTransform: { x: number; y: number; scale: number; rotation: number; scaleX?: number; scaleY?: number };
	centerX: number;
	centerY: number;
	// null means "no bounding box for the active layer" — the state before the sync
	// effect has run, and whenever the layer has no visible pixels. Every consumer
	// already handles it: drawGizmo gates on it (early return), handleFlip and
	// handleCenterLayer guard with `if (!bb) return`. cx/cy are the box centre,
	// computed by getLayerBoundingBox alongside the bounds and read by drawGizmo to
	// place the four mid-edge handles.
	layerBB: { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number } | null;
	currentTransform: { x: number; y: number; scale: number; rotation: number; scaleX?: number; scaleY?: number };
	// The box holds every layer («Todas las capas», v3.31.72): the text of its label. Absent = the active layer's box.
	sceneLabel?: string;
	// Screen-space drag dead-zone (see canvas/moveGizmoInteraction.ts, isDragEngaged).
	// false until the pointer has travelled far enough from startP; true for the rest
	// of the gesture once it does (hysteresis — never re-checked downward). Gates
	// whether pointermove writes currentTransform at all, so an accidental sub-pixel
	// click never deforms the preview or reaches the pointerup significance check.
	engaged: boolean;
};

/**
 * The optics a frame was ACTUALLY drawn with — not what AppState holds.
 *
 * Three things drift apart from `state` while CINEMA runs, and every one of them
 * silently poisoned the framing double-click:
 *
 *   1. camera — the cinematic tick writes `cameraRef.current` every frame and NOTHING
 *      writes it back to `state.camera`, which is frozen at {0,0,500} from the moment
 *      CINEMA is entered (ControlsV2). Un-projecting a click with that frozen camera
 *      while the image was drawn with the live one is a systematic error that changes
 *      as the camera animates — the lottery, and it happens with a single layer too.
 *   2. focalLength — the `zoom` preset overrides it per frame with an exponential
 *      sweep (1250 → 40000). `state.focalLength` never learns.
 *   3. viewZoomOffset / camera — quantizePixelArtCamera mutates both in pixel-art mode.
 *
 * Reading the raw `cameraRef` would fix only the first, and even then one frame late:
 * the tick runs in phase 5, AFTER drawing, so once a frame ends the ref already holds
 * the NEXT frame's camera. Stamping the values mid-frame instead — after quantisation
 * and after the FL override, before anything is painted — makes the record exactly the
 * frame on screen, with no lag to reason about.
 */
export type DrawnFrameOptics = {
	camera: { x: number; y: number; z: number; rotation: number };
	viewZoomOffset: number;
	focalLength: number;
	// Arc/orbit pivot, as applied to THIS frame. transformPoint shifts every point by
	// (camera − poi)·arcPivotScale on those two presets, and the inverse has to undo
	// exactly that shift.
	//
	// There is no circular dependency here, which is what made this look harder than it
	// is: the pivot uses the POI that was ALREADY in state when the frame was drawn, not
	// the one the click is about to compute. That old POI is fully known at click time,
	// so the undo is one subtraction — no iteration, no convergence to worry about.
	isArcOrOrbit: boolean;
	arcPivotScale: number;
	pivotPoiX: number;
	pivotPoiY: number;
	/** Only 'orbit' pivots vertically; 'arc' shifts in X alone. */
	cinematicType: string;
	/** Handheld shake, already folded into `camera` — transformPoint subtracts it back
	 *  out to recover the ideal camera before pivoting, so the inverse must too. */
	shake: { x: number; y: number };
};

/**
 * RenderContext bundles every input that renderFrame and renderLayer need:
 * AppState snapshot, refs (some read-only, some written by the pipeline),
 * frame-persistent state refs (the 5 migrated from useEffect-local `let`),
 * canvas refs (passed as refs, not snapshots, so lazy-resize works), asset
 * refs, dimensions, and optional animation overrides.
 *
 * Canvas refs are MutableRefObject (not snapshots) for two reasons:
 *   1. Lazy creation (e.g. pixelCanvasRef can start null and be filled in
 *      by ensureCanvas mid-frame).
 *   2. Resize: ensureCanvas resizes .width/.height in place but the
 *      canvas element identity is preserved across frames.
 *
 * Refs marked WRITE are mutated by renderFrame (cinematic tick, throttle,
 * drawGizmo return, noiseCanvas re-init on resize, frame-persistent state).
 * The caller (StrataCanvas) must accept that these refs change across
 * frames.
 */
export type RenderContext = {
	// AppState snapshot + transient ref snapshots (read-only inputs)
	state: AppState;
	isDrawing: boolean;
	currentPoints: Point[];
	shapesByZ: Map<number, Shape[]>;
	waypoints: Waypoint[];
	sortedZs: number[];
	transformState: TransformRefState;

	// Read-write refs (WRITE in fase 5 / throttle / drawGizmo)
	cameraRef: React.MutableRefObject<{ x: number; y: number; z: number; rotation: number }>;
	// Storytelling rack-focus target written by the cinematic tick (fase 5), read by the DoF
	// focus block next frame. null for every non-storytelling preset → manual focus untouched.
	storyFocusRef: React.MutableRefObject<number | null>;
	lastShakeRef: React.MutableRefObject<{ x: number; y: number; z: number; r?: number }>;
	transformHandlesRef: React.MutableRefObject<GizmoHandles | null>;
	// The projection parameters this frame was ACTUALLY drawn with, stamped mid-frame
	// (see DrawnFrameOptics). Written every frame, read by the CINEMA double-click so
	// its inverse undoes the exact frame the user is looking at.
	drawnFrameRef: React.MutableRefObject<DrawnFrameOptics | null>;
	// performance.now() at the moment the POI was last set, driving the framing
	// marker's fade (canvas/drawPoiMarker.ts). Read-only here — StrataCanvas stamps
	// it from an effect on state.pointOfInterest. 0 means "never set", which the
	// marker reads as long expired and skips.
	poiMarkerSetAtRef: React.MutableRefObject<number>;
	lastRenderTimeRef: React.MutableRefObject<number>;
	orbitRef: React.MutableRefObject<OrbitState>;

	// Frame-persistent state refs (migrated from useEffect-local `let`)
	accumulatedTimeRef: React.MutableRefObject<number>;
	accumulatedHandheldTimeRef: React.MutableRefObject<number>;
	lastTimeRef: React.MutableRefObject<number>;
	wiggleFrameRef: React.MutableRefObject<number>;
	shapePatternRef: React.MutableRefObject<CanvasPattern | null>;

	// Canvas refs (passed as refs for lazy-create / resize semantics)
	offscreenCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
	helperCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
	compositionCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
	pixelCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
	tempCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
	noiseCanvasRef: React.MutableRefObject<HTMLCanvasElement | null>;

	// Asset refs (snapshots — loaded async between frames, never mid-frame)
	paperImg: HTMLImageElement | null;
	risoGrain: HTMLCanvasElement | null;
	grungeImg: HTMLImageElement | null;
	particles: Particle[];

	// DOM ref for flip buttons overlay (positioned by drawGizmo as a side effect)
	flipButtonsEl: HTMLDivElement | null;

	// Container dimensions (resolved by caller from containerRef.current?.clientWidth/Height)
	w: number;
	h: number;

	// getActiveZ — small helper closure passed because it's used by both renderPipeline (POI)
	// and inside quantizePixelArtCamera. Stays in StrataCanvas for now (10b decides).
	getActiveZ: (layerIndex: number) => number;

	// --- Animation overrides (all optional, default = current behavior) ---
	// If present, use this array instead of deriving from sortedZs + activeZ injection.
	renderZsOverride?: number[];
	// If true, skip the live-stroke phase inside renderLayer.
	skipLiveStroke?: boolean;
	// If true, skip Fase 4 (drawGizmo + drawSymmetryAxis + drawCompositionGuide).
	skipCinematicOverlays?: boolean;
	// Render scale multiplier (HQ export). Default 1 = live behavior. When >1,
	// the raster (canvas + every offscreen buffer + FX) is dimensioned to S·w × S·h
	// and the projection is scaled by S so the framing is identical at S× resolution.
	// S=1 collapses every derived formula to today's values (byte-identical).
	renderScale?: number;
	// GIF / PNG-sequence: which frame of the export this render is. Super Riso derives its reprint
	// seed from it (deterministic exports). Absent = live, or a single-frame export.
	exportFrame?: ExportFrame;
};

/** Frame `index` of `count` in an export played at `fps`. */
export type ExportFrame = { index: number; count: number; fps: number };

/**
 * Per-frame computed values: derived once per renderFrame call and passed
 * to every renderLayer invocation in that frame to avoid recomputation.
 */
export type PerFrameComputed = {
	// Mode flags
	isCinematic: boolean;
	fxEnabled: boolean;
	isPixelArt: boolean;
	pSize: number;

	// Camera / optics
	currentCamera: { x: number; y: number; z: number; rotation: number };
	effectiveCameraZ: number;
	FL: number;
	fxFocusDist: number;

	// Viewport (screen space)
	viewZoom: number;
	viewPan: { x: number; y: number };
	centerXScreen: number;
	centerYScreen: number;
	// Logical (unscaled) center — used by lens distortion so it stays identical at
	// any renderScale. Equals centerXScreen/centerYScreen when renderScale === 1.
	logicalCenterX: number;
	logicalCenterY: number;
	w: number;
	h: number;

	// Camera rotation precomputed
	camRot: number;
	cosR: number;
	sinR: number;

	// POI / arc-orbit
	poiX: number;
	poiY: number;
	centerZ: number;
	isArcOrOrbit: boolean;
	arcPivotScale: number;

	// Distortion
	distortionK: number;
	// Its centre with the 3D Formato gate (v3.29.20, formatDistortOrigin): the frame's. Null: the camera axis.
	distortOrigin: { x: number; y: number } | null;

	// Active layer for live stroke
	activeZ: number;

	// Wiggle source (snapshot of wiggleFrameRef.current for this frame)
	wiggleFrame: number;

	// Shape pattern (snapshot of shapePatternRef.current for this frame)
	shapePattern: CanvasPattern | null;

	// DoF over Super Riso (v3.29.13 default, ?dofprint=0 off): the frame's blur masks, or null (the per-layer DoF).
	dofPrint: DofPrintFrame | null;
};

/**
 * ensureCanvas — lazy create + resize. Mirrored from StrataCanvas's local
 * helper. Identical implementation. Internal to this module.
 */
const ensureCanvas = (
	ref: { current: HTMLCanvasElement | null },
	w: number,
	h: number,
): HTMLCanvasElement => {
	if (!ref.current) ref.current = document.createElement('canvas');
	// A canvas truncates a fractional size: compare with what it can hold, or a fractional w resets it every frame (v3.25.18).
	if (ref.current.width !== Math.floor(w) || ref.current.height !== Math.floor(h)) {
		ref.current.width = w; ref.current.height = h;
	}
	return ref.current;
};

/**
 * Renders one full frame into ctx.
 *
 * Phases:
 *   - Setup: throttle check + pSize derivation
 *   - Cam A: quantizePixelArtCamera
 *   - Cam B: FL zoom math + dynamic focus distance
 *   - Buffers: resize + ensureCanvas batch
 *   - Pre-compute PerFrameComputed
 *   - Fase 1: drawBackground
 *   - Viewport: viewZoom, viewPan, camRot, POI, arc/orbit, distortion
 *   - Fase 2: renderZs.forEach → renderLayer per layer
 *   - Fase 3: post-processing (Riso, CA, Vignette, Grain, Grunge)
 *   - Fase 4: overlays (Gizmo + POI marker + Symmetry Axis + Composition Guide) — SKIPPED when rc.skipCinematicOverlays
 *   - Fase 5: cinematic tick + write-back to refs
 *
 * SIDE EFFECTS:
 *   - Paints into ctx
 *   - Mutates rc.lastRenderTimeRef (throttle update)
 *   - Mutates rc.cameraRef (cinematic tick)
 *   - Mutates rc.lastShakeRef (cinematic tick)
 *   - Mutates rc.transformHandlesRef (drawGizmo return)
 *   - Mutates rc.noiseCanvasRef (resize re-init)
 *   - Mutates the 5 frame-persistent state refs (accumulatedTime etc.)
 *   - Mutates canvas .width/.height on resize
 *
 * NOTE: throttle early-return is signalled by EARLY RETURN with no side
 * effects. The caller is expected to call requestAnimationFrame either way.
 *
 * @param ctx Main canvas 2D context
 * @param rc  RenderContext bundling refs, state, overrides
 */
export function renderFrame(
	ctx: CanvasRenderingContext2D,
	rc: RenderContext,
): void {
	const currentState = rc.state;
	const isDrawing = rc.isDrawing;
	const currentPoints = rc.currentPoints;
	const isCinematic = currentState.mode === 'cinematic';
	const fxEnabled = isCinematic && currentState.fxMasterEnabled;
	const isPixelArt = fxEnabled && currentState.postProcessingEnabled.pixelArt;
	// Flat front view (v3.26.73, docs/flat-view-proposal.md): CINEMA's FX on DRAW's projection. Its camera is DRAW's
	// (the active layer), read from the state every frame and never from cameraRef, which the tick writes one frame ahead.
	const isFlat = isFlatView(currentState);

	// Throttle rendering during drawing for better performance
	const renderTime = performance.now();
	const timeSinceLastRender = renderTime - rc.lastRenderTimeRef.current;
	if (isDrawing && currentState.mode === 'drawing' && timeSinceLastRender < RENDER_THROTTLE_MS) {
		return;
	}
	rc.lastRenderTimeRef.current = renderTime;

	// Quantization Logic for Pixel Art
	// Derived from Pixel Art Size to ensure 1:1 pixel stability
	const pSize = (isPixelArt) ? Math.max(2, currentState.postProcessing.pixelArtSize || 4) : 1;

	let currentCamera = isFlat ? flatViewCamera(currentState) : { ...rc.cameraRef.current };
	let viewZoomOffset = currentState.viewZoomOffset;

	const canvas = ctx.canvas;

	viewZoomOffset = quantizePixelArtCamera(
		currentCamera,
		viewZoomOffset,
		isPixelArt && !isFlat, // the flat view's drawing must not jump (fx-in-draw.md §3)
		isCinematic,
		currentState.pointOfInterest,
		currentState.currentLayerIndex,
		currentState.focalLength,
		pSize,
		rc.w || canvas.width,
		rc.getActiveZ,
	).viewZoomOffset;

	const effectiveCameraZ = currentCamera.z + (isCinematic ? viewZoomOffset : 0);
	let FL = currentState.focalLength;

	if (isCinematic && currentState.cinematicType === 'zoom') {
		// Exponential Zoom for smooth visual flow
		// Range: ~78mm (1250) to ~2500mm (40000)
		const minFL = 1250;
		const maxFL = 40000;
		const ratio = maxFL / minFL;
		const sineNorm = (Math.sin(rc.accumulatedTimeRef.current * 0.4) + 1) / 2;
		FL = minFL * Math.pow(ratio, sineNorm);
	}

	// Stamp the optics this frame is about to be drawn with. HERE and not earlier:
	// currentCamera has been through quantizePixelArtCamera and FL through the zoom
	// override, so from this line on these are the numbers the artwork is painted with.
	// HERE and not later either: the cinematic tick in phase 5 advances the camera for
	// the NEXT frame, so anything read after it is one frame ahead of the screen.

	// Dynamic Focus Logic
	let fxFocusDist = isCinematic ? currentState.postProcessing.focusDist : 800;

	// Distance from the camera to a layer's plane (a pinned 3D layer keeps its own distance).
	const layerFocusDist = (idx: number): number => {
		const baseZ = idx * -BASE_DEPTH_STEP * currentState.layerSpacingFactor;
		const isLocked3D = currentState.locked3DLayers.includes(idx);
		const shapeZ = (!isCinematic || isLocked3D) ? baseZ : baseZ * CINEMATIC_DEPTH_MULTIPLIER;
		return shapeZ - (isLocked3D ? 0 : effectiveCameraZ);
	};
	// DoF «Barrido» (canvas/dofSweep.ts): pinned layers stay out — they are not in the depth stack (their plane does not move
	// with the camera), so a pull to one crossed the other layers' depths and read as a bounce. Wins over the free plane, the lock and Storytelling's rack focus. Not in the
	// stop-motion animation, where the layers are frames. Nothing is written to the state; null → the code below as before.
	const sweepLayers = (isCinematic && currentState.postProcessing.focusSweep === 1 && currentState.postProcessingEnabled.dof && !currentState.isAnimationMode)
		? rc.sortedZs
			.filter(z => (rc.shapesByZ.get(z)?.length ?? 0) > 0)
			.map(z => Math.round(Math.abs(z / BASE_DEPTH_STEP)))
			.filter(i => i < currentState.totalLayers && !currentState.hiddenLayers.includes(i) && !currentState.locked3DLayers.includes(i))
			.sort((a, b) => a - b)
		: null;
	const sweepHold = dofSweepHold(currentState.postProcessing.focusSweepHold);
	const sweep = sweepLayers ? dofSweepAt(rc.exportFrame
		? rc.accumulatedHandheldTimeRef.current / sweepHold
		: dofSweepLivePhase(rc.accumulatedHandheldTimeRef.current, sweepHold), sweepLayers) : null;

	if (sweep) {
		// Never behind the lens: a layer the camera has flown past (Yoyo, Adelante…) is not drawn (renderLayerBody's
		// NEAR_CLIP), so the plane stops at the near clip until the sweep comes back in front. A clamp, so it stays continuous.
		fxFocusDist = Math.max(NEAR_CLIP - FL, layerFocusDist(sweep.from) + (layerFocusDist(sweep.to) - layerFocusDist(sweep.from)) * sweep.k);
	} else if (isCinematic && currentState.postProcessing.focusTargetLayer !== undefined && currentState.postProcessing.focusTargetLayer !== -1) {
		// Storytelling rack-focus override: when the tour is active AND DoF is on, the lock
		// follows the tour's current (fractional) layer instead of the manual choice. Pure
		// render-time decision — state.focusTargetLayer is NEVER mutated, so the manual lock
		// restores itself on exit. storyFocusRef is null for every other preset / n===0, so
		// outside this exact gate the targetIdx is byte-identical to before.
		const storyFocus = (currentState.cinematicType === 'storytelling' && currentState.postProcessingEnabled.dof)
			? rc.storyFocusRef.current
			: null;
		const targetIdx = storyFocus !== null ? storyFocus : currentState.postProcessing.focusTargetLayer;
		if (targetIdx >= 0 && targetIdx < currentState.totalLayers) {
		   // Calculate distance from camera to target layer
		   fxFocusDist = layerFocusDist(targetIdx);
		}
	}

	// Flat CINEMA animation (isAnimationFlatZ): every layer shares the same dz =
	// currentCamera.z - effectiveCameraZ (shapeZ=0, camZ=effectiveCameraZ-currentCamera.z).
	// There is no depth separation to blur around, so DoF must be neutral (dofBlur = 0).
	// Setting fxFocusDist = dz_flat ensures Math.abs(layerAvgZ - fxFocusDist) = 0 for all layers.
	// The flat view's animation (v3.26.76) always takes this path: each frame is a layer at another depth, so per-layer
	// fog and DoF would flicker on playback; renderLayerBody gives its layers the same uniform dz.
	if (isCinematic && currentState.isAnimationMode && (currentState.isAnimationFlatZ || isFlat)) {
		fxFocusDist = currentCamera.z - effectiveCameraZ;
	}

	// --- Resize Handling ---
	// renderScale (S): HQ export renders the whole raster at S× while keeping the
	// projection framing identical (logicalCenterX/Y + pfc viewZoom·S / viewPan·S).
	// S=1 (the default for the live RAF and every existing export) makes w === logicalW,
	// so every formula below collapses to today's values — byte-identical behavior.
	const S = rc.renderScale ?? 1;
	const logicalW = rc.w || canvas.width;
	const logicalH = rc.h || canvas.height;
	const w = logicalW * S;
	const h = logicalH * S;
	// The grain noise's only reader is applyGrain (phase 3), under exactly this condition.
	const grainUsed = fxEnabled && currentState.postProcessingEnabled.grain && currentState.postProcessing.grain > 0.01;
	// Compared with the size the canvas can hold (it truncates): with a fractional w·S (renderRectSnapshot's half pixel)
	// the old `!== w` was true on every render, so a canvas rendered repeatedly re-created its noise and ink texture
	// each time (v3.25.18). A fresh canvas and an integer size take this branch exactly as before.
	if (canvas.width !== Math.floor(w) || canvas.height !== Math.floor(h)) {
		canvas.width = w; canvas.height = h;
		// Re-init noise — only when the grain is drawn (v3.25.18; logical size: tens of MP in a «Dibujo completo»
		// export). Ink texture and grain have fixed seeds of their own (v3.28.5, canvasUtils).
		if (grainUsed) {
			const nc = createGrainNoise(logicalW, logicalH, S);
			if (nc) rc.noiseCanvasRef.current = nc;
		} else {
			rc.noiseCanvasRef.current = null;
		}

		const patC = createInkTexture(S);
		if (patC) rc.shapePatternRef.current = ctx.createPattern(patC, 'repeat');
	}

	// Ensure Buffers
	ensureCanvas(rc.offscreenCanvasRef, w, h);
	ensureCanvas(rc.helperCanvasRef, w, h);
	ensureCanvas(rc.compositionCanvasRef, w, h);

	ensureCanvas(rc.tempCanvasRef, w, h);
	ensureCanvas(rc.pixelCanvasRef, Math.ceil(w / 4), Math.ceil(h / 4)); // Init small, resize later if needed

	if (grainUsed && !rc.noiseCanvasRef.current) rc.noiseCanvasRef.current = createGrainNoise(logicalW, logicalH, S);
	if (!rc.shapePatternRef.current) {
		const patC = createInkTexture(S);
		if (patC) rc.shapePatternRef.current = ctx.createPattern(patC, 'repeat');
	}

	const offCtx = rc.offscreenCanvasRef.current!.getContext('2d')!;

	// Super Riso — loaded on demand the first time the state has it on, in any mode (superRiso/flag.ts); applied only with the FX on. BEFORE any 2D of
	// this frame: with a pipelined level it uploads the previous frame's flatten while nothing 2D is
	// pending (what WebKit waits for). Otherwise superRiso is null and nothing happens here or in
	// phase 3.
	const superRisoLoaded = currentState.postProcessingEnabled.superRiso && !isSuperRisoSessionOff() ? getSuperRiso() : null;
	const superRiso = fxEnabled ? superRisoLoaded : null;
	const superRisoInput: SuperRisoInput | null = superRiso && {
		settings: currentState.postProcessing.superRiso,
		isDarkMode: currentState.isDarkMode,
		isPixelArt,
		shapes: currentState.shapes,
		hiddenLayers: currentState.hiddenLayers,
		isLive: !rc.skipCinematicOverlays,
		renderScale: S,
		exportFrame: rc.exportFrame,
		info: { preset: currentState.cinematicType, speed: currentState.cinematicSpeed ?? 1 },
	};
	if (superRiso && superRisoInput) superRiso.beginSuperRisoFrame(w, h, superRisoInput);

	// --- 1. Background ---
	drawBackground(ctx, w, h, currentState.isDarkMode, isPixelArt, rc.paperImg);

	// viewport calc — feeds layer loop and gizmo
	const viewZoom = (currentState.mode === 'drawing' || isFlat) ? currentState.drawingZoom : 1;
	let viewPan = (currentState.mode === 'drawing' || isFlat) ? currentState.drawingPan : { x: 0, y: 0 };

	// Ensure viewPan exists
	if (!viewPan) viewPan = { x: 0, y: 0 };

	if (currentState.mode === 'cinematic' && currentState.cinematicType === 'arc') {
		// Extremely subtle sway for Arc shot
		// Reduced amplitude (50 -> 15) and speed (0.3 -> 0.2) to avoid distracting from the focused layer
		viewPan = { x: Math.sin(rc.accumulatedTimeRef.current * 0.2) * 15, y: 0 };
	}

	// Formato in the 3D presets (v3.29.17, utils/formatGate.ts): the canvas is the frame wherever it sits on the stage; this
	// keeps the scene where the full view would put it. null without a frame, in DRAW and in the flat view.
	const gateShift = formatGateShift(currentState);
	if (gateShift) viewPan = { x: viewPan.x + gateShift.x, y: viewPan.y + gateShift.y };

	// Quantize View Pan (Screen Space)
	if (isPixelArt) {
		viewPan = {
			x: Math.round(viewPan.x / pSize) * pSize,
			y: Math.round(viewPan.y / pSize) * pSize
		};
	}

	const centerXScreen = w / 2;
	const centerYScreen = h / 2;
	const logicalCenterX = logicalW / 2;
	const logicalCenterY = logicalH / 2;

	// --- 2. Render Layers ---
	offCtx.setTransform(1, 0, 0, 1, 0, 0);
	offCtx.clearRect(0, 0, w, h);

	// Use cached shapes map for better performance
	const currentShapesByZ = rc.shapesByZ;
	const currentSortedZs = rc.sortedZs;

	const activeZ = rc.getActiveZ(currentState.currentLayerIndex);
	let renderZs = currentSortedZs;
	// Inject current active Z if drawing and not yet in list
	if (isDrawing && currentPoints.length > 0 && !currentShapesByZ.has(activeZ)) {
		renderZs = [...renderZs, activeZ].sort((a, b) => b - a);
	}

	// Animation override: use the explicit z list when provided
	if (rc.renderZsOverride) {
		renderZs = rc.renderZsOverride;
	}

	// In animation mode: show the current frame layer + any pinned layers (locked3D)
	// as persistent background/overlay. Pinned layers are excluded from getAnimationFrames
	// (not frames of the flipbook) but always rendered in every frame, at their natural
	// stack position. Does not affect hiddenLayers (user-managed visibility state).
	// In CINEMA + anim + zero-Z OFF: real depth for frame, pinned layers fixed (isLocked3D).
	// In CINEMA + anim + zero-Z ON: single frame + pinned layers, all flattened.
	if (currentState.isAnimationMode) {
		const frameZ = currentState.currentLayerIndex * -BASE_DEPTH_STEP;
		const pinnedSet = new Set(currentState.locked3DLayers.map(i => i * -BASE_DEPTH_STEP));
		renderZs = renderZs.filter(z => z === frameZ || pinnedSet.has(z));
	}

	const camRot = currentCamera.rotation || 0;
	const cosR = camRot !== 0 ? Math.cos(camRot) : 1;
	const sinR = camRot !== 0 ? Math.sin(camRot) : 0;

	const poi = currentState.pointOfInterest;
	const poiX = poi ? poi.x : 0;
	const poiY = poi ? poi.y : 0;
	const centerZ = poi ? poi.z * CINEMATIC_DEPTH_MULTIPLIER : ((currentState.totalLayers - 1) / 2) * -BASE_DEPTH_STEP * CINEMATIC_DEPTH_MULTIPLIER;

	const isArcOrOrbit = (currentState.cinematicType === 'arc' || currentState.cinematicType === 'orbit') && isCinematic;
	const dzCenter = isArcOrOrbit ? centerZ - effectiveCameraZ : 0;
	const arcPivotScale = isArcOrOrbit ? FL / (FL + dzCenter) : 0;

	// Stamp the optics this frame is about to be drawn with. HERE and not earlier:
	// currentCamera has been through quantizePixelArtCamera, FL through the zoom
	// override, and the arc/orbit pivot is only known once poi/centerZ are resolved.
	// HERE and not later either: the cinematic tick in phase 5 advances the camera for
	// the NEXT frame, so anything read after it is one frame ahead of the screen.
	rc.drawnFrameRef.current = {
		camera: { x: currentCamera.x, y: currentCamera.y, z: currentCamera.z, rotation: currentCamera.rotation || 0 },
		viewZoomOffset,
		focalLength: FL,
		isArcOrOrbit,
		arcPivotScale,
		pivotPoiX: poiX,
		pivotPoiY: poiY,
		cinematicType: currentState.cinematicType,
		shake: { ...rc.lastShakeRef.current },
	};

	const fxDistortion = (fxEnabled && currentState.postProcessingEnabled.distortion) ? currentState.postProcessing.distortion : 0;
	const distortionK = Math.abs(fxDistortion) > 0.01 ? (fxDistortion * -0.8) * (500 / FL) : 0;

	// DoF over Super Riso (v3.29.11; default since v3.29.13, ?dofprint=0 turns it off): only with Super Riso and DoF on.
	const dofRmax = 30 * currentState.postProcessing.dof * S;
	const dofPrint = dofOverPrintEnabled() && superRisoInput && currentState.postProcessingEnabled.dof && dofRmax > 0.5
		? beginDofOverPrint(w, h, dofRmax) : null;

	// Build PerFrameComputed
	const pfc: PerFrameComputed = {
		isCinematic, fxEnabled, isPixelArt, pSize,
		currentCamera, effectiveCameraZ, FL, fxFocusDist,
		viewZoom: viewZoom * S, viewPan: { x: viewPan.x * S, y: viewPan.y * S },
		centerXScreen, centerYScreen, logicalCenterX, logicalCenterY, w, h,
		camRot, cosR, sinR,
		poiX, poiY, centerZ, isArcOrOrbit, arcPivotScale,
		distortionK,
		distortOrigin: distortionK !== 0 ? formatDistortOrigin(currentState, viewZoom) : null,
		activeZ,
		wiggleFrame: rc.wiggleFrameRef.current,
		shapePattern: rc.shapePatternRef.current,
		dofPrint,
	};

	// Onion skin: render prev/next ghost frames at reduced opacity BEFORE the
	// active frame so the active frame always composites on top at full opacity.
	// Active in DRAW + animation mode + onion enabled (including during playback).
	// In DRAW mode fxEnabled=false, so composeLayer reduces to a plain drawImage
	// that respects the offCtx.globalAlpha we set here — no side effects.
	// Off while exporting (isExporting: REQUEST_EXPORT → FINISH_EXPORT): the MP4 recorder
	// captures THIS live canvas, and the re-render exports (GIF / PNG-sequence / HQ) already
	// force isOnionSkinEnabled=false. Ghosts are an editing aid; no exported video carries them.
	if (!isCinematic && currentState.isAnimationMode
			&& currentState.isOnionSkinEnabled && !currentState.isExporting) {
		const ghosts = getOnionGhostZs(currentState);
		if (ghosts.prev !== null) {
			offCtx.globalAlpha = ONION_ALPHA_PREV;
			renderLayer(ghosts.prev * -BASE_DEPTH_STEP, rc, offCtx, pfc);
			offCtx.globalAlpha = 1.0;
		}
		if (ghosts.next !== null) {
			offCtx.globalAlpha = ONION_ALPHA_NEXT;
			renderLayer(ghosts.next * -BASE_DEPTH_STEP, rc, offCtx, pfc);
			offCtx.globalAlpha = 1.0;
		}
	}

	// Pixel art: the layers are drawn first and their pixel art read afterwards, all at once (pixelArtBatch.ts).
	const pixelBatch = isPixelArt && pixelArtBatchEnabled() && !pixelArtGlFor(currentState.postProcessing.pixelArtDepth ?? 4) ? createPixelArtBatch() : null;
	// The live DRAW canvas keeps the layers that are not being drawn on (drawLayerCache.ts); everything else paints them all.
	if (!paintLayersCached(ctx, rc, pfc, offCtx, renderZs, (z, base) => renderLayer(z, rc, offCtx, pfc, null, base))) {
		renderZs.forEach(z => {
			renderLayer(z, rc, offCtx, pfc, pixelBatch);
		});
	}
	pixelBatch?.flush();

	// --- 3. Final Composition ---

	// Super Riso — see the start of the frame. When it returns true offCtx is opaque (paper
	// included), so the transfer must not multiply it with the background. motion + scene: what the
	// USER moves (camera without the handheld shake — cameraRef, unquantised, minus lastShakeRef —,
	// optics, a running camera preset, the gizmo) and edits; while none of it changes, preview devices
	// refine to full quality. anim: what animates on its own (wiggle, particles, handheld, and the
	// stop-motion playback via `playing`): preview devices re-refine at ≤ 8/s (v3.20.15).
	if (superRisoInput) {
		const cam = rc.cameraRef.current, sh = rc.lastShakeRef.current, q = (v: number) => Math.round(v * 1e4) / 1e4;
		superRisoInput.scene = currentState;
		superRisoInput.motion = [
			q(cam.x - sh.x), q(cam.y - sh.y), q(cam.z - sh.z), q((cam.rotation || 0) - (sh.r ?? 0)), FL, sweep ? sweep.from + sweep.k * (sweep.to - sweep.from) : rc.storyFocusRef.current ?? -1,
			rc.transformState.isActive ? renderTime : 0,
		];
		superRisoInput.anim = [
			currentState.postProcessingEnabled.wiggle ? pfc.wiggleFrame : 0,
			currentState.postProcessingEnabled.particles ? renderTime : 0,
			sh.x, sh.y, sh.z, sh.r ?? 0,
		];
		superRisoInput.playing = currentState.isAnimationMode && currentState.isAnimationPlaying;
	}
	const superRisoApplied = superRiso !== null && superRisoInput !== null && superRiso.applySuperRiso(offCtx, w, h, superRisoInput);

	// RISO Texture — after Super Riso when both are on (texture over the print); alone, the same pixels as before.
	if (fxEnabled && currentState.postProcessingEnabled.riso && currentState.postProcessing.riso > 0.01 && rc.risoGrain) {
		applyRisoV2(offCtx, w, h, currentState.postProcessing.riso, rc.risoGrain, rc.helperCanvasRef.current!.getContext('2d')!, S);
	}
	// DoF over the print (v3.29.11): the printed sheet, out of focus by depth.
	if (dofPrint) applyDofOverPrint(offCtx, rc.offscreenCanvasRef.current!, dofPrint);

	// Chromatic Aberration & Transfer to Main
	const caInt = currentState.postProcessing.chromaticAberration;
	const useCA = fxEnabled && currentState.postProcessingEnabled.chromaticAberration && caInt > 0.01;

	ctx.globalCompositeOperation = (superRisoApplied || currentState.isDarkMode) ? 'source-over' : 'multiply';

	if (useCA) {
		applyChromaticAberration(
			ctx, rc.offscreenCanvasRef.current!, rc.helperCanvasRef.current!,
			rc.compositionCanvasRef.current!, w, h, caInt, currentState.isDarkMode
		);
	} else {
		ctx.drawImage(rc.offscreenCanvasRef.current!, 0, 0);
	}

	// Global FX
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.globalCompositeOperation = 'source-over';

	if (fxEnabled && currentState.postProcessingEnabled.vignette) {
		applyVignette(ctx, w, h, currentState.postProcessing.vignette);
	}

	const grain = (fxEnabled && currentState.postProcessingEnabled.grain) ? currentState.postProcessing.grain : 0;
	if (grain > 0.01 && rc.noiseCanvasRef.current) {
		// Exports: the grain's jitter comes from the frame number (v3.28.5); live, from Math.random as before.
		applyGrain(ctx, rc.noiseCanvasRef.current, w, h, grain, rc.skipCinematicOverlays ? seededRandom(GRAIN_FRAME_SEED + (rc.exportFrame?.index ?? 0)) : Math.random);
	}


	// --- Grunge Overlay (Animated) ---
	if (fxEnabled && currentState.postProcessingEnabled.grunge && rc.grungeImg) {
		// Exports: the grunge step (~3 fps) comes from the frame number (v3.28.5); live, from the clock as before.
		const grungeStep = rc.skipCinematicOverlays
			? (rc.exportFrame ? Math.floor(rc.exportFrame.index * 1000 / (rc.exportFrame.fps * 350)) : 0)
			: Math.floor(Date.now() / 350);
		applyGrunge(ctx, rc.grungeImg, w, h, currentState.postProcessing.grungeIntensity ?? 0.5, grungeStep);
	}

	// --- 4. Overlays (skipped during animation playback) ---
	if (!rc.skipCinematicOverlays) {
		// --- Gizmo Drawing ---
		// While an export runs (isExporting: REQUEST_EXPORT → FINISH_EXPORT) the MP4 recorder
		// captures THIS live canvas, so the gizmo must not be painted into it. Passing
		// isLayerSelected=false is drawGizmo's own "compute, don't draw" path: the handles are
		// still returned (hit-testing stays coherent) and the flip buttons are hidden.
		rc.transformHandlesRef.current = drawGizmo(
			ctx, w, h,
			currentState.mode,
			currentState.tool,
			rc.transformState,
			currentState.currentLayerIndex,
			currentState.drawingZoom,
			currentState.drawingPan,
			currentCamera.z,
			rc.flipButtonsEl,
			BASE_DEPTH_STEP,
			currentState.isLayerSelected && !currentState.isExporting,
		);

		// --- POI framing marker (CINEMA) ---
		// Projected fresh every frame through the SAME forward projection the artwork
		// uses, so it sits on the POI's own plane and drifts exactly as the camera
		// breathes around it. That drift is the point: it is what lets a human tell a
		// mis-computed point from a correct one the camera is orbiting.
		if (isCinematic && !isFlat && poi && rc.poiMarkerSetAtRef.current > 0) {
			const poiShapeZ = poi.z * currentState.layerSpacingFactor * CINEMATIC_DEPTH_MULTIPLIER;
			const poiDz = poiShapeZ - effectiveCameraZ;
			if (FL + poiDz > NEAR_CLIP) {
				const poiProject = createTransformPoint(
					{ z: poiShapeZ, isLocked3D: false, camX: currentCamera.x, camY: currentCamera.y,
					  layerScale: FL / (FL + poiDz), layerOpacity: 1 },
					{ isCinematic, camera: currentCamera, viewZoom, viewPan,
					  centerXScreen, centerYScreen, distortCenterX: logicalCenterX, distortCenterY: logicalCenterY,
					  camRot, cosR, sinR, poiX, poiY, isArcOrOrbit, arcPivotScale, distortionK, distortOrigin: pfc.distortOrigin,
					  cinematicType: currentState.cinematicType, shake: rc.lastShakeRef.current },
				);
				const p = poiProject(poi.x, poi.y);
				drawPoiMarker(ctx, p.x, p.y, rc.poiMarkerSetAtRef.current, performance.now());
			}
		}

		// --- Symmetry Axis Guide ---
		// Off while exporting, same reason as the gizmo above.
		if (currentState.mode === 'drawing' && currentState.isSymmetryEnabled && !currentState.isExporting) {
			drawSymmetryAxis(ctx, w, h, currentState.drawingPan?.x || 0);
		}

		// --- Composition Guide (DRAW only) ---
		// LAST, so it blends over the gizmo like the DOM overlay it replaced. Hidden while
		// an export is running (isExporting spans REQUEST_EXPORT → FINISH_EXPORT, and the
		// MP4 recorder captures THIS live canvas). HQ PNG / GIF / PNG-sequence never get
		// here: they set skipCinematicOverlays.
		if (currentState.mode === 'drawing' && currentState.gridEnabled && !currentState.isUIHidden && !currentState.isExporting) {
			drawCompositionGuide(ctx, w, h, currentState.drawingZoom || 1, currentState.drawingPan?.x || 0, currentState.drawingPan?.y || 0);
		}

		// --- Format frame (DRAW and the flat view, v3.25.5 / v3.26.73) --- same gates as the guide: never in an export or the MP4 recording.
		// Plana with its own camera (v3.29.22) has none: the canvas is the frame (formatGate.ts).
		if ((currentState.mode === 'drawing' || isFlat) && currentState.format && !currentState.isUIHidden && !currentState.isExporting && !formatGateApplies(currentState)) {
			drawFormatFrame(ctx, w, h, currentState.drawingZoom || 1, currentState.drawingPan || { x: 0, y: 0 },
				frameInView(currentState.format, currentCamera.z, currentState.isAnimationMode), currentState.isDarkMode);
		}
	}

	// --- 5. Animation Tick ---
	const now = Date.now();
	const dt = Math.min((now - rc.lastTimeRef.current) / 1000, 0.1);
	rc.lastTimeRef.current = now;
	if (isCinematic) {
		const cinematicResult = computeCinematicTick(
			dt, now,
			rc.accumulatedTimeRef.current, rc.accumulatedHandheldTimeRef.current,
			currentState.cinematicSpeed ?? 1.0,
			currentState.cinematicType,
			currentState.camera,
			currentState.totalLayers,
			currentState.isHandheldEnabled,
			currentState.handheldIntensity,
			poiX, poiY, centerZ,
			rc.orbitRef.current,
			rc.waypoints,
			currentState.focalLength,
			currentState.viewZoomOffset,
			currentState.layerSpacingFactor,
			Math.min(logicalW, logicalH)
		);
		rc.accumulatedTimeRef.current = cinematicResult.accumulatedTime;
		rc.accumulatedHandheldTimeRef.current = cinematicResult.accumulatedHandheldTime;
		rc.wiggleFrameRef.current = cinematicResult.wiggleFrame;
		rc.cameraRef.current = cinematicResult.newCamera;
		rc.storyFocusRef.current = cinematicResult.focusLayerIndex;
		rc.lastShakeRef.current = cinematicResult.newShake;
	}
}
