// What a frame is rendered from (RenderContext) and what renderFrame works out once for all its layers (PerFrameComputed).
import React from 'react';
import type { MovingPictures } from './movingPictures';
import type { AppState, Shape, Point, Waypoint } from '../../../types/strataTypes';
import type { Particle } from './renderParticles';
import type { GizmoHandles } from './drawGizmo';
import type { OrbitState } from './cinematicCamera';
import type { DofPrintFrame } from './dofOverPrint';

/** Move tool's transform state: what StrataCanvas keeps in transformRef and the pipeline reads. */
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
	// The box holds every layer («Todas las capas»): the text of its label. Absent = the active layer's box.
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
	/** The live CINEMA view while its camera moves (movingPictures.ts). Absent: the strokes. */
	movingPictures?: MovingPictures;
	// AppState snapshot + transient ref snapshots (read-only inputs)
	state: AppState;
	isDrawing: boolean;
	currentPoints: Point[];
	/** While currentPoints show a recognized shape (QuickShape): what the hand drew before it. */
	quickShapeHand?: Point[] | null;
	shapesByZ: Map<number, Shape[]>;
	/** The layers as they are in the drawing, when `shapesByZ` has others in their place (a part of one, ink that walks): the light of
	 *  a gradient over a whole layer is measured on them. */
	drawnByZ?: Map<number, Shape[]>;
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
	// Its centre with the 3D Formato gate (formatDistortOrigin): the frame's. Null: the camera axis.
	distortOrigin: { x: number; y: number } | null;

	// Active layer for live stroke
	activeZ: number;

	// Wiggle source (snapshot of wiggleFrameRef.current for this frame)
	wiggleFrame: number;

	// Shape pattern (snapshot of shapePatternRef.current for this frame)
	shapePattern: CanvasPattern | null;

	// DoF over Super Riso (?dofprint=0 off): the frame's blur masks, or null (the per-layer DoF).
	dofPrint: DofPrintFrame | null;

	// This same frame at the size of the screen, for the layers of a pixel-art export that only enlarges their cells
	// (wholeCells.ts). Without it they are drawn at w × h.
	onScreen?: PerFrameComputed;
};
