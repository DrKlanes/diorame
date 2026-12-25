// What a tap means (canvas/pickLayerAtPoint.ts, pickLayersAtPoint) and how long a layer stays lit (utils/layerFlash.ts). The
// gestures themselves: tests/helpers/layerTapScenarios.ts. The ink it reads: e2e/layerTap.spec.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickLayersAtPoint } from '../src/components/strata/canvas/pickLayerAtPoint';
import { endLayerFlash, flashLayer, getLayerFlash, subscribeLayerFlash } from '../src/utils/layerFlash';

const at = (distances: Record<number, number | null>) => (layer: number) => distances[layer] ?? null;

describe('pickLayersAtPoint', () => {
	it('gives the layers under the point front to back', () => {
		expect(pickLayersAtPoint([3, 2, 1, 0], at({ 3: 0, 2: null, 1: 0, 0: 0 }))).toEqual([3, 1, 0]);
	});
	it('puts what is under the point before what is near it, and the nearest of those first', () => {
		expect(pickLayersAtPoint([3, 2, 1, 0], at({ 3: 9, 2: 4, 1: 0, 0: 0 }))).toEqual([1, 0, 2, 3]);
	});
	it('gives none where there is nothing', () => {
		expect(pickLayersAtPoint([1, 0], at({}))).toEqual([]);
	});
});

describe('the layer that lights up', () => {
	beforeEach(() => { vi.useFakeTimers(); });
	afterEach(() => { endLayerFlash(); vi.useRealTimers(); });

	it('goes out by itself, and choosing it again lights it from the start', () => {
		flashLayer(2);
		const first = getLayerFlash()!;
		expect(first).toMatchObject({ layer: 2, onCanvas: true });
		vi.advanceTimersByTime(500);
		flashLayer(2, false);
		expect(getLayerFlash()).toMatchObject({ layer: 2, onCanvas: false });
		expect(getLayerFlash()!.id).not.toBe(first.id);
		vi.advanceTimersByTime(500);
		expect(getLayerFlash()).not.toBeNull();
		vi.advanceTimersByTime(200);
		expect(getLayerFlash()).toBeNull();
	});
	it('tells whoever listens, once when it lights and once when it goes', () => {
		const tell = vi.fn(), stop = subscribeLayerFlash(tell);
		flashLayer(0);
		endLayerFlash();
		endLayerFlash();
		stop();
		flashLayer(1);
		expect(tell).toHaveBeenCalledTimes(2);
	});
});
