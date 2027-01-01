import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetLines, keptFor } from '../src/utils/keptLines';
import { brushOutline } from '../src/utils/smallStroke';
import { appReducer } from '../src/state/appReducer';
import { initialState } from '../src/constants/initialState';
import type { AppState, BrushMode, Shape } from '../src/types/strataTypes';

// What is kept of every stroke while the thickness is pulled: it may save work, never change a point.
const hand = (n: number, seed: number) => Array.from({ length: n }, (_, i) => ({ x: i * 5 + 7 * Math.sin(i * seed), y: 60 * Math.sin(i / 9) + 5 * Math.cos(i * seed * 1.7) }));
const MODES: BrushMode[] = ['ink', 'cleanInk', 'uniform', 'tapered'];
const THICK = [1, 3, 7, 7.5, 8, 12, 24, 12, 7, 3];

describe('strokes made again while the thickness is pulled', () => {
	afterEach(forgetLines);

	it('a pull gives the points of making each one from nothing, to the last bit, also turned over', () => {
		for (const mode of MODES) for (const inkMirrored of [undefined, true]) {
			const spine = hand(140, 1.3), was = { brushMode: mode, inkMirrored, points: [], brushThickness: 7 } as unknown as Shape;
			for (const t of THICK) expect(brushOutline(mode, spine, t, was, 77, true)).toEqual(brushOutline(mode, [...spine], t, was, 77));
		}
	});

	it('a pull through the reducer ends as one single step, and keeps nothing', () => {
		for (const mode of MODES) {
			const spines = [hand(90, 1.1), hand(60, 2.3)];
			const start: AppState = { ...initialState, brushMode: mode, currentBrushThickness: 7, layerBrushSettings: { 0: { mode, thickness: 7 } },
				shapes: spines.map((s, i) => ({ id: `s${i}`, type: 'stroke', color: '#112233', zIndex: 0, brushMode: mode, brushThickness: 7, originalPoints: s, points: brushOutline(mode, s, 7, undefined, 5), inkSeed: 5 }) as Shape) };
			let pulled = start;
			for (const payload of THICK) pulled = appReducer(pulled, { type: 'SET_BRUSH_THICKNESS_PREVIEW', payload });
			pulled = appReducer(pulled, { type: 'COMMIT_BRUSH_THICKNESS' });
			const once = appReducer(appReducer(start, { type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: 3 }), { type: 'COMMIT_BRUSH_THICKNESS' });
			expect(pulled.shapes).toEqual(once.shapes);
			expect(pulled.historyIndex).toBe(start.historyIndex + 1);
			const make = vi.fn(() => 1);
			keptFor(spines[0], 'ink 1.5', make);
			expect(make).toHaveBeenCalledOnce();
		}
	});

	it('is made again only for another key', () => {
		const points = {}, make = vi.fn(() => ({}));
		const first = keptFor(points, 'a', make);
		expect(keptFor(points, 'a', make)).toBe(first);
		expect(keptFor(points, 'b', make)).not.toBe(first);
		expect(make).toHaveBeenCalledTimes(2);
	});
});
