// Deleting a layer asks nothing, so undo has to bring all of it back: what is painted on it, its pictures, where it was in depth, its finish and
// its brush, and whether it was hidden, pinned or in focus, that is in no snapshot (HistorySnapshot.deletedLayer).
import { describe, expect, it } from 'vitest';
import { layerOf, picture, PICTURE, richState, run, type Action } from './helpers/fixtures';
import type { AppState } from '../src/types/strataTypes';

const DELETE: Action = { type: 'DELETE_CURRENT_LAYER' }, UNDO: Action = { type: 'UNDO' }, REDO: Action = { type: 'REDO' };
const go = (payload: number): Action => ({ type: 'SET_CURRENT_LAYER', payload });
const hide = (payload: number): Action => ({ type: 'TOGGLE_LAYER_VISIBILITY', payload });
const pin = (payload: number): Action => ({ type: 'TOGGLE_3D_LOCK', payload });

/** Three layers with strokes, blobs, an eraser and a text, a picture on a fourth one, and `at` with everything else a layer can have. */
const full = (at: number): AppState => run(richState(1),
	{ type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: picture('foto', 'px') } },
	{ type: 'SET_LAYER_POSITION', payload: { layerIndex: 3, position: 8 } }, { type: 'SET_LAYER_POSITION', payload: { layerIndex: at, position: at + .5 } }, { type: 'COMMIT_LAYER_POSITIONS' },
	go(at), { type: 'SET_PALETTE_MODE', payload: 'grad' },
	hide(at), pin(at), { type: 'SET_FX_INTENSITY', payload: { fx: 'focusTargetLayer', value: at } });
const whole = (s: AppState) => ({
	shapes: s.shapes, images: s.images, total: s.totalLayers, positions: s.layerPositions, modes: s.layerRenderModes, gradients: s.layerGradParams, brushes: s.layerBrushSettings,
	hidden: s.hiddenLayers, pinned: s.locked3DLayers, focus: s.postProcessing.focusTargetLayer,
});

describe('a deleted layer', () => {
	for (const at of [0, 1, 2, 3]) it(`comes back whole with undo, the ${at + 1}th of four, and goes again with redo`, () => {
		const before = full(at), gone = run(before, DELETE);
		expect(before.hiddenLayers).toEqual([at]);
		expect(before.postProcessing.focusTargetLayer).toBe(at);
		expect([gone.totalLayers, gone.hiddenLayers, gone.locked3DLayers, gone.postProcessing.focusTargetLayer]).toEqual([3, [], [], -1]);
		const back = run(gone, UNDO);
		expect(whole(back)).toEqual(whole(before));
		expect(whole(run(back, REDO))).toEqual(whole(gone));
		expect(whole(run(back, REDO, UNDO))).toEqual(whole(before));
	});

	it('leaves what the others have on them, also on an empty one, whatever is deleted', () => {
		// An empty layer over the third one, hidden and pinned: it has nothing to be known by.
		const before = run(richState(1), go(2), { type: 'ADD_LAYER' }, hide(0), hide(3), pin(3), go(1));
		const gone = run(before, DELETE);
		expect([gone.hiddenLayers, gone.locked3DLayers]).toEqual([[0, 2], [2]]);
		const back = run(gone, UNDO);
		expect([back.hiddenLayers, back.locked3DLayers]).toEqual([[0, 3], [3]]);
		expect(back.shapes.map(layerOf)).toEqual(before.shapes.map(layerOf));
	});

	it('comes back as it was the last time it was seen, and what is changed in between on the others stays', () => {
		const back = run(full(1), DELETE, hide(2), UNDO);
		expect(back.hiddenLayers).toEqual([1, 3]);
		// Shown again before deleting it once more with redo: undo brings it shown.
		expect(run(back, hide(1), REDO, UNDO).hiddenLayers).toEqual([3]);
	});
});
