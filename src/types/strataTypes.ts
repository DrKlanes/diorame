
import type { EraserSettings } from '../constants/eraser';
import type { SymmetryAxis } from '../utils/symmetryAxis';
import type { StrokeHand } from './strokeHand';

export type Point = { x: number; y: number; pressure?: number };

// Text local frame → world around the anchor, canvas order (a, b, c, d). Read via utils/textTransform.ts.
export type TextMatrix = readonly [number, number, number, number];

export interface Shape {
  id: string;
  type?: 'stroke' | 'text' | 'image';
  points: Point[];
  color: string;
  zIndex: number; // the layer it is on
  isEraser?: boolean;
  isDrawInside?: boolean;
  isDrawBehind?: boolean;
  seenLight?: true; // With isDrawInside and a gradient over each shape: its light is measured on what is seen of it (canvas/seenLight.ts). Absent = older shape, lit as a whole. Older apps carry it and do not read it
  text?: string;
  font?: 'noir' | 'mansion' | 'pharma' | 'comic' | 'dungeons';
  align?: 'left' | 'center' | 'right';
  fontSize?: number;
  rotation?: number; // with textMatrix: only a hint for older app versions, never read
  textMatrix?: TextMatrix; // stretched/mirrored text; absent = rotation only
  originalPoints?: Point[]; // Store spine for re-generation
  brushThickness?: number;
  brushMode?: Exclude<BrushMode, 'cleanInk'>; // How the stroke is painted. «Tinta limpia» is an 'ink' with `inkClean`: older versions know it as Ink. Read both with `modeOf` (utils/layerBrush.ts)
  inkClean?: true; // An Ink stroke with a clean edge, without its wobble. Absent = Ink as always
  inkSeed?: number; // Seed of an Ink stroke's noise: stamped when the stroke is added, kept through moves, flips, resizes and re-styles. Absent = older stroke: it gets one, from its coordinates at that moment, the first time it is transformed or re-styled
  inkMirrored?: boolean; // The stroke was flipped an odd number of times since its seed was set: its noise is drawn mirrored, so a re-style after a flip keeps the pattern. Absent = not mirrored
  eraserPolygon?: Point[]; // Expanded polygon for SVG mask export
  group?: string[]; // Isolated group chain, outermost first (merged layers); absent = top level
  nodes?: ShapeNodes; // an imported vector: the path it had in its file, which copying and exporting to SVG write while the shape is still that one (utils/originalNodes.ts). Never painted from, never edited. Older apps ignore it
  image?: ShapeImage; // type 'image': which picture (AppState.images) and its colours; points = its 4 corners TL, TR, BR, BL
  hand?: StrokeHand; // What the hand drew, for Suavizado and Orgánico to be changed later (utils/strokeHand.ts). Absent = older stroke, or one they do not change. Older apps carry it and do not read it
  t?: number; // Creation time (Date.now() ms), stamped by the reducer: WHEN the timelapse shows it, never paint order; absent = older file
}

// `d`: absolute M, L, C and Z, where the shape came in. `at`: three of its points then, [index, x, y] each. `sum`: of all its points then, and of `d`.
export type ShapeNodes = { d: string; at: number[]; sum: number };

// An imported picture. The shape holds the corners and the colours (Super Riso reads its inks from shapes);
// the pixels live once in AppState.images, outside the history, so an undo step never copies them.
export type ShapeImage = { id: string; inks: [hex: string, share: number][] };
export type ImageAsset = { src: string; w: number; h: number };

export type AppMode = 'drawing' | 'cinematic';
// Background of a DRAW PNG export: the paper as seen on screen, a plain white/black, or none (alpha).
export type ExportBackground = 'paper' | 'solid' | 'transparent';
// DRAW format guide: a frame on layer 0's plane (scale 1 there), in world units.
// 'A' = ISO 216 (√2). A, 16:9 and 4:3 have an orientation; 1:1 ignores it; 4:5 is portrait only.
export type PresetFormatType = 'A' | '16:9' | '4:3' | '4:5' | '1:1';
// 'custom': a frame resized freely with the handles; its aspect is its rect's own (h is kept, not derived).
export type FormatType = PresetFormatType | 'custom';
export type FormatOrientation = 'portrait' | 'landscape';
export type DrawFormat = { type: FormatType; orientation: FormatOrientation; rect: { x: number; y: number; w: number; h: number } };
export type ToolType = 'blob' | 'eraser' | 'text' | 'move' | 'brush';
export type CinematicType = 'flat' | 'forward' | 'spiral' | 'yoyo' | 'pulse' | 'twist' | 'arc' | 'crane' | 'truck' | 'orbit' | 'zoom' | 'storytelling';

// A content centroid used as a camera waypoint by the 'storytelling' preset.
// x,y = average of a layer's shape points; z = layer depth in cinematic space;
// radius = half the larger bbox side of those points (cheap size for adaptive zoom).
export type Waypoint = { x: number; y: number; z: number; layerIndex: number; radius: number };
// 'video': CINEMA's clip rendered frame by frame (canvas/cinemaVideo.ts); 'mp4' records the live canvas.
export type ExportType = 'png' | 'mp4' | 'svg' | 'svgz' | 'png-sequence' | 'gif' | 'timelapse' | 'video';
export type BrushMode = 'tapered' | 'uniform' | 'ink' | 'cleanInk';

export type LayerGradParams = {
    angle: number;
    intensity: number;
    gradType: 'solid' | 'fade';
    /** Over all that is drawn in the layer, as if it were one piece. Absent: over each shape. */
    whole?: boolean;
    /** From a point, as on a ball. Absent: along a line, in the direction of `angle`. */
    radial?: boolean;
    /** Where that point is, from the centre: 1 would be the edge (LIGHT_REACH). Absent: in the centre. */
    lightX?: number;
    lightY?: number;
};

export type SuperRisoStyle = 'clean' | 'zine' | 'lofi' | 'cmyk';
export type SuperRisoPaper = 'white' | 'natural' | 'recycled' | 'cream';
// Super Riso: the 8 panel controls + the style they started from + "full quality always".
// Defaults, styles and sanitising in constants/superRiso.ts.
export type SuperRisoSettings = {
    style: SuperRisoStyle;
    inkSet: 'own' | 'cmyk' | 'dpal';
    maxInks: number;            // 1–8
    paper: SuperRisoPaper;
    screen: 'grain' | 'dots';
    screenSize: number;         // 0–1
    imperfection: number;       // 0–1
    resolution: number;         // 0–1 (lo-fi … fine)
    reprintFps: 0 | 4 | 6 | 8 | 12;
    fullQuality: boolean;       // force the full level live (held at the reprint rate)
    technique: 'riso' | 'xerox' | 'stencil';  // Fotocopia (copy art); Stencil (plantilla + spray)
    xerox: XeroxSettings;
    stencil: StencilSettings;
};

// Super Riso · Stencil: the lab's st.s + dropSize and supTex (print settings). Data, styles and sanitising
// in constants/superRisoStencil.ts.
export type StencilStyle = 'banksy' | 'canvas' | 'wall' | 'layers' | 'accent' | 'color' | 'street' | 'bridges';
export type StencilSupport = 'wall' | 'wallw' | 'dark' | 'card' | 'canvas' | 'wood' | 'paper' | 'custom';
export type StencilSettings = {
    style: StencilStyle | '';
    mode: 'tone' | 'color';     // templates by tone, or by the drawing's colour zones (+ black)
    n: number;                  // 1–4 layers (tone) / 1–3 colours (color)
    dark: number;               // 0–1
    cut: number;                // 0–1 «simplify the cut» (minimum cut size)
    bridges: boolean;
    load: number;               // 0–1 paint load
    lift: number;               // 0–1 lifted template (mist under it)
    over: number;               // 0–1 overspray around
    drips: number;              // 0–1
    splat: number;              // 0–1
    sloppy: number;             // 0–1 misregistration, blade edge, uneven pass
    colors: 'spray' | 'own';
    sg: 1 | 2;                  // sprays of the automatic colours: 2 = the 27 of Lab v23.30 (new scenes, any style applied); 1 = the first 18 (saved before v3.26.116)
    manual: string[];           // per-layer spray colours (only used while their count matches the layers)
    accent: boolean;            // tone mode: one colour accent
    cloud: 'none' | 'white' | 'color';
    cloudHex: string;
    sup: StencilSupport;
    supHex: string;
    supType: number;            // 0 paper, 1 wall, 2 cardboard, 3 canvas, 4 wood
    supTex: number;             // 0–1 support texture (slider; supTex = lerp(0, 1.5, v))
    dropSize: number;           // 0–1 droplet size (drop = lerp(.4, 3, v))
};

// Super Riso · Fotocopia: the lab's st.x. Data, styles and sanitising in constants/superRisoXerox.ts.
export type XeroxStyle = 'flyer' | 'zine' | 'water' | 'fluor' | 'degen' | 'photo' | 'grain' | 'munari' | 'lid';
export type XeroxPaper = 'copy' | 'recycled' | 'fpink' | 'fyellow' | 'fgreen' | 'forange' | 'blue' | 'custom';
export type XeroxMarkerId = 'red' | 'pink' | 'magenta' | 'orange' | 'yellow' | 'lemon' | 'green' | 'lime'
    | 'turquoise' | 'cyan' | 'blue' | 'violet' | 'brown' | 'skin' | 'warmGray' | 'coolGray'
    | 'fluoYellow' | 'fluoPink' | 'fluoOrange' | 'fluoGreen' | 'fluoBlue' | 'fluoLilac' | 'palePink' | 'pastelSky' | 'mintGreen'
    | 'lemonYellow' | 'cadmiumYellow' | 'cadmiumOrange' | 'cadmiumRed' | 'quinRose' | 'permGreenLight' | 'alizarin' | 'dioxazine' | 'ultramarine' | 'cerulean'
    | 'sapGreen' | 'viridian' | 'yellowOchre' | 'burntSienna' | 'burntUmber' | 'paynesGray';
/** Fine-tuning keys of the lab (no sliders in Diorame: only style overrides land here). */
export type XeroxFineKey = 'hollow' | 'thr' | 'grain' | 'genSpread' | 'dust' | 'hairs' | 'scratch' | 'prints' | 'smear' | 'fog' | 'streak' | 'band'
    | 'lid' | 'motion' | 'lpi' | 'offset' | 'sloppy' | 'wobble' | 'cover' | 'slop' | 'dry' | 'fast' | 'stroke' | 'strokeAng' | 'overlap' | 'strength'
    | 'wobMm' | 'bloom' | 'gran' | 'dryB' | 'scanNoise';
export type XeroxSettings = {
    style: XeroxStyle | '';
    rv: 1 | 2;                  // how hand colour is dealt (Lab v23.46): 2 = glazes (inks add up, no zone stealing) and stable white gaps (new scenes, any style applied); 1 = saved before it
    gv: 0 | 3 | 4;                // automatic colours' gamut and photo-screen curve: 3 = Lab v23.29+ (new scenes, any style applied); 0 = saved before v3.26.116
    mode: 'line' | 'photo' | 'grain';  // «Trama» in the print settings: line = toner grain, photo = line screen (labelled «Trama» / «Screen»), grain = greys from the density of the toner grain (Lab v23.40)
    screenSize: number;         // 0–1: toner grain (line, grain) or screen ruling (photo), coarser = higher
    scan: number;               // 0–1 «Escaneado» (Lab v23.40): the scanner's blur and noise; .3 = the copy of always
    photoAng: number;           // photo screen angle, one of XEROX_PHOTO_ANGLES (Lab v23.20); 45 = the angle it always had
    dark: number;               // 0–1
    toner: number;              // 0–1 (worn grey … deep black)
    gens: number;               // 1–6
    dirt: number;               // 0–1
    hand: 'none' | 'marker' | 'water';
    what: 'auto' | 'color' | 'fill';  // auto resolves to color when the drawing has colour zones
    pal: 'own' | 'kit';         // colour zones: the drawing's own colours, or the nearest marker / watercolour of the kit
    n: number;                  // 1–6 zones coloured
    over: Record<string, string>;  // zone colour of the drawing → marker hex picked for THAT zone
    box: string[];              // white gaps: the marker box (hexes, 1–6; empty = default)
    sloppy: number;             // 0–1
    paper: XeroxPaper;
    paperHex: string;
    fillCover: number;          // .2–1
    fillSeed: number;
    fine: Partial<Record<XeroxFineKey, number>>;
};

export type PostProcessingSettings = {
    grain: number;      // 0 to 1
    vignette: number;   // 0 to 1
    distortion: number; // 0 to 1
    dof: number;        // 0 to 1 (Intensity)
    focusDist: number;  // Distance from camera to focus plane
    focusTargetLayer: number; // Layer index to track (-1 for manual)
    focusSweep: number; // 1 = «Barrido»: rack focus through the layers (canvas/dofSweep.ts), 0 = free / lock
    focusSweepHold: number; // «Barrido»: seconds on each layer, pull included (1.5–8)
    chromaticAberration: number; // 0 to 1
    fog: number;        // 0 to 1
    particles: number;  // 0 to 1 (Intensity/Amount)
    particleType: 'circle' | 'square' | 'stroke'; // Type of particles
    particleSize: number; // Scale of the particle radius: 0.4 / 0.65 / 1 (the original size) / 1.5; files without it open at 1
    wiggle: number;     // 0 (Light), 0.5 (Medium), 1 (Heavy)
    glow: number;       // 0 to 1 (Glow intensity)
    riso: number;       // 0 to 1 (RISO texture intensity)
    pixelArtSize: number; // 2 to 16 (Pixel size)
    pixelArtDepth: number; // 2 to 32 (Color levels per channel)
    pixelArtDither: number; // 0 to 1 (Dither intensity, 0 = Off)
    grungeIntensity: number; // 0 (Subtle), 0.5 (Medium), 1 (Intense)
    livingInk: number;  // «Tinta viva»: force, 0.5 to 3.5 (canvas/livingInkFrame.ts)
    livingInkRate: number; // «Tinta viva»: steps per second, 12 or 4; 0 = continuous
    livingInkMark: number; // «Tamaño de la mancha»: 1 = the length of the marks an Ink stroke is drawn with
    superRiso: SuperRisoSettings;
};

export type PostProcessingEnabled = {
    grain: boolean;
    vignette: boolean;
    distortion: boolean;
    dof: boolean;
    wiggle: boolean;
    chromaticAberration: boolean;
    fog: boolean;
    particles: boolean;
    glow: boolean;
    riso: boolean;
    pixelArt: boolean;
    grunge: boolean;
    livingInk?: boolean; // «Tinta viva». Optional: absent reads as off (a state built without it)
    superRiso: boolean;
};

export type HandheldIntensity = 'low' | 'medium' | 'high';

// Canvas gesture state (pinch / orbit / two- and three-finger taps), held in a ref
// by StrataCanvas. The optional groups mirror how the object is actually populated
// at runtime — they are NOT "maybe missing by accident":
//   · tap*  — written only when a 2- or 3-finger touch starts (handleTouchStart).
//     Absent from the initial value, so the first read on a 1-finger gesture is
//     undefined; handleTouchEnd guards on tapTouchCount === 2 / === 3 before using
//     tapStartTime, so undefined falls through harmlessly.
//   · isOrbitTouch / orbitTouch* — dropped when the middle-mouse-button branch of
//     handlePointerDown replaces the whole object with a pan/zoom-only literal.
//     Every read is behind an `if (gestureRef.current.isOrbitTouch)` check.
// Every field is REQUIRED on purpose. Nothing
// here is ever legitimately absent: the ref is seeded with a full object at mount
// and each gesture only overwrites the fields it owns. Optional was never modelling
// "may be missing", it was modelling "whoever wrote the object literal did not list
// it" — so the type asked every reader to handle an undefined that the runtime does
// not produce, while quietly allowing a writer to drop a field with no complaint.
// Required inverts that: the compiler now polices the writers instead of the readers,
// which is where the invariant actually lives. It is what lets the reads stay bare
// (`gestureRef.current.orbitTouchStartPanX`) under strictNullChecks without a single
// `?? 0` papering over a value that would have been wrong anyway.
export type GestureState = {
    isPinching: boolean;
    startDist: number;
    startZoom: number;
    startPan: { x: number, y: number };
    startCenter: { x: number, y: number };
    // Orbit touch gesture state
    isOrbitTouch: boolean;
    orbitTouchStartAzimuth: number;
    orbitTouchStartElevation: number;
    orbitTouchStartPanX: number;
    orbitTouchStartPanY: number;
    orbitTouchStartZoom: number;
    orbitTouchLastPos: { x: number, y: number };
    // Two/three-finger tap detection (undo / redo)
    tapStartTime: number;
    tapMoved: boolean;
    tapTouchCount: number;
};

// The subset of a pointer event that StrataCanvas's pointer-down path actually
// reads. Declared structurally so the hand-built synthetic event used for the iOS
// Apple Pencil path (native capture listener re-invoking the React handler) can
// satisfy it without faking the whole React.PointerEvent surface. A real
// React.PointerEvent<HTMLCanvasElement> is assignable to this.
export type CanvasPointerInput = {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    button: number;
    clientX: number;
    clientY: number;
    ctrlKey?: boolean;
    metaKey?: boolean;
    preventDefault: () => void;
    currentTarget: { setPointerCapture: (pointerId: number) => void };
};

export type TextSession = {
    isActive: boolean;
    x: number;
    y: number;
    content: string;
    font: 'noir' | 'mansion' | 'pharma' | 'comic' | 'dungeons';
    align: 'left' | 'center' | 'right';
    /** Of the shape it will be, 40 if nobody chose it. Of this session only: a file has the one of each text. */
    fontSize?: number;
};

// Hybrid contract: snapshots hold document content PLUS the two
// document-property selectors (per-layer brush settings, active palette) whose
// changes can restyle/remap shapes. When such a change is material it pushes a
// step and the selector travels with undo/redo (canvas and selector never
// desync). When it changes nothing (empty layer/canvas) it pushes no step and
// instead last-writer-wins onto the CURRENT snapshot, so later undos never
// resurrect an old selection. Pure view state (hiddenLayers, locked3DLayers,
// active layer) never enters the history.
export type HistorySnapshot = {
    shapes: Shape[];
    totalLayers: number;
    layerRenderModes: Record<number, 'flat' | 'grad'>;
    // Same shape as AppState.layerGradParams. Every writer of this field copies
    // straight from AppState (createSnapshot) or builds entries from
    // GRADIENT_DEFAULTS, so gradType is never actually absent — the older
    // `gradType?` here was looser than anything ever stored, and made UNDO/REDO
    // fail to restore the map back into AppState.
    layerGradParams: Record<number, LayerGradParams>;
    layerBrushSettings: Record<number, { thickness: number; mode: BrushMode }>;
    activePaletteId: 'primary' | 'alternative';
    // Only on a step made by the Formato handles (COMMIT_FORMAT_EDIT): the frame before and after the
    // gesture. Undo/redo crossing such a step set state.format; no other step touches the frame (it stays view
    // state for the menu, which never enters the history).
    // `mode` = the mode whose frame it moved (DRAW and CINEMA have a frame each); absent = the mode on screen.
    formatChange?: { before: DrawFormat | null; after: DrawFormat | null; mode?: AppMode };
    // Only on a step that transformed every layer with a point of interest set: it travelled with the scene.
    // Undo/redo move it back or forth unless the user has placed another one since.
    poiChange?: { before: PointOfInterest; after: PointOfInterest };
    // Only on a step that deleted a layer: which one, and what it had of the view (hidden, pinned, in focus), that is in
    // no snapshot. Undo brings it back as it was; redo takes it away again.
    deletedLayer?: { index: number; hidden: boolean; pinned: boolean; inFocus: boolean };
    // Only on a step that changed the order of the layers: the ones there were, in the order it left them, from the back.
    // Undo and redo go on with the same layer chosen, wherever it is then.
    order?: readonly number[];
    // «Espacio»: the depth position of each layer, only while some layer is moved (absent = none is). Document
    // content: it travels with undo/redo like the shapes.
    layerPositions?: readonly number[];
};

/** CINEMA's point of interest: where the camera aims, in world units, and the depth of its plane. */
export type PointOfInterest = { x: number; y: number; z: number } | null;

/** A finished Move transform, in the units of the plane it applies to: rotation and scale (or per-axis scale) about a centre, then a shift. */
export type LayerTransform = { rotation: number; scale: number; dx: number; dy: number; centerX: number; centerY: number; scaleX?: number; scaleY?: number };

// Identity of a drawing (.dior format v2). Lives in the state and in the autosave; the file adds
// formatVersion, shapeCount and thumbnail when it is written (utils/projectMeta.ts).
export interface ProjectMeta {
  projectId: string;          // fixed from the moment the canvas is created; groups the versions of one drawing
  version: number;            // saves so far (0 = never saved)
  createdAt: string;          // ISO 8601
  updatedAt: string | null;   // ISO 8601 of the last save
  derivedFrom: string | null; // projectId this drawing was duplicated from
}

/** The pose of CINEMA's Órbita camera: its turn (radians) and its shift (world units). */
export type OrbitView = { azimuth: number; elevation: number; panX: number; panY: number };

export interface AppState {
  shapes: Shape[];
  palette: string[];
  activePaletteId: 'primary' | 'alternative';
  currentColorIndex: number;
  mode: AppMode;
  tool: ToolType;
  textSession: TextSession;
  cinematicType: CinematicType;
  camera: { x: number; y: number; z: number; rotation: number };
  currentLayerIndex: number;
  totalLayers: number;
  focalLength: number;
  viewZoomOffset: number; // Manual zoom offset for View mode
  askedDistance: number | null; // The viewZoomOffset chosen with a long lens while a shorter one does not reach it; null otherwise (session only)
  // Zoom and pan of the mode on screen: DRAW's, or in CINEMA the ones of its flat view and of where its frame stands
  drawingZoom: number;    // 2D Canvas Zoom for Drawing
  drawingPan: { x: number, y: number }; // 2D Canvas Pan for Drawing
  // The zoom and pan of the mode NOT on screen; SET_MODE swaps them (state/cinema.ts). Null while drawing: CINEMA has none of its own yet and opens on DRAW's. Session only
  otherView: { zoom: number; pan: { x: number; y: number } } | null;
  // Plana with a Formato frame: CINEMA's view, kept while drawingZoom / drawingPan are Plana's own camera inside
  // the fixed frame (utils/formatGate.ts). Null otherwise. Never saved, never dirty: leaving Plana puts it back.
  flatFrameView: { zoom: number; pan: { x: number; y: number } } | null;
  // CINEMA with a frame its view does not show whole: the view that places the frame there (session only)
  gateView: { zoom: number; pan: { x: number; y: number } } | null;
  // Plana's camera left on leaving it, found again on return, and the zoom its frame was placed with (session only)
  flatCamera: { zoom: number; pan: { x: number; y: number }; gateZoom: number } | null;
  isDarkMode: boolean;    // Dark paper mode
  layerSpacingFactor: number; // Z-spacing multiplier for layers in VIEW mode (0.5 to 2.0, default 1.0)
  postProcessing: PostProcessingSettings;
  postProcessingEnabled: PostProcessingEnabled;
  fxMasterEnabled: boolean; // Global toggle for all post-processing FX (not undoable)
  postProcessingSnapshot: PostProcessingEnabled | null; // Transient: snapshot for master toggle restore
  history: HistorySnapshot[];
  historyIndex: number;
  exportRequest: ExportType | null;
  isExporting: boolean;
  hiddenLayers: number[]; // Indices of hidden layers
  locked3DLayers: number[]; // Indices of layers with 3D Lock (fixed in VIEW mode)
  // Whether the active layer is SELECTED, as distinct from which layer is active
  // (currentLayerIndex, always a valid index). Every other editor shows a transform
  // gizmo because something is selected, not because a tool is active; Diorame had
  // no such concept, so with Move active the gizmo could never go away. This is the
  // resting state it was missing. Pure view state — NEVER enters HistorySnapshot
  // (same category as hiddenLayers / locked3DLayers / active layer, see the contract
  // docblock above) and NOT serialized into .dior: entering a project always starts
  // selected. Read only by the drawGizmo gate and the Move pointerdown decision.
  isLayerSelected: boolean;
  // «Todas las capas»: the Move tool acts on the whole scene as one block instead of on the active layer.
  // Same category as isLayerSelected: pure view state. Turned off by leaveMoveAllLayers (state/sceneTransform.ts).
  moveAllLayers: boolean;
  // «Solo esta capa»: the canvas of DRAW shows the active layer alone (state/soloLayer.ts). Same category: pure view state.
  isLayerSolo: boolean;
  isWelcomeModalOpen: boolean;
  isOnboardingVisible: boolean;
  isUIHidden: boolean; // Toggle UI visibility in View mode
  isDrawing: boolean; // Transient: true during active pointer drag (draw/move/orbit). NOT serialized.
  projectWasLoaded: boolean; // Transient: true once LOAD_PROJECT ran this session (.dior or autosave restore). NOT serialized.
  cinemaViewInitialized: boolean; // Transient: the CINEMA view params (focal, zoom, spacing, preset) hold values of the project's own (true: opened from a file, whose gaps LOAD_PROJECT filled with CINEMA_VIEW_DEFAULTS, or the first CINEMA entry already ran) or still the app's initial placeholders (false: a new project). NOT serialized.
  isSymmetryEnabled: boolean; // Symmetry Mode
  symmetryAxis: SymmetryAxis; // Where its mirror is. Transient: back to the centre with every drawing. Not in the history, NOT serialized.
  gridEnabled: boolean; // Composition guide overlay (3x3 dot grid). Persisted in localStorage. NOT serialized in .dior.
  paletteMode: 'flat' | 'grad'; // Palette Rendering Mode
  layerRenderModes: Record<number, 'flat' | 'grad'>; // Per-layer render mode
  layerGradParams: Record<number, LayerGradParams>; // Per-layer gradient params
  paletteApplyToAllActive: boolean; // Propagate current layer palette config to all layers
  paletteApplyToAllSnapshot: {
    layerRenderModes: Record<number, 'flat' | 'grad'>;
    layerGradParams: Record<number, LayerGradParams>;
  } | null; // Transient: snapshot for apply-to-all restore
  layerBrushSettings: Record<number, { thickness: number; mode: BrushMode }>; // Per-layer brush settings
  orbitView: OrbitView | null; // The pose of CINEMA's Órbita camera (utils/orbitView.ts). null = the resting one. View state: never in HistorySnapshot
  pointOfInterest: PointOfInterest; // Point of Interest for camera focus
  layerPositions: readonly number[] | null; // «Espacio»: depth position of each layer (0 back to 9 front, decimals), null = every layer on its own index (utils/layerDepth.ts). In HistorySnapshot, .dior and autosave
  images: Record<string, ImageAsset>; // Imported pictures by id. Never in HistorySnapshot; saved in .dior and autosave (only those a shape uses)
  format: DrawFormat | null; // DRAW format guide. View state: never in HistorySnapshot; saved in .dior and autosave. The frame of the mode ON SCREEN
  otherFormat: DrawFormat | null; // The frame of the mode NOT on screen (CINEMA's while drawing, DRAW's in CINEMA); SET_MODE swaps the two. Saved as .dior `format` (DRAW) / `cinemaFormat`
  viewportSize: { w: number; h: number }; // Drawing canvas size in CSS px (ControlsV2's ResizeObserver). Transient, NOT serialized
  cinematicSpeed: number; // Speed multiplier for cinematic moves (0.1 to 3, utils/cameraSpeed.ts)
  isDrawBehind: boolean; // Draw Behind mode
  isDrawInside: boolean; // Draw Inside (Alpha Lock) mode
  isDrawUnder: boolean; // With isDrawInside on, it goes under the lines of the Pincel («Bajo la línea», canvas/underLine.ts)
  isOrganicMode: boolean; // Organic/Fluid line mode
  blobSmoothing: boolean; // «Suavizado» of Blob and the eraser
  brushSmoothing: Readonly<Record<BrushMode, boolean>>; // «Suavizado» of the Pincel, one per line mode. localStorage only, like quickShapeEnabled
  eraser: EraserSettings; // The Eraser of the new interface: patch or stroke, and its own line, thickness and Suavizado (constants/eraser.ts). localStorage only
  quickShapeEnabled: boolean; // «Formas al mantener». UI preference persisted in localStorage. NOT in .dior or history
  quickShapePerfect: boolean; // «Forma perfecta»: every recognized shape square / circle / line at 15°. localStorage only, like quickShapeEnabled
  currentBrushThickness: number; // Brush Thickness (continuous value)
  brushThicknessBeforePreview: Shape[] | null;
  brushScaleGesture: { baseThickness: number; k: number } | null; // Transient: an open proportional scale of a «Mixto» layer
  brushScaleProportional: boolean; // UI preference: the «Mixto» slider scales (true) or unifies. Not in .dior or history
  gradParamsPendingCommit: boolean; // A gradient slider drag is open, awaiting commit-on-release
  isHandheldEnabled: boolean; // Handheld camera shake
  handheldIntensity: HandheldIntensity; // Handheld shake intensity
  brushMode: BrushMode; // Line mode of the Pincel
  projectName: string; // Project name for saving
  projectMeta: ProjectMeta; // .dior v2 identity — not undo state
  isDirty: boolean; // true when there are unsaved changes since last save
  soundsEnabled: boolean;
  shouldFitToView?: boolean; // Trigger fit-to-view on load
  // --- Animation ---
  isAnimationMode: boolean;              // Animation toggle within DRAW mode
  isAnimationPlaying: boolean;           // Playback play/pause state
  animationFramerate: number;            // Active framerate preset (4 | 6 | 8 fps)
  isOnionSkinEnabled: boolean;           // Onion skin overlay toggle
  isAnimationFlatZ: boolean;             // Flatten layer Z depth for 2D-flat playback in CINEMA
  layerIndexBeforeAnimation: number | null; // Layer active before entering animation mode — restored on exit
  animationPlaybackMode: 'loop' | 'pingpong'; // Playback mode: loop forward or bounce back-and-forth
  animationDirection: 1 | -1;           // Runtime direction for ping-pong (not persisted in save)
  animationExportLoops: number;          // Number of complete loops to record in video export (1 | 3 | 6)
  gifExportScale: number;                // GIF export resolution scale: 1 | 0.5 | 0.25
}

/** The state without the drawing view (zoom and pan), which moves on every step of a pan or a pinch: what useStrataCamera()
 *  gives CINEMA's camera controls. A function that takes it cannot read the view; one that does asks for AppState. */
export type CameraState = Omit<AppState, 'drawingZoom' | 'drawingPan'>;

/** The state without the drawing view nor CINEMA's camera: what useStrata() gives the interface, which is not repainted
 *  when only they move. Of the point of interest it holds whether there is one, not where. */
export type UIState = Omit<CameraState, 'viewZoomOffset' | 'askedDistance' | 'focalLength' | 'layerSpacingFactor' | 'cinematicSpeed' | 'pointOfInterest'>
  & { pointOfInterest: object | null };
