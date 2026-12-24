import { MAX_IMAGES } from '../constants/imageImport';
import { BASE_DEPTH_STEP, MAX_LAYERS } from '../constants/layers';
import { referencedImages } from '../state/images';
import type { Dispatch } from 'react';
import type { TranslationParams } from '../i18n';
import type { AppState } from '../types/strataTypes';
import type { Action } from '../types/strataActions';

// Where what is imported goes (pictures, PSD, SVG), when, and how much of it fits.

/** What an import works on: the open drawing, and the words of its notices. */
export type Importing = {
	dispatch: Dispatch<Action>;
	getState: () => AppState;
	t: (key: string, params?: TranslationParams) => string;
};

/** Long side of a new picture (or of a PSD's document) on screen, as a share of the window's shorter side. */
const FIT = 0.6;

/** Free picture slots and free layers for an import (the active layer counts when empty). */
export function roomFor(s: AppState): { images: number; layers: number } {
	const activeEmpty = !s.shapes.some(x => x.zIndex === s.currentLayerIndex * -BASE_DEPTH_STEP);
	return {
		images: MAX_IMAGES - Object.keys(referencedImages(s.shapes, s.images)).length,
		layers: MAX_LAYERS - s.totalLayers + (activeEmpty ? 1 : 0),
	};
}

/** A stroke begun while a file is read is finished first: picking the Move tool under it would lose it. */
export async function strokeFinished(getState: () => AppState): Promise<void> {
	while (getState().isDrawing) await new Promise(r => setTimeout(r, 100));
}

/**
 * Centre of the view on the active layer's plane (the camera sits on it: scale 1 there), and the long side something new
 * gets. In CINEMA, the view DRAW was left with: that is where it will be looked for.
 */
export function importSpot(s: AppState): { cx: number; cy: number; side: number } {
	const view = s.mode === 'cinematic' && s.otherView ? s.otherView : { zoom: s.drawingZoom, pan: s.drawingPan };
	const zoom = view.zoom || 1;
	return { cx: -view.pan.x / zoom, cy: -view.pan.y / zoom, side: Math.min(window.innerWidth, window.innerHeight) * FIT / zoom };
}
