// The interface is not repainted when only the drawing view moves (StrataContext: useStrata / useStrataLive, utils/uiState.ts).
// Both directions matter: a pan that counts as «something else» brings back the slow pan; an action that changes anything
// else and counts as «only the view» would leave the interface showing an old state.
import { describe, it, expect } from 'vitest';
import { CATALOGUE } from './helpers/actions';
import { richState, run } from './helpers/fixtures';
import { onlyViewChanged } from '../src/utils/uiState';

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
	it('in the whole reducer, only these leave the interface as it was', () => {
		const quiet = CATALOGUE.filter(({ setup = [], action }) => {
			const before = run(richState(), ...setup);
			return onlyViewChanged(before, run(before, action));
		}).map(c => c.label);
		expect(quiet).toEqual(['SET_DRAWING_ZOOM', 'RESET_DRAWING_VIEW', 'COMPLETE_FIT_TO_VIEW', 'SET_SOUNDS_ENABLED']);
	});
});
