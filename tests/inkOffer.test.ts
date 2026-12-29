// The button beside a colour just dropped (newui/recolor/offer.ts): when there is one, and where.
import { describe, expect, it } from 'vitest';
import { besidePoint, layersWith } from '../src/components/strata/newui/recolor/offer';
import { base, eraser, picture, PICTURE, run, straight, stroke } from './helpers/fixtures';

const RED = '#e73d3d';

describe('the button of an ink that is in other layers', () => {
	it('is for the ones one sees, with a stroke of it', () => {
		const state = run(base(), { type: 'ADD_LAYER' }, { type: 'ADD_SHAPES', payload: [
			stroke('here', 'ink', straight(0), 20, 0, { color: RED }), stroke('there', 'ink', straight(0), 20, 1, { color: RED.toUpperCase() }),
		] }, { type: 'SET_CURRENT_LAYER', payload: 0 });
		expect(layersWith(state, RED)).toEqual([1]);
		expect(layersWith({ ...state, currentLayerIndex: 1 }, RED)).toEqual([0]);
		expect(layersWith({ ...state, hiddenLayers: [1] }, RED)).toEqual([]);
		expect(layersWith({ ...state, isAnimationMode: true }, RED)).toEqual([]);
		expect(layersWith(state, '#387fba')).toEqual([]);
	});

	it('is not for the eraser nor for a picture', () => {
		const state = run(base(), { type: 'ADD_LAYER' }, { type: 'SET_CURRENT_LAYER', payload: 0 }, { type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: { ...picture('picture', 'img'), color: RED } } },
			{ type: 'ADD_SHAPES', payload: [{ ...eraser('eraser'), color: RED }] });
		expect(layersWith({ ...state, currentLayerIndex: 1 }, RED)).toEqual([]);
	});

	it('never covers the point, and is never under the hand nor off the screen', () => {
		for (const w of [768, 1180]) for (let x = 0; x <= w; x += 20) for (let y = 0; y <= 820; y += 20) {
			const at = besidePoint(x, y, w);
			expect(Math.hypot(at.x - x, at.y - y)).toBeGreaterThan(22 + 16);
			expect(at.y).toBeLessThanOrEqual(Math.max(y, 82));
			expect(at.x).toBeGreaterThanOrEqual(84);
			expect(at.x).toBeLessThanOrEqual(w - 84);
			expect(at.y).toBeGreaterThanOrEqual(82);
		}
	});
});
