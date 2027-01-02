// The reducer's action union, and the payload LOAD_PROJECT reads. Types only: nothing in this file exists at runtime.
import type { EraserSettings } from '../constants/eraser';
import type { SymmetryAxis } from '../utils/symmetryAxis';
import type {
	Shape, LayerTransform, AppState, AppMode, ToolType, CinematicType, ExportType, BrushMode,
	PostProcessingSettings, PostProcessingEnabled, HandheldIntensity,
	TextSession, ProjectMeta, DrawFormat, SuperRisoStyle, XeroxStyle, StencilStyle, ImageAsset, Point, OrbitView,
} from './strataTypes';
import type { SavedFields } from '../utils/diorPayload';
import type { Copied } from '../utils/layerClipboard';
import type { SuperRisoPatch } from '../constants/superRiso';
import type { NewShape } from '../state/shapeLayers';

// LOAD_PROJECT's payload is JSON.parse() of a saved .dior file (or an
// autosave/onboarding snapshot), which may predate one or more field
// renames. It is NOT validated AppState — the whitelist below (case
// 'LOAD_PROJECT') re-checks every field with typeof/includes guards before
// trusting it, so this type only needs to document which legacy shapes are
// still read, not enforce correctness.
// History: 'brush' (old name for 'blob') and 'line' (old name for 'brush')
// were renamed; 'lineMode'/'currentLineThickness' were renamed to
// 'brushMode'/'currentBrushThickness'. Text shapes gained an optional
// 'textMatrix' in v3.17.56: older files have none and are read through their
// 'rotation' (utils/textTransform.ts), so they need no migration.
type LegacyShape = Omit<Shape, 'brushMode'> & {
	brushMode?: BrushMode;
	lineMode?: BrushMode;      // pre-rename key for brushMode
	lineThickness?: number;    // pre-rename key for brushThickness
};

type LegacyProjectPayload = Partial<Omit<AppState, 'shapes' | 'tool'>> & {
	shapes?: LegacyShape[];
	tool?: ToolType | 'line';  // pre-rename tool value
	lineMode?: BrushMode;      // pre-rename key for brushMode
	currentLineThickness?: number; // pre-rename key for currentBrushThickness
	meta?: unknown;            // .dior v2: projectMeta under its name in the file
	cinemaFormat?: unknown;    // CINEMA's frame: otherFormat under its name in the file
};

/** Where the shapes of a stroke go among those of the drawing (canvas/underLine.ts). Without one, at the end. */
export type Place = (shapes: Shape[], added: Shape[]) => Shape[];

export type Action =
	| { type: 'ADD_SHAPE'; payload: Shape; place?: Place }
	| { type: 'ADD_SHAPES'; payload: Shape[]; place?: Place }
	| { type: 'ADD_SHAPE_LAYERS'; payload: NewShape[][] }
	| { type: 'PASTE_LAYERS'; payload: Pick<Copied, 'layers' | 'images'> & { dx: number; dy: number } }
	| { type: 'ADD_IMAGE'; payload: { asset: ImageAsset; shape: Shape } }
	| { type: 'ADD_IMAGES'; payload: { items: { asset: ImageAsset; shape: Shape }[] } }
	| { type: 'REPLACE_IMAGE'; payload: { shapeId: string; id: string; asset: ImageAsset; inks: [string, number][]; points?: Point[] } }
	| { type: 'ADD_QUICKSHAPE'; payload: { hand: Shape[]; shape: Shape[] }; place?: { hand: Place; shape: Place } }
	| { type: 'PERFECT_QUICKSHAPE'; payload: Shape[] }
	/** The Eraser that takes elements whole (state/elements.ts): off the screen while the hand goes, one step when it lifts, or all of them back. */
	| { type: 'TAKE_ELEMENTS'; payload: readonly Shape[] }
	| { type: 'COMMIT_TAKEN_ELEMENTS' }
	| { type: 'GIVE_BACK_ELEMENTS'; payload: Shape[] } // the drawing as it was when the hand came down
	| { type: 'UNDO' }
	| { type: 'REDO' }
	| { type: 'SET_MODE'; payload: AppMode }
	| { type: 'SET_TOOL'; payload: ToolType }
	| { type: 'SET_CINEMATIC_TYPE'; payload: CinematicType }
	| { type: 'SET_COLOR_INDEX'; payload: number }
	| { type: 'LOAD_COLOR'; payload: { paletteId: 'primary' | 'alternative'; index: number } }
	| { type: 'UPDATE_CAMERA'; payload: { x?: number; y?: number; z?: number; rotation?: number } }
	| { type: 'NEXT_LAYER' }
	| { type: 'PREV_LAYER' }
	| { type: 'ADD_LAYER' }
	| { type: 'SET_CURRENT_LAYER'; payload: number }
	| { type: 'SET_FOCAL_LENGTH'; payload: number }
	| { type: 'SET_VIEW_ZOOM_OFFSET'; payload: number }
	| { type: 'SET_DRAWING_ZOOM'; payload: { zoom: number; pan?: { x: number; y: number } } }
	| { type: 'TOGGLE_DARK_MODE' }
	| { type: 'SET_FX_INTENSITY'; payload: { fx: keyof PostProcessingSettings; value: number } }
	| { type: 'SET_PARTICLE_TYPE'; payload: 'circle' | 'square' | 'stroke' }
	| { type: 'TOGGLE_FX'; payload: keyof PostProcessingEnabled }
	| { type: 'TOGGLE_FX_MASTER' }
	| { type: 'SET_SUPER_RISO'; payload: SuperRisoPatch }
	| { type: 'APPLY_SUPER_RISO_STYLE'; payload: SuperRisoStyle | XeroxStyle | StencilStyle }
	| { type: 'REQUEST_EXPORT'; payload: ExportType }
	| { type: 'FINISH_EXPORT' }
	| { type: 'HELP_RESTORE'; payload: { before: AppState; mode?: AppState['mode'] } } // the drawing as it was before the help's steps; `mode`: where to go with it
	| { type: 'CLEAR_CANVAS' }
	| { type: 'LOAD_PROJECT'; payload: LegacyProjectPayload; unsaved?: boolean } // unsaved: work recovered from the autosave
	| { type: 'SET_LAYER_SELECTED'; payload: boolean }
	| { type: 'TOGGLE_LAYER_VISIBILITY'; payload: number }
	| { type: 'TOGGLE_3D_LOCK'; payload: number }
	| { type: 'MOVE_LAYER'; payload: { layerIndex: number; deltaX: number; deltaY: number } }
	| { type: 'TRANSFORM_LAYER'; payload: { layerIndex: number; transform: LayerTransform } }
	| { type: 'TRANSFORM_ALL_LAYERS'; payload: LayerTransform }
	| { type: 'FLIP_ALL_LAYERS'; payload: { direction: 'horizontal' | 'vertical'; centerX: number; centerY: number } }
	| { type: 'SET_MOVE_ALL_LAYERS'; payload: boolean }
	| { type: 'SET_LAYER_SOLO'; payload: boolean }
	| { type: 'TOGGLE_WELCOME_MODAL' }
	| { type: 'TOGGLE_UI' }
	| { type: 'SET_DRAWING_ACTIVE'; payload: boolean }
	| { type: 'TOGGLE_SYMMETRY' }
	| { type: 'SET_SYMMETRY_AXIS'; payload: SymmetryAxis } // refused during a stroke
	| { type: 'TOGGLE_GRID' }
	| { type: 'SET_PALETTE_MODE'; payload: 'flat' | 'grad' }
	| { type: 'SET_PALETTE_GRADIENT_ANGLE'; payload: number }
	| { type: 'SET_PALETTE_GRADIENT_INTENSITY'; payload: number }
	| { type: 'SET_PALETTE_GRADIENT_TYPE'; payload: 'solid' | 'fade' }
	/** Where the light of a radial gradient is (LayerGradParams). */
	| { type: 'SET_PALETTE_GRADIENT_LIGHT'; payload: { x: number; y: number } }
	/** Over each shape or over the whole layer; along a line or from a point. */
	| { type: 'SET_PALETTE_GRADIENT_SPREAD'; payload: { whole: boolean } | { radial: boolean } }
	| { type: 'COMMIT_PALETTE_GRADIENT' }
	| { type: 'RESET_DRAWING_VIEW' }
	| { type: 'SET_FLAT_FRAME_VIEW'; payload: { view: { zoom: number; pan: { x: number; y: number } } | null; zoom: number; pan: { x: number; y: number } } }
	| { type: 'SET_GATE_VIEW'; payload: { zoom: number; pan: { x: number; y: number } } | null }
	| { type: 'SET_FORMAT'; payload: DrawFormat | null }
	| { type: 'COMMIT_FORMAT_EDIT'; payload: { before: DrawFormat | null; after: DrawFormat | null } }
	| { type: 'SET_VIEWPORT_SIZE'; payload: { w: number; h: number } }
	| { type: 'DELETE_CURRENT_LAYER' }
	| { type: 'MERGE_LAYER_DOWN' }
	| { type: 'START_TEXT_SESSION'; payload: { x: number; y: number } }
	| { type: 'UPDATE_TEXT_SESSION'; payload: Partial<TextSession> }
	| { type: 'COMMIT_TEXT_SESSION' }
	| { type: 'CANCEL_TEXT_SESSION' }
	| { type: 'SET_POINT_OF_INTEREST'; payload: { x: number; y: number; z: number } }
	| { type: 'SET_ORBIT_VIEW'; payload: OrbitView }
	| { type: 'CLEAR_POINT_OF_INTEREST' }
	| { type: 'SET_LAYER_POSITION'; payload: { layerIndex: number; position: number } }
	| { type: 'COMMIT_LAYER_POSITIONS' }
	| { type: 'RESET_LAYER_POSITION'; payload: number }
	| { type: 'RESET_LAYER_POSITIONS' }
	| { type: 'SET_CINEMATIC_SPEED'; payload: number }
	| { type: 'INIT_CINEMA_VIEW'; payload: { focalLength: number; viewZoomOffset: number; layerSpacingFactor: number; cinematicType: CinematicType } }
	| { type: 'TOGGLE_DRAW_BEHIND' }
	| { type: 'TOGGLE_DRAW_INSIDE' }
	| { type: 'TOGGLE_DRAW_UNDER' }
	| { type: 'CLEAR_DRAW_MODES' }
	| { type: 'TOGGLE_ORGANIC_MODE' }
	| { type: 'TOGGLE_BLOB_SMOOTHING' }
	| { type: 'TOGGLE_BRUSH_SMOOTHING' }
	| { type: 'SET_ERASER'; payload: Partial<EraserSettings> }
	| { type: 'TOGGLE_QUICKSHAPE' }
	| { type: 'TOGGLE_QUICKSHAPE_PERFECT' }
	| { type: 'SET_BRUSH_THICKNESS'; payload: number }
	| { type: 'SET_BRUSH_THICKNESS_PREVIEW'; payload: number }
	| { type: 'COMMIT_BRUSH_THICKNESS' }
	| { type: 'SCALE_LAYER_THICKNESS_PREVIEW'; payload: number }
	| { type: 'SET_BRUSH_SCALE_PROPORTIONAL'; payload: boolean }
	| { type: 'TOGGLE_HANDHELD' }
	| { type: 'SET_HANDHELD_INTENSITY'; payload: HandheldIntensity }
	| { type: 'SET_BRUSH_MODE'; payload: BrushMode }
	| { type: 'SET_LAYER_SPACING_FACTOR'; payload: number }
	| { type: 'SET_PROJECT_NAME'; payload: string }
	| { type: 'REORDER_LAYERS'; payload: { fromIndex: number; toIndex: number } }
	| { type: 'MOVE_LAYER_TO'; payload: { fromIndex: number; toIndex: number } }
	| { type: 'ARRANGE_LAYERS'; payload: readonly number[] }
	| { type: 'DUPLICATE_LAYER'; payload: number }
	| { type: 'DISMISS_ONBOARDING' }
	| { type: 'SET_ACTIVE_PALETTE'; payload: 'primary' | 'alternative' }
	| { type: 'CHANGE_INK'; payload: { from: string; to: string; everywhere?: boolean } } // everywhere: in every layer one sees, as the end of the change just made in the active one
	| { type: 'COMPLETE_FIT_TO_VIEW' }
	| { type: 'FLIP_LAYER'; payload: { layerIndex: number; direction: 'horizontal' | 'vertical'; centerX: number; centerY: number } }
	| { type: 'TOGGLE_PALETTE_APPLY_TO_ALL' }
	| { type: 'MARK_CLEAN' }
	| { type: 'PROJECT_SAVED'; payload: ProjectMeta; saved?: SavedFields; isOnlyStarted?: true } // saved: what the file holds; without it, the drawing as it is now. isOnlyStarted: a download that may have been given up, so it is as unsaved as it was
	| { type: 'DUPLICATE_PROJECT'; payload: { projectName: string } }
	| { type: 'SET_SOUNDS_ENABLED'; payload: boolean }
	| { type: 'TOGGLE_ANIMATION_MODE' }
	| { type: 'SET_ANIMATION_PLAYING'; payload: boolean }
	| { type: 'SET_ANIMATION_FRAMERATE'; payload: number }
	| { type: 'TOGGLE_ONION_SKIN' }
	| { type: 'TOGGLE_ANIMATION_FLAT_Z' }
	| { type: 'ADVANCE_ANIMATION_FRAME' }
	| { type: 'STEP_ANIMATION_FRAME'; payload: 1 | -1 }
	| { type: 'TOGGLE_ANIMATION_PLAYBACK_MODE' }
	| { type: 'SET_ANIMATION_EXPORT_LOOPS'; payload: number }
	| { type: 'SET_GIF_EXPORT_SCALE'; payload: number };
