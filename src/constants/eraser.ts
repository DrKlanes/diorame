// How the Eraser of the new interface works: with a patch, closed like Blob (today's, and the one it starts with), with a stroke,
// like the Pincel, or taking away whole each element it touches. What it is set to is its own and of this browser: never in the
// .dior, the history or isDirty, and never shared with the Pincel or with a layer. With today's interface it always is a patch.
import type { BrushMode } from '../types/strataTypes';
import { NEW_INTERFACE } from '../utils/newInterface';
import { BRUSH_THICKNESS_MAX, BRUSH_THICKNESS_MIN } from './brush';

export type EraserSettings = Readonly<{
	as: 'patch' | 'stroke' | 'element';
	/** Of the stroke: its line, how thick, and whether each line is smoothed. */
	mode: BrushMode;
	thickness: number;
	smoothing: Readonly<Record<BrushMode, boolean>>;
}>;

/** In the order its button goes round them. */
export const ERASER_WAYS = ['patch', 'stroke', 'element'] as const;
export const ERASER_DEFAULTS: EraserSettings = { as: 'patch', mode: 'ink', thickness: 25, smoothing: { uniform: false, tapered: false, ink: false, cleanInk: false } };
export const ERASER_STORAGE_KEY = 'diorame-eraser';

/** What was remembered, each thing only if it is one of those it can be. */
export function eraserFrom(kept: unknown): EraserSettings {
	const { as, mode, thickness, smoothing } = (kept && typeof kept === 'object' ? kept : {}) as Partial<Record<keyof EraserSettings, unknown>>;
	const lines = Object.keys(ERASER_DEFAULTS.smoothing) as BrushMode[], on = (smoothing && typeof smoothing === 'object' ? smoothing : {}) as Record<string, unknown>;
	return {
		as: ERASER_WAYS.find(way => way === as) ?? ERASER_DEFAULTS.as,
		mode: lines.find(line => line === mode) ?? ERASER_DEFAULTS.mode,
		thickness: typeof thickness === 'number' && thickness >= BRUSH_THICKNESS_MIN && thickness <= BRUSH_THICKNESS_MAX ? thickness : ERASER_DEFAULTS.thickness,
		smoothing: { uniform: on.uniform === true, tapered: on.tapered === true, ink: on.ink === true, cleanInk: on.cleanInk === true },
	};
}

/** Never throws (private mode, blocked storage, Node). */
export const readEraser = (): EraserSettings => {
	if (!NEW_INTERFACE) return ERASER_DEFAULTS;
	try { return eraserFrom(JSON.parse(window.localStorage.getItem(ERASER_STORAGE_KEY) ?? 'null')); } catch (_) { return ERASER_DEFAULTS; }
};

export const writeEraser = (eraser: EraserSettings): void => {
	try { window.localStorage.setItem(ERASER_STORAGE_KEY, JSON.stringify(eraser)); } catch (_) { /* not remembered this time */ }
};
