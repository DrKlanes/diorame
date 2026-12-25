// «The layer has visible ink» (v3.27.9): Draw Inside / Draw Behind are available only where there is ink to paint on or
// behind. The decision (layerHasInk), its cache and the reset action run for real here. The pixel scan itself needs a
// canvas, which Node does not have: a stand-in decides «visible» by bounding box (an eraser that contains a shape hides it,
// one that only overlaps it does not), and the real scan is measured in the browser (REFERENCE.md changelog 3.27.9).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLayerInkCache, hasInkToCopy, layerHasInk } from '../src/utils/layerInk';
import { base, blob, eraser, run, straight, stroke, zOf, type Action } from './helpers/fixtures';
import type { AppState, Shape } from '../src/types/strataTypes';

const box = (s: Shape) => {
	const xs = s.points.map(p => p.x), ys = s.points.map(p => p.y);
	return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
const covers = (e: Shape, s: Shape): boolean => {
	const a = box(e), b = box(s);
	return a.x0 <= b.x0 && a.x1 >= b.x1 && a.y0 <= b.y0 && a.y1 >= b.y1;
};
const scan = vi.fn((shapes: Shape[]): boolean =>
	shapes.some((s, i) => !s.isEraser && !shapes.slice(i + 1).some(e => e.isEraser && covers(e, s))));

/** A goma that swallows the blob(): bigger than its 80 x 60 box. */
const wideEraser = (id: string): Shape => ({ ...eraser(id), points: [{ x: -20, y: -20 }, { x: 120, y: -20 }, { x: 120, y: 100 }, { x: -20, y: 100 }] });
const add = (s: Shape): Action => ({ type: 'ADD_SHAPE', payload: s });
const hasInk = (s: AppState, layer = 0) => layerHasInk(s, layer, scan);

/** What useLayerInk does after each render: with a mode on and no ink, CLEAR_DRAW_MODES. */
const settle = (s: AppState): AppState =>
	(!hasInk(s, s.currentLayerIndex) && (s.isDrawInside || s.isDrawBehind)) ? run(s, { type: 'CLEAR_DRAW_MODES' }) : s;

beforeEach(() => { clearLayerInkCache(); scan.mockClear(); });

describe('layerHasInk', () => {
	it('a new layer has no ink', () => {
		expect(hasInk(base())).toBe(false);
		expect(hasInk(run(base(), { type: 'ADD_LAYER' }), 1)).toBe(false);
	});

	it('drawing gives it ink — and with no erasers the answer costs no scan', () => {
		const s = run(base(), add(blob('a')));
		expect(hasInk(s)).toBe(true);
		expect(scan).not.toHaveBeenCalled();
	});

	it('erasing everything leaves no ink: the modes go back to normal, and the shapes stay', () => {
		let s = run(base(), add(blob('a')), { type: 'TOGGLE_DRAW_INSIDE' });
		expect(s.isDrawInside).toBe(true);
		s = run(s, add(wideEraser('e')));
		expect(hasInk(s)).toBe(false);
		s = settle(s);
		expect(s.isDrawInside).toBe(false);
		expect(s.isDrawBehind).toBe(false);
		expect(s.shapes.map(x => x.id)).toEqual(['a', 'e']);
	});

	it('Draw Behind goes back to normal the same way', () => {
		const s = settle(run(base(), add(blob('a')), { type: 'TOGGLE_DRAW_BEHIND' }, add(wideEraser('e'))));
		expect(s.isDrawBehind).toBe(false);
	});

	it('undoing the erase brings the ink back, and redoing it takes it away', () => {
		let s = run(base(), add(blob('a')), add(wideEraser('e')));
		expect(hasInk(s)).toBe(false);
		s = run(s, { type: 'UNDO' });
		expect(hasInk(s)).toBe(true);
		s = run(s, { type: 'REDO' });
		expect(hasInk(s)).toBe(false);
	});

	it('a half erase is still ink', () => {
		expect(hasInk(run(base(), add(blob('a')), add(eraser('e'))))).toBe(true);
	});

	it('a thin stroke left after the erase still counts', () => {
		const thin = stroke('thin', 'uniform', straight(200), 1, 0);
		expect(hasInk(run(base(), add(blob('a')), add(wideEraser('e')), add(thin)))).toBe(true);
	});

	it('the layer is judged on its own shapes: another layer\'s ink does not count', () => {
		const s = run(base(), add(blob('a', 1)));
		expect(hasInk(s, 0)).toBe(false);
		expect(hasInk(s, 1)).toBe(true);
		expect(s.shapes[0].zIndex).toBe(zOf(1));
	});

	it('caches per layer: asked again with the same shapes it does not scan again; a new stroke does', () => {
		let s = run(base(), add(blob('a')), add(eraser('e')));
		hasInk(s); hasInk(s);
		expect(scan).toHaveBeenCalledTimes(1);
		s = run(s, add(blob('b', 0, 200)));
		hasInk(s);
		expect(scan).toHaveBeenCalledTimes(2);
	});
});

describe('hasInkToCopy', () => {
	it('the active layer; with «Todas las capas» on, any that is seen', () => {
		const empty = base(), two = run(empty, add(blob('a')), { type: 'ADD_LAYER' });
		const all = (s: AppState): AppState => ({ ...s, moveAllLayers: true });
		expect(hasInkToCopy(empty)).toBe(false);
		expect(hasInkToCopy(all(empty))).toBe(false);
		expect(two.currentLayerIndex).toBe(1);
		expect(hasInkToCopy(two)).toBe(false);
		expect(hasInkToCopy({ ...two, currentLayerIndex: 0 })).toBe(true);
		expect(hasInkToCopy(all(two))).toBe(true);
		expect(hasInkToCopy({ ...all(two), hiddenLayers: [0] })).toBe(false);
	});
});

describe('CLEAR_DRAW_MODES', () => {
	it('returns the SAME state when no mode is on: the effect that dispatches it cannot loop', () => {
		const s = base();
		expect(run(s, { type: 'CLEAR_DRAW_MODES' })).toBe(s);
	});

	it('does not dirty, does not touch history', () => {
		const on = run(base(), add(blob('a')), { type: 'MARK_CLEAN' }, { type: 'TOGGLE_DRAW_INSIDE' });
		const off = run(on, { type: 'CLEAR_DRAW_MODES' });
		expect(off.isDirty).toBe(false);
		expect(off.history).toBe(on.history);
		expect(off.shapes).toBe(on.shapes);
	});
});
