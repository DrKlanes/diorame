import { describe, expect, it } from 'vitest';
import { sameSceneButStrokes, sameShapes } from '../src/components/strata/canvas/drawLayerCache';
import { appReducer } from '../src/state/appReducer';
import { initialState } from '../src/constants/initialState';
import type { AppState, Shape } from '../src/types/strataTypes';

// The layer cache of the live DRAW canvas: what may change under it without dropping the kept layers.
const shape = (id: string): Shape => ({ id, type: 'stroke', color: '#112233', zIndex: 0, points: [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 9, y: 9 }] });

describe('draw layer cache', () => {
	it('starting, adding and ending a stroke keep the scene', () => {
		let s: AppState = initialState;
		for (const action of [{ type: 'SET_DRAWING_ACTIVE', payload: true }, { type: 'ADD_SHAPE', payload: shape('a') }, { type: 'SET_DRAWING_ACTIVE', payload: false }, { type: 'ADD_SHAPE', payload: shape('b') }] as const) {
			const next = appReducer(s, action);
			expect(next).not.toBe(s);
			expect(sameSceneButStrokes(s, next)).toBe(true);
			s = next;
		}
	});

	it('any other field drops it, and so does a field nobody knows yet', () => {
		const strokeFields = ['shapes', 'history', 'historyIndex', 'layerBrushSettings', 'isDirty', 'isDrawing'];
		const keeping = Object.keys(initialState).filter(k => sameSceneButStrokes(initialState, { ...initialState, [k]: Symbol() } as unknown as AppState));
		expect(keeping.sort()).toEqual([...strokeFields].sort());
		expect(sameSceneButStrokes(initialState, { ...initialState, brandNew: 1 } as AppState)).toBe(false);
	});

	it('shapes are compared by reference and order, not by list', () => {
		const a = shape('a'), b = shape('b');
		expect(sameShapes([[a, b]], [[a, b]])).toBe(true);
		expect(sameShapes([[a, b]], [[b, a]])).toBe(false);
		expect(sameShapes([[a, b]], [[a]])).toBe(false);
		expect(sameShapes([[a]], [[{ ...a }]])).toBe(false);
		expect(sameShapes([[a]], [[a], []])).toBe(false);
	});
});
