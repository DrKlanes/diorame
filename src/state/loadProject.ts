// LOAD_PROJECT: the reader of a .dior (and of the autosave and the example scene). The saved values rule and the
// defaults fill the gaps, field by field, never with the state of the project that was open (CLAUDE.md). Its writer
// is utils/diorPayload.ts.
import { initialState } from '../constants/initialState';
import { sanitizeSuperRiso } from '../constants/superRiso';
import { FIXED_PALETTE, ALTERNATIVE_PALETTE } from '../constants/palette';
import { MAX_LAYERS } from '../constants/layers';
import { BRUSH_THICKNESS_MIN, BRUSH_THICKNESS_MAX } from '../constants/brush';
import { CINEMA_VIEW_DEFAULTS } from '../constants/cinemaView';
import { UNTITLED_PROJECT_SENTINEL } from '../constants/project';
import { createProjectMeta, readProjectMeta } from '../utils/projectMeta';
import { resolveLayerBrush } from '../utils/layerBrush';
import { sanitizeFormat } from '../utils/formatFrame';
import { sanitizeOrbitView } from '../utils/orbitView';
import { readableShapes, isPointList } from '../utils/readableShapes';
import { dropBadFields, gradientFrom, numberIn, numbersOr, planeOf, safeColor } from '../utils/safeFields';
import { readLayerPositions } from '../utils/layerDepth';
import { isStrokeHand } from '../utils/strokeHand';
import { readImages } from './images';
import type {
	AppState, Shape, ToolType, CinematicType, HandheldIntensity, HistorySnapshot, LayerGradParams, PostProcessingEnabled,
} from '../types/strataTypes';
import type { Action } from '../types/strataActions';

// Moved to utils/readableShapes.ts: the load worker counts with the same rule. Re-exported for its users.
export { readableShapes };

export function loadProject(state: AppState, action: Extract<Action, { type: 'LOAD_PROJECT' }>): AppState {
	// Ensure we merge postProcessing settings correctly to avoid undefined values
	// Legacy migration: drop risoInkBlend if present (was never in stable releases)
	const incomingPostProcessing: any = action.payload.postProcessing || {};
	const mergedPostProcessing = numbersOr({
		...initialState.postProcessing,
		...incomingPostProcessing
	}, initialState.postProcessing);
	delete (mergedPostProcessing as { risoInkBlend?: unknown }).risoInkBlend;
	// Super Riso: nested object, merged and sanitised field by field (no allow-list
	// here). Files from before it open with the defaults.
	mergedPostProcessing.superRiso = sanitizeSuperRiso(incomingPostProcessing.superRiso);
	// Legacy migration: grungeOverlay -> grunge
	const incomingPostProcessingEnabled: any = action.payload.postProcessingEnabled || {};
	const mergedPostProcessingEnabled = {
		...initialState.postProcessingEnabled,
		...incomingPostProcessingEnabled,
		grunge: incomingPostProcessingEnabled.grunge ?? incomingPostProcessingEnabled.grungeOverlay ?? false
	};
	delete (mergedPostProcessingEnabled as { grungeOverlay?: unknown }).grungeOverlay;
	if (typeof mergedPostProcessingEnabled.superRiso !== 'boolean') mergedPostProcessingEnabled.superRiso = initialState.postProcessingEnabled.superRiso;
	// Master FX OFF: while it is off every flag is false and the look that was on lives in the
	// snapshot, so both travel in the file. The snapshot is restored only with the master off, one boolean
	// per known FX; a stray or empty one is dropped, and loading never inherits the previous project's.
	const rawFxSnapshot: any = action.payload.postProcessingSnapshot;
	let loadedFxSnapshot: PostProcessingEnabled | null = null;
	if (action.payload.fxMasterEnabled === false && rawFxSnapshot && typeof rawFxSnapshot === 'object' && !Array.isArray(rawFxSnapshot)) {
		const snap = Object.fromEntries(
			Object.keys(initialState.postProcessingEnabled).map(k => [k, rawFxSnapshot[k] === true])
		) as PostProcessingEnabled;
		if (Object.values(snap).some(v => v)) loadedFxSnapshot = snap;
	}

	// Only 'flat' / 'grad' under a layer position: anything else used to reach the palette selector as it came.
	const rawRenderModes: unknown = action.payload.layerRenderModes;
	const loadedLayerRenderModes = Object.fromEntries(
		Object.entries(rawRenderModes && typeof rawRenderModes === 'object' ? rawRenderModes : {})
			.filter(([k, v]) => /^\d+$/.test(k) && (v === 'flat' || v === 'grad'))
	) as Record<number, 'flat' | 'grad'>;
	const rawGradParams = action.payload.layerGradParams || {};
	const loadedLayerGradParams = Object.fromEntries(
		Object.entries(rawGradParams).map(([k, v]: [string, any]) => [k, gradientFrom(v)])
	) as Record<number, LayerGradParams>;

	const loadedPaletteId = action.payload.activePaletteId === 'alternative' ? 'alternative' : 'primary';
	const loadedPalette = loadedPaletteId === 'alternative' ? ALTERNATIVE_PALETTE : FIXED_PALETTE;

	// ── Whitelist validation: only accept known keys with type guards ──
	// Per-shape migration: map legacy lineMode/lineThickness → brushMode/brushThickness
	// A shape that cannot be drawn is left out and the rest of the drawing opens; see readableShapes.
	const rawShapes = readableShapes(action.payload.shapes);
	const mappedShapes: Shape[] = rawShapes.map((shape: any) => {
		const brushMode = shape.brushMode ?? shape.lineMode;
		const brushThickness = shape.brushThickness ?? shape.lineThickness;
		const { lineMode: _lm, lineThickness: _lt, ...rest } = shape;
		const result: any = { ...rest };
		if (brushMode !== undefined) result.brushMode = brushMode;
		if (brushThickness !== undefined) result.brushThickness = brushThickness;
		// A file can come from someone else (utils/safeFields.ts). textMatrix: texts saved before v3.17.56
		// have none and read their `rotation`; a malformed or degenerate one is dropped, falling back to that same rotation.
		result.color = safeColor(result.color);
		result.zIndex = planeOf(result.zIndex);
		dropBadFields(result);
		// Creation time: a finite number or nothing (older files fall back to the array index).
		if ('t' in result && !(typeof result.t === 'number' && Number.isFinite(result.t))) delete result.t;
		// The spine, the eraser polygon and the hand are optional: a damaged one goes, the shape stays (it keeps its outline).
		if ('hand' in result && !isStrokeHand(result.hand)) delete result.hand;
		if (result.originalPoints != null && !isPointList(result.originalPoints)) delete result.originalPoints;
		if (result.eraserPolygon != null && !isPointList(result.eraserPolygon)) delete result.eraserPolygon;
		return result as Shape;
	});
	// Imported pictures: a picture shape without a readable picture is left out; the map keeps what shapes use.
	const { shapes: safeShapes, images: loadedImages } = readImages(mappedShapes, action.payload.images);
	const safeTotalLayers = Math.floor(numberIn(action.payload.totalLayers, 1, MAX_LAYERS, 1));
	// Hidden and pinned layers: positions of layers that exist, each once.
	const layerIndices = (raw: unknown): number[] => (Array.isArray(raw)
		? [...new Set(raw.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < safeTotalLayers))] : []);
	const safeHiddenLayers = layerIndices(action.payload.hiddenLayers);
	const safeLocked3DLayers = layerIndices(action.payload.locked3DLayers);
	// Per-layer brush pairs (an additive field: files without it open as before, with none). A pair
	// is kept for a layer that exists when it has a positive thickness and a known mode. A layer with strokes
	// still answers with THEIR pair (resolveLayerBrush): this is what an empty layer keeps of its own.
	const rawBrushSettings: unknown = action.payload.layerBrushSettings;
	const loadedLayerBrushSettings = Object.fromEntries(
		Object.entries(rawBrushSettings && typeof rawBrushSettings === 'object' ? rawBrushSettings : {})
			.filter(([k, v]: [string, any]) => /^\d+$/.test(k) && Number(k) < safeTotalLayers && !!v && typeof v === 'object'
				&& Number.isFinite(v.thickness) && v.thickness > 0 && ['tapered', 'uniform', 'ink', 'cleanInk'].includes(v.mode))
			.map(([k, v]: [string, any]) => [k, Object.fromEntries(Object.entries(v).filter(([field]) => field === 'thickness' || field === 'mode'))])
	) as AppState['layerBrushSettings'];
	// Tool-value backward compat: until v2.3.0 'brush' was the blob and 'line' the brush. That release
	// renamed both and, in the same commit, the keys the file saves next to them (lineMode /
	// currentLineThickness → brushMode / currentBrushThickness), which every save since then writes.
	// So a file with the new keys already speaks today's names and only an older one is translated.
	// Not the v2 meta: files of v2.3.0–v3.20.x have none, and the autosave carries no formatVersion.
	const savedWithCurrentToolNames = 'brushMode' in action.payload || 'currentBrushThickness' in action.payload;
	let rawTool = action.payload.tool;
	if (!savedWithCurrentToolNames) {
		if (rawTool === 'brush') rawTool = 'blob';
		else if (rawTool === 'line') rawTool = 'brush';
	}
	const safeTool = (typeof rawTool === 'string' && ['blob', 'eraser', 'brush', 'move', 'text'].includes(rawTool))
		? rawTool as ToolType : 'blob';
	// brushMode with fallback to legacy lineMode
	const rawBrushMode = action.payload.brushMode ?? action.payload.lineMode;
	const safeBrushMode = (typeof rawBrushMode === 'string' && ['tapered', 'uniform', 'ink', 'cleanInk'].includes(rawBrushMode))
		? rawBrushMode : 'tapered';
	// currentBrushThickness with fallback to legacy currentLineThickness
	const rawBrushThickness = (typeof action.payload.currentBrushThickness === 'number' && action.payload.currentBrushThickness > 0)
		? action.payload.currentBrushThickness
		: (typeof action.payload.currentLineThickness === 'number' && action.payload.currentLineThickness > 0)
			? action.payload.currentLineThickness
			: 25;
	// The file's currentBrushThickness is the value of whichever layer was active at save. Layer 0 opens
	// with its own pair: its strokes' or, when it has none, the one saved for it.
	// That pair is what is on the canvas, so it is taken as it is, also outside the slider's range (a
	// resized stroke, D3/D4: stored exact, rounded for display). Only the file's loose tool value is
	// clamped to the range (older files go up to 100): it is tool state, not geometry, and the
	// control has to land somewhere sane. Shapes are untouched either way (see constants/brush.ts).
	const layer0Brush = resolveLayerBrush(safeShapes, 0, loadedLayerBrushSettings[0]);
	const safeBrushThickness = layer0Brush?.thickness ?? Math.min(Math.max(rawBrushThickness, BRUSH_THICKNESS_MIN), BRUSH_THICKNESS_MAX);
	// Gaps take the defaults, never the previous project's values (state.* would leak them).
	const safeIsDarkMode = typeof action.payload.isDarkMode === 'boolean' ? action.payload.isDarkMode : initialState.isDarkMode;
	const safeCinematicType = (typeof action.payload.cinematicType === 'string' && ['flat', 'forward', 'spiral', 'yoyo', 'pulse', 'twist', 'arc', 'crane', 'truck', 'orbit', 'zoom', 'storytelling'].includes(action.payload.cinematicType))
		? action.payload.cinematicType as CinematicType : CINEMA_VIEW_DEFAULTS.cinematicType;
	const rawProjectName = typeof action.payload.projectName === 'string'
		? action.payload.projectName.slice(0, 100) : initialState.projectName;
	// Backward compat: legacy .dior files (pre-v2.1.0) saved the literal 'Untitled Project'
	// instead of the sentinel. Normalize so display goes through i18n.
	const safeProjectName = rawProjectName === 'Untitled Project' ? UNTITLED_PROJECT_SENTINEL : rawProjectName;
	const safeFocalLength = numberIn(action.payload.focalLength, 1, 1e6, CINEMA_VIEW_DEFAULTS.focalLength);
	const safeViewZoomOffset = numberIn(action.payload.viewZoomOffset, -1e6, 1e6, CINEMA_VIEW_DEFAULTS.viewZoomOffset);
	const safeLayerSpacingFactor = numberIn(action.payload.layerSpacingFactor, -100, 100, CINEMA_VIEW_DEFAULTS.layerSpacingFactor);
	const safeCinematicSpeed = numberIn(action.payload.cinematicSpeed, -100, 100, initialState.cinematicSpeed);
	const safeIsHandheldEnabled = typeof action.payload.isHandheldEnabled === 'boolean' ? action.payload.isHandheldEnabled : initialState.isHandheldEnabled;
	const safeHandheldIntensity = (typeof action.payload.handheldIntensity === 'string' && ['low', 'medium', 'high'].includes(action.payload.handheldIntensity as string)) ? action.payload.handheldIntensity as HandheldIntensity : initialState.handheldIntensity;
	const safeFxMasterEnabled = typeof action.payload.fxMasterEnabled === 'boolean' ? action.payload.fxMasterEnabled : true;
	const safePaletteApplyToAllActive = typeof action.payload.paletteApplyToAllActive === 'boolean'
		? action.payload.paletteApplyToAllActive : false;
	const safePaletteApplyToAllSnapshot = (action.payload.paletteApplyToAllSnapshot &&
		typeof action.payload.paletteApplyToAllSnapshot === 'object')
		? action.payload.paletteApplyToAllSnapshot : null;
	// Pre-v3.17.26 .dior files carry no pointOfInterest at all.
	// undefined must resolve to null (no CINEMA framing point), never leak a partial
	// or malformed object through: the CINEMA render path reads poi.x/y/z unchecked.
	const rawPoi: any = action.payload.pointOfInterest;
	const safePointOfInterest = (rawPoi && typeof rawPoi === 'object'
		&& isPointList([rawPoi]) && Number.isFinite(rawPoi.z))
		? { x: rawPoi.x, y: rawPoi.y, z: rawPoi.z } : null;
	// «Espacio»: a file without positions (every one before them) opens with none; odd values are put right.
	const loadedLayerPositions = readLayerPositions(action.payload.layerPositions, safeTotalLayers);

	const initialSnapshot: HistorySnapshot = {
		shapes: safeShapes,
		totalLayers: safeTotalLayers,
		layerRenderModes: loadedLayerRenderModes,
		layerGradParams: loadedLayerGradParams,
		layerBrushSettings: loadedLayerBrushSettings,
		activePaletteId: loadedPaletteId,
		...(loadedLayerPositions ? { layerPositions: loadedLayerPositions } : {}),
	};

	return {
		...state,
		// Whitelisted fields only — no ...action.payload spread
		shapes: safeShapes,
		totalLayers: safeTotalLayers,
		isDarkMode: safeIsDarkMode,
		cinematicType: safeCinematicType,
		projectName: safeProjectName,
		// .dior v2: a file (or autosave) without meta gets a new identity, written at the next save.
		projectMeta: readProjectMeta(action.payload.meta) ?? createProjectMeta(),
		postProcessing: mergedPostProcessing,
		postProcessingEnabled: loadedFxSnapshot
			? Object.fromEntries(Object.keys(mergedPostProcessingEnabled).map(k => [k, false])) as PostProcessingEnabled
			: mergedPostProcessingEnabled,
		fxMasterEnabled: loadedFxSnapshot ? false : safeFxMasterEnabled,
		postProcessingSnapshot: loadedFxSnapshot,
		history: [initialSnapshot],
		historyIndex: 0,
		camera: { x: 0, y: 0, z: 0, rotation: 0 },
		currentLayerIndex: 0,
		mode: 'drawing',
		tool: safeTool,
		textSession: initialState.textSession,
		hiddenLayers: safeHiddenLayers,
		locked3DLayers: safeLocked3DLayers,
		// Re-derived, never restored from the file — it is not serialized. Opening a
		// project always starts selected, like a fresh session.
		isLayerSelected: true,
		moveAllLayers: false,
		isLayerSolo: false,
		drawingZoom: 1,
		drawingPan: { x: 0, y: 0 },
		otherView: null,
		flatFrameView: null,
		gateView: null,
		flatCamera: null,
		askedDistance: null,
		layerRenderModes: loadedLayerRenderModes,
		layerGradParams: loadedLayerGradParams,
		layerBrushSettings: loadedLayerBrushSettings,
		paletteMode: loadedLayerRenderModes[0] || 'flat',
		currentBrushThickness: safeBrushThickness,
		brushMode: layer0Brush?.mode ?? safeBrushMode,
		activePaletteId: loadedPaletteId,
		palette: loadedPalette,
		focalLength: safeFocalLength,
		viewZoomOffset: safeViewZoomOffset,
		layerSpacingFactor: safeLayerSpacingFactor,
		cinematicSpeed: safeCinematicSpeed,
		isHandheldEnabled: safeIsHandheldEnabled,
		handheldIntensity: safeHandheldIntensity,
		shouldFitToView: true,
		isDrawing: false,
		symmetryAxis: initialState.symmetryAxis,
		paletteApplyToAllActive: safePaletteApplyToAllActive,
		paletteApplyToAllSnapshot: safePaletteApplyToAllSnapshot,
		pointOfInterest: safePointOfInterest,
		layerPositions: loadedLayerPositions,
		// A file without it (before v3.31.36): the resting pose, never the previous project's.
		orbitView: sanitizeOrbitView(action.payload.orbitView),
		// Absent or malformed → no frame; never the previous project's.
		format: sanitizeFormat(action.payload.format),
		// CINEMA's frame (a project opens in DRAW). An older file (no `cinemaFormat`) had one frame for both
		// modes: CINEMA starts with a copy of it, as it looked when saved, and from then on each mode keeps its own.
		otherFormat: sanitizeFormat('cinemaFormat' in action.payload ? action.payload.cinemaFormat : action.payload.format),
		images: loadedImages,
		isDirty: action.unsaved === true,
		projectWasLoaded: true,
		// The file's view stands; its gaps were filled above with the defaults, never with the previous project's.
		cinemaViewInitialized: true,
	};
}
