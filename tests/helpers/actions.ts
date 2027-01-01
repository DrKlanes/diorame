// One entry (at least) per reducer action, with a payload that DOES something on richState(1):
// three layers with content, layer 1 (ink, T=30) active. `setup` runs first when the action needs
// a precondition. Used by the smoke test (every action runs) and by the isDirty test (every
// action that changes what a .dior holds must mark the document dirty).
import { stroke, blob, straight, base, diorOf, picture, PICTURE, type Action } from './fixtures';

export type CatalogueEntry = { label: string; setup?: Action[]; action: Action };

const grad: Action = { type: 'SET_PALETTE_MODE', payload: 'grad' };
const animation: Action = { type: 'TOGGLE_ANIMATION_MODE' };
const textOpen: Action[] = [{ type: 'START_TEXT_SESSION', payload: { x: 1, y: 2 } }, { type: 'UPDATE_TEXT_SESSION', payload: { content: 'hola' } }];
const taken = stroke('taken', 'ink', straight(300), 30, 1), two: Action = { type: 'GIVE_BACK_ELEMENTS', payload: [taken, stroke('stays', 'ink', straight(320), 30, 1)] };

export const CATALOGUE: readonly CatalogueEntry[] = [
	// Strokes and history
	{ label: 'ADD_SHAPE', action: { type: 'ADD_SHAPE', payload: stroke('new-a', 'ink', straight(300), 30, 1) } },
	{ label: 'ADD_SHAPES', action: { type: 'ADD_SHAPES', payload: [stroke('new-b', 'ink', straight(320), 30, 1), blob('new-c', 1, 40)] } },
	{ label: 'ADD_QUICKSHAPE', action: { type: 'ADD_QUICKSHAPE', payload: { hand: [stroke('qs-hand', 'ink', straight(340), 30, 1)], shape: [stroke('qs-shape', 'ink', straight(345), 30, 1)] } } },
	{ label: 'PERFECT_QUICKSHAPE', setup: [{ type: 'ADD_QUICKSHAPE', payload: { hand: [stroke('qs-hand-2', 'ink', straight(340), 30, 1)], shape: [stroke('qs-shape-2', 'ink', straight(345), 30, 1)] } }], action: { type: 'PERFECT_QUICKSHAPE', payload: [stroke('qs-shape-2', 'ink', straight(350), 30, 1)] } },
	// The Eraser that takes elements whole (v3.88.0): by the very shape, so the drawing has to be made of these two
	{ label: 'TAKE_ELEMENTS', setup: [two], action: { type: 'TAKE_ELEMENTS', payload: [taken] } },
	{ label: 'COMMIT_TAKEN_ELEMENTS', setup: [two, { type: 'TAKE_ELEMENTS', payload: [taken] }], action: { type: 'COMMIT_TAKEN_ELEMENTS' } },
	{ label: 'GIVE_BACK_ELEMENTS', action: two },
	{ label: 'UNDO', action: { type: 'UNDO' } },
	{ label: 'REDO', setup: [{ type: 'UNDO' }], action: { type: 'REDO' } },
	// Imported pictures (v3.30.0)
	{ label: 'ADD_SHAPE_LAYERS', action: { type: 'ADD_SHAPE_LAYERS', payload: [[blob('svg-a', 0, 40)], [blob('svg-b', 0, 60)]] } },
	{ label: 'PASTE_LAYERS', action: { type: 'PASTE_LAYERS', payload: { layers: [
		{ index: 1, position: 1, shapes: [stroke('paste-a', 'ink', straight(200), 12), blob('paste-b')], brush: { thickness: 12, mode: 'ink' }, renderMode: 'grad', gradParams: { angle: 45, intensity: 0.5, gradType: 'solid' } },
		{ index: 3, position: 3.5, shapes: [blob('paste-c')], renderMode: 'flat', gradParams: { angle: 90, intensity: 0.2, gradType: 'solid' } },
	], images: {}, dx: 10, dy: -5 } } },
	{ label: 'ADD_IMAGE', action: { type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: picture('pic-a', 'img-a') } } },
	{ label: 'ADD_IMAGES', action: { type: 'ADD_IMAGES', payload: { items: [{ asset: PICTURE, shape: picture('pic-m1', 'img-m1') }, { asset: PICTURE, shape: picture('pic-m2', 'img-m2') }] } } },
	{ label: 'REPLACE_IMAGE', setup: [{ type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: picture('pic-b', 'img-b') } }], action: { type: 'REPLACE_IMAGE', payload: { shapeId: 'pic-b', id: 'img-c', asset: PICTURE, inks: [['#223344', 1]] } } },
	// Brush thickness and mode
	{ label: 'SET_BRUSH_THICKNESS', action: { type: 'SET_BRUSH_THICKNESS', payload: 44 } },
	{ label: 'SET_BRUSH_THICKNESS_PREVIEW', action: { type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: 44 } },
	{ label: 'COMMIT_BRUSH_THICKNESS', setup: [{ type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: 44 }], action: { type: 'COMMIT_BRUSH_THICKNESS' } },
	{ label: 'SET_BRUSH_MODE', action: { type: 'SET_BRUSH_MODE', payload: 'tapered' } },
	{ label: 'SCALE_LAYER_THICKNESS_PREVIEW', action: { type: 'SCALE_LAYER_THICKNESS_PREVIEW', payload: 1.5 } },
	{ label: 'COMMIT_BRUSH_THICKNESS (escala)', setup: [{ type: 'SCALE_LAYER_THICKNESS_PREVIEW', payload: 1.5 }], action: { type: 'COMMIT_BRUSH_THICKNESS' } },
	{ label: 'SET_BRUSH_SCALE_PROPORTIONAL', action: { type: 'SET_BRUSH_SCALE_PROPORTIONAL', payload: false } },
	// Transform
	{ label: 'MOVE_LAYER', action: { type: 'MOVE_LAYER', payload: { layerIndex: 1, deltaX: 10, deltaY: -5 } } },
	{ label: 'TRANSFORM_LAYER', action: { type: 'TRANSFORM_LAYER', payload: { layerIndex: 1, transform: { rotation: 0.3, scale: 1.5, dx: 5, dy: 5, centerX: 100, centerY: 100 } } } },
	{ label: 'FLIP_LAYER', action: { type: 'FLIP_LAYER', payload: { layerIndex: 1, direction: 'horizontal', centerX: 0, centerY: 0 } } },
	{ label: 'TRANSFORM_ALL_LAYERS', action: { type: 'TRANSFORM_ALL_LAYERS', payload: { rotation: 0.3, scale: 0.5, dx: 5, dy: 5, centerX: 100, centerY: 100 } } },
	{ label: 'FLIP_ALL_LAYERS', action: { type: 'FLIP_ALL_LAYERS', payload: { direction: 'vertical', centerX: 0, centerY: 0 } } },
	{ label: 'SET_MOVE_ALL_LAYERS', setup: [{ type: 'SET_TOOL', payload: 'move' }], action: { type: 'SET_MOVE_ALL_LAYERS', payload: true } },
	// Layer structure
	{ label: 'NEXT_LAYER', action: { type: 'NEXT_LAYER' } },
	{ label: 'NEXT_LAYER (crea capa)', setup: [{ type: 'SET_CURRENT_LAYER', payload: 2 }], action: { type: 'NEXT_LAYER' } },
	{ label: 'PREV_LAYER', action: { type: 'PREV_LAYER' } },
	{ label: 'ADD_LAYER', action: { type: 'ADD_LAYER' } },
	{ label: 'SET_CURRENT_LAYER', action: { type: 'SET_CURRENT_LAYER', payload: 0 } },
	{ label: 'SET_LAYER_SELECTED', action: { type: 'SET_LAYER_SELECTED', payload: false } },
	{ label: 'DELETE_CURRENT_LAYER', action: { type: 'DELETE_CURRENT_LAYER' } },
	{ label: 'MERGE_LAYER_DOWN', action: { type: 'MERGE_LAYER_DOWN' } },
	{ label: 'REORDER_LAYERS', action: { type: 'REORDER_LAYERS', payload: { fromIndex: 0, toIndex: 2 } } },
	{ label: 'MOVE_LAYER_TO', action: { type: 'MOVE_LAYER_TO', payload: { fromIndex: 2, toIndex: 0 } } },
	{ label: 'DUPLICATE_LAYER', action: { type: 'DUPLICATE_LAYER', payload: 1 } },
	{ label: 'TOGGLE_LAYER_VISIBILITY', action: { type: 'TOGGLE_LAYER_VISIBILITY', payload: 0 } },
	{ label: 'TOGGLE_3D_LOCK', action: { type: 'TOGGLE_3D_LOCK', payload: 2 } },
	// Palette
	{ label: 'SET_PALETTE_MODE', action: grad },
	{ label: 'SET_PALETTE_GRADIENT_ANGLE', setup: [grad], action: { type: 'SET_PALETTE_GRADIENT_ANGLE', payload: 45 } },
	{ label: 'SET_PALETTE_GRADIENT_INTENSITY', setup: [grad], action: { type: 'SET_PALETTE_GRADIENT_INTENSITY', payload: 0.6 } },
	{ label: 'SET_PALETTE_GRADIENT_TYPE', setup: [grad], action: { type: 'SET_PALETTE_GRADIENT_TYPE', payload: 'fade' } },
	{ label: 'SET_PALETTE_GRADIENT_LIGHT', setup: [grad], action: { type: 'SET_PALETTE_GRADIENT_LIGHT', payload: { x: 0.3, y: -0.2 } } },
	{ label: 'SET_PALETTE_GRADIENT_SPREAD', setup: [grad], action: { type: 'SET_PALETTE_GRADIENT_SPREAD', payload: { whole: true } } },
	{ label: 'COMMIT_PALETTE_GRADIENT', setup: [grad, { type: 'SET_PALETTE_GRADIENT_ANGLE', payload: 45 }], action: { type: 'COMMIT_PALETTE_GRADIENT' } },
	{ label: 'SET_ACTIVE_PALETTE', action: { type: 'SET_ACTIVE_PALETTE', payload: 'alternative' } },
	{ label: 'CHANGE_INK', action: { type: 'CHANGE_INK', payload: { from: '#222222', to: '#6FD452' } }, setup: [{ type: 'ADD_SHAPE', payload: blob('ink-a', 1, 40) }] },
	{ label: 'TOGGLE_PALETTE_APPLY_TO_ALL', setup: [grad], action: { type: 'TOGGLE_PALETTE_APPLY_TO_ALL' } },
	{ label: 'SET_COLOR_INDEX', action: { type: 'SET_COLOR_INDEX', payload: 5 } },
	{ label: 'LOAD_COLOR', action: { type: 'LOAD_COLOR', payload: { paletteId: 'alternative', index: 5 } } },
	// Project
	{ label: 'LOAD_PROJECT', action: { type: 'LOAD_PROJECT', payload: diorOf(base('uniform', 12)) as never } },
	{ label: 'HELP_RESTORE', action: { type: 'HELP_RESTORE', payload: { before: base('uniform', 12) } } },
	{ label: 'MARK_CLEAN', action: { type: 'MARK_CLEAN' } },
	{ label: 'PROJECT_SAVED', action: { type: 'PROJECT_SAVED', payload: { projectId: 'p-saved', version: 3, createdAt: '2026-11-15T10:00:00.000Z', updatedAt: '2026-11-15T11:00:00.000Z', derivedFrom: null } } },
	{ label: 'DUPLICATE_PROJECT', action: { type: 'DUPLICATE_PROJECT', payload: { projectName: 'Copia' } } },
	{ label: 'SET_PROJECT_NAME', action: { type: 'SET_PROJECT_NAME', payload: 'Otro nombre' } },
	{ label: 'CLEAR_CANVAS', action: { type: 'CLEAR_CANVAS' } },
	// Text
	{ label: 'START_TEXT_SESSION', action: { type: 'START_TEXT_SESSION', payload: { x: 1, y: 2 } } },
	{ label: 'UPDATE_TEXT_SESSION', setup: [textOpen[0]], action: textOpen[1] },
	{ label: 'COMMIT_TEXT_SESSION', setup: textOpen, action: { type: 'COMMIT_TEXT_SESSION' } },
	{ label: 'CANCEL_TEXT_SESSION', setup: textOpen, action: { type: 'CANCEL_TEXT_SESSION' } },
	// FX
	{ label: 'SET_FX_INTENSITY', action: { type: 'SET_FX_INTENSITY', payload: { fx: 'grain', value: 0.7 } } },
	{ label: 'SET_PARTICLE_TYPE', action: { type: 'SET_PARTICLE_TYPE', payload: 'square' } },
	{ label: 'TOGGLE_FX', action: { type: 'TOGGLE_FX', payload: 'vignette' } },
	{ label: 'TOGGLE_FX_MASTER', setup: [{ type: 'TOGGLE_FX', payload: 'vignette' }], action: { type: 'TOGGLE_FX_MASTER' } },
	{ label: 'SET_SUPER_RISO', action: { type: 'SET_SUPER_RISO', payload: { paper: 'cream', maxInks: 3 } } },
	{ label: 'APPLY_SUPER_RISO_STYLE', action: { type: 'APPLY_SUPER_RISO_STYLE', payload: 'zine' } },
	// Camera and CINEMA
	{ label: 'SET_MODE', action: { type: 'SET_MODE', payload: 'cinematic' } },
	{ label: 'SET_CINEMATIC_TYPE', action: { type: 'SET_CINEMATIC_TYPE', payload: 'spiral' } },
	{ label: 'SET_CINEMATIC_SPEED', action: { type: 'SET_CINEMATIC_SPEED', payload: 0.9 } },
	{ label: 'UPDATE_CAMERA', action: { type: 'UPDATE_CAMERA', payload: { x: 12, rotation: 0.1 } } },
	{ label: 'SET_FOCAL_LENGTH', action: { type: 'SET_FOCAL_LENGTH', payload: 2000 } },
	{ label: 'SET_VIEW_ZOOM_OFFSET', action: { type: 'SET_VIEW_ZOOM_OFFSET', payload: -900 } },
	{ label: 'INIT_CINEMA_VIEW', action: { type: 'INIT_CINEMA_VIEW', payload: { focalLength: 3333, viewZoomOffset: -1111, layerSpacingFactor: 1.25, cinematicType: 'orbit' } } },
	{ label: 'SET_LAYER_SPACING_FACTOR', action: { type: 'SET_LAYER_SPACING_FACTOR', payload: 1.5 } },
	{ label: 'TOGGLE_HANDHELD', action: { type: 'TOGGLE_HANDHELD' } },
	{ label: 'SET_HANDHELD_INTENSITY', action: { type: 'SET_HANDHELD_INTENSITY', payload: 'high' } },
	{ label: 'SET_ORBIT_VIEW', action: { type: 'SET_ORBIT_VIEW', payload: { azimuth: 0.4, elevation: -0.1, panX: 30, panY: -12 } } },
	{ label: 'SET_POINT_OF_INTEREST', action: { type: 'SET_POINT_OF_INTEREST', payload: { x: 1, y: 2, z: -150 } } },
	// «Espacio»: a layer's depth position
	{ label: 'SET_LAYER_POSITION', action: { type: 'SET_LAYER_POSITION', payload: { layerIndex: 2, position: 6.5 } } },
	{ label: 'COMMIT_LAYER_POSITIONS', setup: [{ type: 'SET_LAYER_POSITION', payload: { layerIndex: 2, position: 6.5 } }], action: { type: 'COMMIT_LAYER_POSITIONS' } },
	{ label: 'RESET_LAYER_POSITION', setup: [{ type: 'SET_LAYER_POSITION', payload: { layerIndex: 2, position: 6.5 } }, { type: 'COMMIT_LAYER_POSITIONS' }], action: { type: 'RESET_LAYER_POSITION', payload: 2 } },
	{ label: 'RESET_LAYER_POSITIONS', setup: [{ type: 'SET_LAYER_POSITION', payload: { layerIndex: 1, position: 1.5 } }, { type: 'COMMIT_LAYER_POSITIONS' }], action: { type: 'RESET_LAYER_POSITIONS' } },
	{ label: 'CLEAR_POINT_OF_INTEREST', setup: [{ type: 'SET_POINT_OF_INTEREST', payload: { x: 1, y: 2, z: -150 } }], action: { type: 'CLEAR_POINT_OF_INTEREST' } },
	// DRAW view
	{ label: 'SET_DRAWING_ZOOM', action: { type: 'SET_DRAWING_ZOOM', payload: { zoom: 2, pan: { x: 10, y: 20 } } } },
	{ label: 'RESET_DRAWING_VIEW', setup: [{ type: 'SET_DRAWING_ZOOM', payload: { zoom: 2, pan: { x: 10, y: 20 } } }], action: { type: 'RESET_DRAWING_VIEW' } },
	{ label: 'SET_FLAT_FRAME_VIEW', action: { type: 'SET_FLAT_FRAME_VIEW', payload: { view: { zoom: 1, pan: { x: 0, y: 0 } }, zoom: 2, pan: { x: 10, y: 20 } } } },
	{ label: 'SET_GATE_VIEW', action: { type: 'SET_GATE_VIEW', payload: { zoom: 0.5, pan: { x: 10, y: 20 } } } },
	{ label: 'SET_FORMAT', action: { type: 'SET_FORMAT', payload: { type: '1:1', orientation: 'portrait', rect: { x: -200, y: -200, w: 400, h: 400 } } } },
	{ label: 'COMMIT_FORMAT_EDIT', action: { type: 'COMMIT_FORMAT_EDIT', payload: { before: null, after: { type: 'custom', orientation: 'landscape', rect: { x: -300, y: -100, w: 600, h: 200 } } } } },
	{ label: 'SET_VIEWPORT_SIZE', action: { type: 'SET_VIEWPORT_SIZE', payload: { w: 1280, h: 800 } } },
	{ label: 'COMPLETE_FIT_TO_VIEW', action: { type: 'COMPLETE_FIT_TO_VIEW' } },
	{ label: 'TOGGLE_GRID', action: { type: 'TOGGLE_GRID' } },
	// Animation
	{ label: 'TOGGLE_ANIMATION_MODE', action: animation },
	{ label: 'SET_ANIMATION_PLAYING', setup: [animation], action: { type: 'SET_ANIMATION_PLAYING', payload: true } },
	{ label: 'SET_ANIMATION_FRAMERATE', action: { type: 'SET_ANIMATION_FRAMERATE', payload: 8 } },
	{ label: 'SET_ANIMATION_EXPORT_LOOPS', action: { type: 'SET_ANIMATION_EXPORT_LOOPS', payload: 3 } },
	{ label: 'SET_GIF_EXPORT_SCALE', action: { type: 'SET_GIF_EXPORT_SCALE', payload: 0.5 } },
	{ label: 'TOGGLE_ONION_SKIN', action: { type: 'TOGGLE_ONION_SKIN' } },
	{ label: 'TOGGLE_ANIMATION_FLAT_Z', action: { type: 'TOGGLE_ANIMATION_FLAT_Z' } },
	{ label: 'ADVANCE_ANIMATION_FRAME', setup: [animation], action: { type: 'ADVANCE_ANIMATION_FRAME' } },
	{ label: 'STEP_ANIMATION_FRAME', setup: [animation], action: { type: 'STEP_ANIMATION_FRAME', payload: 1 } },
	{ label: 'TOGGLE_ANIMATION_PLAYBACK_MODE', action: { type: 'TOGGLE_ANIMATION_PLAYBACK_MODE' } },
	// UI and tool
	{ label: 'TOGGLE_WELCOME_MODAL', action: { type: 'TOGGLE_WELCOME_MODAL' } },
	{ label: 'SET_SOUNDS_ENABLED', action: { type: 'SET_SOUNDS_ENABLED', payload: false } },
	{ label: 'TOGGLE_UI', action: { type: 'TOGGLE_UI' } },
	{ label: 'SET_DRAWING_ACTIVE', action: { type: 'SET_DRAWING_ACTIVE', payload: true } },
	{ label: 'TOGGLE_SYMMETRY', action: { type: 'TOGGLE_SYMMETRY' } },
	{ label: 'SET_SYMMETRY_AXIS', action: { type: 'SET_SYMMETRY_AXIS', payload: { angle: 0.4, offset: 60 } } },
	{ label: 'TOGGLE_DRAW_BEHIND', action: { type: 'TOGGLE_DRAW_BEHIND' } },
	{ label: 'TOGGLE_DRAW_INSIDE', action: { type: 'TOGGLE_DRAW_INSIDE' } },
	{ label: 'TOGGLE_DRAW_UNDER', action: { type: 'TOGGLE_DRAW_UNDER' } },
	{ label: 'CLEAR_DRAW_MODES', setup: [{ type: 'TOGGLE_DRAW_INSIDE' }], action: { type: 'CLEAR_DRAW_MODES' } },
	{ label: 'TOGGLE_ORGANIC_MODE', action: { type: 'TOGGLE_ORGANIC_MODE' } },
	{ label: 'TOGGLE_BLOB_SMOOTHING', action: { type: 'TOGGLE_BLOB_SMOOTHING' } },
	{ label: 'TOGGLE_BRUSH_SMOOTHING', action: { type: 'TOGGLE_BRUSH_SMOOTHING' } },
	{ label: 'SET_ERASER', action: { type: 'SET_ERASER', payload: { as: 'stroke', thickness: 40 } } },
	{ label: 'TOGGLE_QUICKSHAPE', action: { type: 'TOGGLE_QUICKSHAPE' } },
	{ label: 'TOGGLE_QUICKSHAPE_PERFECT', action: { type: 'TOGGLE_QUICKSHAPE_PERFECT' } },
	{ label: 'SET_TOOL', action: { type: 'SET_TOOL', payload: 'move' } },
	{ label: 'TOGGLE_DARK_MODE', action: { type: 'TOGGLE_DARK_MODE' } },
	{ label: 'REQUEST_EXPORT', action: { type: 'REQUEST_EXPORT', payload: 'png' } },
	{ label: 'FINISH_EXPORT', setup: [{ type: 'REQUEST_EXPORT', payload: 'png' }], action: { type: 'FINISH_EXPORT' } },
	{ label: 'DISMISS_ONBOARDING', action: { type: 'DISMISS_ONBOARDING' } },
];
