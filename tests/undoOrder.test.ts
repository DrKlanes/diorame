// Undoing and redoing a change of order goes on with the same layer chosen (state/history.ts, `order`): with one moved, with several, with two swapped,
// also if that layer is empty or is not the one that was moved. Any other step leaves the chosen place as it always has.
import { describe, it, expect } from 'vitest';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import type { AppState, Shape } from '../src/types/strataTypes';
import type { Action } from '../src/types/strataActions';

const UNDO: Action = { type: 'UNDO' }, REDO: Action = { type: 'REDO' };
const run = (s: AppState, ...actions: Action[]) => actions.reduce(appReducer, s);
const stroke = (i: number): Shape => ({ id: `s${i}`, type: 'stroke', points: [{ x: i, y: 0 }, { x: i + 1, y: 1 }], originalPoints: [{ x: i, y: 0 }, { x: i + 1, y: 1 }], brushThickness: 10 + i, brushMode: 'uniform', color: '#000000', zIndex: i * -BASE_DEPTH_STEP, isDrawInside: false, isDrawBehind: false }) as unknown as Shape;
/** Five layers; the third one, empty. */
const five = (current: number, mode: AppState['mode'] = 'drawing'): AppState => {
	const shapes = [0, 1, 3, 4].map(stroke), pairs = Object.fromEntries([0, 1, 2, 3, 4].map(i => [i, { thickness: 10 + i, mode: 'uniform' as const }]));
	const s = { ...initialState, mode, totalLayers: 5, currentLayerIndex: current, currentBrushThickness: 10 + current, brushMode: 'uniform', shapes, layerBrushSettings: pairs, layerRenderModes: { 1: 'grad' } } as AppState;
	return { ...s, history: [{ ...s.history[0], shapes, totalLayers: 5, layerBrushSettings: pairs, layerRenderModes: s.layerRenderModes }], historyIndex: 0 };
};
const ORDERS: [string, Action, number[]][] = [
	['one goes up three', { type: 'MOVE_LAYER_TO', payload: { fromIndex: 1, toIndex: 4 } }, [0, 2, 3, 4, 1]],
	['one goes down two', { type: 'MOVE_LAYER_TO', payload: { fromIndex: 3, toIndex: 1 } }, [0, 3, 1, 2, 4]],
	['two change places', { type: 'REORDER_LAYERS', payload: { fromIndex: 1, toIndex: 2 } }, [0, 2, 1, 3, 4]],
	['two that are apart change places', { type: 'REORDER_LAYERS', payload: { fromIndex: 4, toIndex: 1 } }, [0, 4, 2, 3, 1]],
	['several at once', { type: 'ARRANGE_LAYERS', payload: [1, 3, 0, 4, 2] }, [1, 3, 0, 4, 2]],
];

describe('undoing a change of order', () => {
	for (const mode of ['drawing', 'cinematic'] as const) it.each(ORDERS)(`${mode}: %s, and whichever is chosen is still the one`, (_, action, order) => {
		for (let current = 0; current < 5; current++) {
			const before = five(current, mode), after = run(before, action), there = order.indexOf(current);
			expect(after.currentLayerIndex).toBe(there);
			const undone = run(after, UNDO), again = run(undone, REDO);
			expect(undone.currentLayerIndex).toBe(current);
			expect(again.currentLayerIndex).toBe(there);
			expect(run(again, UNDO).currentLayerIndex).toBe(current);
			// With its own line and its own gradient, and the view over it.
			for (const s of [undone, again]) expect(s).toMatchObject({ currentBrushThickness: 10 + current, paletteMode: current === 1 ? 'grad' : 'flat' });
			expect(undone.camera.z).toBeCloseTo(mode === 'drawing' ? current * -BASE_DEPTH_STEP : after.camera.z, 6);
			expect(undone.shapes).toBe(before.shapes);
		}
	});
	it('another one chosen since is the one that stays, in its place on the other side', () => {
		const moved = run(five(0), ORDERS[0][1], { type: 'SET_CURRENT_LAYER', payload: 1 });
		expect(run(moved, UNDO).currentLayerIndex).toBe(2);
		expect(run(moved, UNDO, { type: 'SET_CURRENT_LAYER', payload: 1 }, REDO).currentLayerIndex).toBe(4);
	});
	it('several in a row, all the way back and forth', () => {
		const places = [3];
		let s = five(3);
		for (const [, action] of ORDERS) { s = run(s, action); places.push(s.currentLayerIndex); }
		for (const at of places.slice(0, -1).reverse()) { s = run(s, UNDO); expect(s.currentLayerIndex).toBe(at); }
		for (const at of places.slice(1)) { s = run(s, REDO); expect(s.currentLayerIndex).toBe(at); }
	});
	it('the rest of the steps leave the place where it was', () => {
		const drawn = run(five(1), { type: 'ADD_SHAPE', payload: { ...stroke(1), id: 'new' } }, { type: 'SET_LAYER_POSITION', payload: { layerIndex: 4, position: 6 } }, { type: 'COMMIT_LAYER_POSITIONS' }, { type: 'SET_CURRENT_LAYER', payload: 3 });
		expect(drawn.history.some(step => step.order)).toBe(false);
		for (const back of [[UNDO], [UNDO, UNDO], [UNDO, UNDO, REDO]]) expect(run(drawn, ...back).currentLayerIndex).toBe(3);
		const added = run(five(1), { type: 'ADD_LAYER' });
		expect(run(added, UNDO).currentLayerIndex).toBe(2);
		expect(run(five(4), { type: 'DELETE_CURRENT_LAYER' }, UNDO).currentLayerIndex).toBe(3);
	});
});
