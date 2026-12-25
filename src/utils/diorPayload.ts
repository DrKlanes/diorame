import { cinemaViewForSave } from './cinemaView';
import { cinemaWindow } from './orbitView';
import { referencedImages } from '../state/images';
import { commitTextSession, hasWords } from '../state/textSession';
import { DIOR_FORMAT_VERSION, type DiorFileMeta } from './projectMeta';
import type { AppState } from '../types/strataTypes';

// What a project saves besides its identity: the ONE list of fields a .dior and the autosave both hold.
// A new saved field goes here and
// into its reader, LOAD_PROJECT (state/loadProject.ts).
export function buildDiorFields(state: AppState, name: string) {
	return {
		// A text still open goes in as if it had been committed: «Guardado» must hold for what is on the screen.
		shapes: hasWords(state) ? commitTextSession(state).shapes : state.shapes, palette: state.palette, totalLayers: state.totalLayers,
		isDarkMode: state.isDarkMode, postProcessing: state.postProcessing,
		postProcessingEnabled: state.postProcessingEnabled,
		// Master FX OFF: the flags are all false and the look that was on is the snapshot.
		fxMasterEnabled: state.fxMasterEnabled, postProcessingSnapshot: state.postProcessingSnapshot,
		hiddenLayers: state.hiddenLayers, locked3DLayers: state.locked3DLayers,
		projectName: name, layerRenderModes: state.layerRenderModes,
		layerGradParams: state.layerGradParams, currentBrushThickness: state.currentBrushThickness,
		brushMode: state.brushMode, tool: state.tool, activePaletteId: state.activePaletteId,
		// A project without a view of its own (nobody has been in CINEMA yet) saves the defaults, not the placeholders.
		...cinemaViewForSave(state), cinematicSpeed: state.cinematicSpeed,
		isHandheldEnabled: state.isHandheldEnabled, handheldIntensity: state.handheldIntensity,
		paletteApplyToAllActive: state.paletteApplyToAllActive,
		paletteApplyToAllSnapshot: state.paletteApplyToAllSnapshot,
		// View state, not undo state — same category as hiddenLayers/locked3DLayers
		// above. Worth persisting: choosing a good CINEMA framing point takes real
		// work now that the picking is accurate, and losing it on
		// reload was real pain, not a theoretical one.
		pointOfInterest: state.pointOfInterest,
		// Órbita's pose: optional, null = the resting one. And the part of the scene CINEMA shows here (its
		// stage, or its Formato frame), so the diorama viewer opens on the same window: a fact of this device, stamped at
		// save, not state. Older apps ignore both.
		orbitView: state.orbitView,
		cinemaStage: cinemaWindow(state),
		// DRAW format guide: optional, null = no frame. Older apps ignore it. Always DRAW's frame,
		// and CINEMA's in `cinemaFormat` (older apps ignore it; a file without it gives CINEMA a copy of `format`).
		format: state.mode === 'drawing' ? state.format : state.otherFormat,
		cinemaFormat: state.mode === 'drawing' ? state.otherFormat : state.format,
		// Brush thickness and mode of each layer: optional. A layer with strokes answers with theirs
		// anyway; this is what lets an EMPTY layer keep the pair chosen for it. Older apps ignore it.
		layerBrushSettings: state.layerBrushSettings,
		// Imported pictures: optional, only those a shape uses. Older apps ignore it (and draw each picture
		// as a filled quad of its colour).
		images: referencedImages(state.shapes, state.images),
		// «Espacio»: the depth position of each layer. Optional: written only while some layer is moved (undefined
		// leaves the JSON without the key). Older apps ignore it and show the layers evenly spaced.
		layerPositions: state.layerPositions ?? undefined,
	};
}

// What files of before v2.3.0 call two of those fields.
const OLD_NAMES = ['lineMode', 'currentLineThickness'];
const SHAPE_TYPES = ['stroke', 'text', 'image'];

/** Whether a file carries something this version does not know, and would drop on saving. `formatVersion` alone does not
 *  tell: a new field does not raise it (`images`, `layerPositions`). */
export function isFromNewerVersion(json: any, state: AppState): boolean {
	const known = new Set(['meta', ...OLD_NAMES, ...Object.keys(buildDiorFields(state, ''))]);
	return json.meta?.formatVersion > DIOR_FORMAT_VERSION
		|| Object.keys(json).some(k => !known.has(k))
		|| json.shapes.some((s: any) => s?.type != null && !SHAPE_TYPES.includes(s.type));
}

/** What a save wrote, to be compared with the drawing once the write has finished. */
export type SavedFields = Partial<ReturnType<typeof buildDiorFields>>;

// Navigation and facts of the device: they travel in the file, but moving them does not dirty the drawing.
const NOT_CONTENT = new Set(['tool', 'cinemaStage', 'palette', 'currentBrushThickness', 'brushMode']);

const sameValue = (a: unknown, b: unknown): boolean => {
	if (a === b) return true;
	if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
	const x = a as Record<string, unknown>, y = b as Record<string, unknown>, keys = Object.keys(x);
	return keys.length === Object.keys(y).length && keys.every(k => x[k] === y[k]);
};

/** Whether the drawing still is what that save wrote: writing takes a while, and the user can go on drawing. */
export function isStillAsSaved(saved: SavedFields, state: AppState): boolean {
	const now: Record<string, unknown> = buildDiorFields(state, state.projectName);
	return Object.keys(now).every(k => NOT_CONTENT.has(k) || sameValue((saved as Record<string, unknown>)[k], now[k]));
}

// The JSON a .dior holds (here so "Save" and "Super Riso ↗" write the same file).
export function buildDiorData(state: AppState, name: string, fileMeta: DiorFileMeta) {
	return { meta: fileMeta, ...buildDiorFields(state, name) };
}

// What the autosave holds: the same fields, with the project's identity as `meta` (.dior v2: a recovered
// project keeps its projectId and version). No formatVersion, shape count or thumbnail: those belong to a file.
export function buildAutosaveData(state: AppState) {
	return { meta: state.projectMeta, ...buildDiorFields(state, state.projectName) };
}
