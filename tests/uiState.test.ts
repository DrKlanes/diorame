// The interface is not repainted when only the drawing view or CINEMA's camera moves, nor the camera's controls when only
// the view does (StrataContext: useStrata / useStrataCamera / useStrataLive, utils/uiState.ts).
// Both directions matter: a pan that counts as «something else» brings back the slow pan; an action that changes anything
// else and counts as «only the view» would leave the interface showing an old state.
import { describe, it, expect } from 'vitest';
import { CATALOGUE } from './helpers/actions';
import { richState, run } from './helpers/fixtures';
import { onlyViewChanged, onlyViewOrCameraChanged } from '../src/utils/uiState';
import type { AppState } from '../src/types/strataTypes';

/** The actions of the whole reducer that leave a state as it was for one of the two. */
const quietFor = (same: (a: AppState, b: AppState) => boolean): string[] => CATALOGUE.filter(({ setup = [], action }) => {
	const before = run(richState(), ...setup);
	return same(before, run(before, action));
}).map(c => c.label);

describe('onlyViewChanged', () => {
	it('is true for a pan, a zoom and both at once', () => {
		const s = richState();
		expect(onlyViewChanged(s, run(s, { type: 'SET_DRAWING_ZOOM', payload: { zoom: s.drawingZoom, pan: { x: 40, y: -12 } } }))).toBe(true);
		expect(onlyViewChanged(s, run(s, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 2.5 } }))).toBe(true);
	});

	it('is false as soon as anything else changes, also together with the view', () => {
		const s = richState();
		const panned = run(s, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 2, pan: { x: 9, y: 9 } } });
		expect(onlyViewChanged(s, run(panned, { type: 'TOGGLE_DARK_MODE' }))).toBe(false);
	});

	// An action that changes something the interface shows must repaint it. The first three only move the view; the
	// last one sets the value it already has here.
	it('in the whole reducer, only these leave the camera controls as they were', () => {
		expect(quietFor(onlyViewChanged)).toEqual(['SET_DRAWING_ZOOM', 'RESET_DRAWING_VIEW', 'COMPLETE_FIT_TO_VIEW', 'SET_SOUNDS_ENABLED']);
	});
});

describe('onlyViewOrCameraChanged', () => {
	const steps = [
		{ type: 'SET_VIEW_ZOOM_OFFSET', payload: -1234 },
		{ type: 'SET_FOCAL_LENGTH', payload: 1600 },
		{ type: 'SET_LAYER_SPACING_FACTOR', payload: 0.4 },
		{ type: 'SET_CINEMATIC_SPEED', payload: 0.3 },
	] as const;

	it('is true for a step of any camera slider and of a drag that goes on', () => {
		const s: AppState = { ...richState(), isDirty: true };
		for (const step of steps) expect(onlyViewOrCameraChanged(s, run(s, step)), step.type).toBe(true);
		const framed = run(s, { type: 'SET_POINT_OF_INTEREST', payload: { x: 10, y: 20, z: 0 } });
		expect(onlyViewOrCameraChanged(framed, run(framed, { type: 'SET_POINT_OF_INTEREST', payload: { x: 11, y: 20, z: 0 } }))).toBe(true);
	});

	it('is false for what the interface shows: the first unsaved change, and a point of interest that appears or goes', () => {
		const saved: AppState = { ...richState(), isDirty: false, pointOfInterest: null };
		for (const step of steps) expect(onlyViewOrCameraChanged(saved, run(saved, step)), step.type).toBe(false);
		const unsaved: AppState = { ...saved, isDirty: true };
		const framed = run(unsaved, { type: 'SET_POINT_OF_INTEREST', payload: { x: 10, y: 20, z: 0 } });
		expect(onlyViewOrCameraChanged(unsaved, framed)).toBe(false);
		expect(onlyViewOrCameraChanged(framed, run(framed, { type: 'CLEAR_POINT_OF_INTEREST' }))).toBe(false);
	});

	it('is false when the camera moves together with anything else', () => {
		const s: AppState = { ...richState(), isDirty: true };
		expect(onlyViewOrCameraChanged(s, run(s, steps[0], { type: 'TOGGLE_DARK_MODE' }))).toBe(false);
	});

	// An action that changes something the interface shows must repaint it: this list grows only on purpose.
	it('in the whole reducer, only these leave the interface as it was', () => {
		expect(quietFor(onlyViewOrCameraChanged)).toEqual([
			'SET_CINEMATIC_SPEED', 'SET_FOCAL_LENGTH', 'SET_VIEW_ZOOM_OFFSET', 'SET_LAYER_SPACING_FACTOR',
			'SET_DRAWING_ZOOM', 'RESET_DRAWING_VIEW', 'COMPLETE_FIT_TO_VIEW', 'SET_SOUNDS_ENABLED',
		]);
	});
});
