// A layer copied in Diorame and pasted (PASTE_LAYER, state/pasteLayer.ts): nothing of its strokes is lost on the way.
import { describe, expect, it } from 'vitest';
import { appReducer } from '../src/components/strata/StrataContext';
import { GRADIENT_DEFAULTS } from '../src/constants/palette';
import { resolveLayerBrush } from '../src/utils/layerBrush';
import { base, blob, diorOf, layerOf, picture, PICTURE, richState, run, straight, stroke, zOf, type Action } from './helpers/fixtures';
import type { AppState, Point, Shape } from '../src/types/strataTypes';

/** What Ctrl+C remembers of a layer (hooks/useCopyLayer.ts), pasted 40 px to the right and 25 up. */
const pasteOf = (s: AppState, layer: number): Action => ({ type: 'PASTE_LAYER', payload: {
	shapes: s.shapes.filter(x => x.zIndex === zOf(layer)), images: s.images,
	brush: resolveLayerBrush(s.shapes, layer, s.layerBrushSettings[layer]),
	renderMode: s.layerRenderModes[layer] ?? 'flat', gradParams: s.layerGradParams[layer] ?? GRADIENT_DEFAULTS, dx: 40, dy: -25,
} });
const on = (s: AppState, layer: number) => s.shapes.filter(x => x.zIndex === zOf(layer));
const moved = (points?: Point[]) => points?.map(p => ({ ...p, x: p.x + 40, y: p.y - 25 }));
/** Everything a shape is, but its name, its layer and when it was made. */
const itself = ({ id: _id, zIndex: _z, t: _t, group: _g, ...rest }: Shape) => rest;

describe('PASTE_LAYER', () => {
	it.each([0, 1, 2])('layer %i comes back as it was, on a new layer on top: strokes, line mode, thickness, ink, eraser and text', layer => {
		const before = richState(1), s = run(before, pasteOf(before, layer));
		expect([s.totalLayers, s.currentLayerIndex, s.isLayerSelected, s.moveAllLayers, s.isDirty]).toEqual([4, 3, true, false, true]);
		const original = on(before, layer), copy = on(s, 3);
		expect(copy.map(itself)).toEqual(original.map(x => ({
			...itself(x), points: moved(x.points),
			...(x.originalPoints ? { originalPoints: moved(x.originalPoints) } : {}), ...(x.eraserPolygon ? { eraserPolygon: moved(x.eraserPolygon) } : {}),
		})));
		expect(s.layerBrushSettings[3]).toEqual(before.layerBrushSettings[layer]);
		expect([s.currentBrushThickness, s.brushMode]).toEqual([before.layerBrushSettings[layer].thickness, before.layerBrushSettings[layer].mode]);
		// The rest of the drawing, untouched, and no name twice.
		expect(s.shapes.filter(x => layerOf(x) < 3)).toEqual(before.shapes);
		expect(new Set(s.shapes.map(x => x.id)).size).toBe(s.shapes.length);
		// CINEMA's wiggle comes from the first two characters.
		expect(copy.map(x => x.id.slice(0, 2))).toEqual(original.map(x => x.id.slice(0, 2)));
	});

	it('an Ink stroke styled again after being pasted draws the same grain as the one it was copied from', () => {
		const old = run(base('ink', 30), { type: 'ADD_SHAPE', payload: stroke('a', 'ink', straight(100), 30) });
		const unseeded = { ...old, shapes: old.shapes.map(({ inkSeed: _s, ...x }) => x) };
		const thick: Action[] = [{ type: 'SET_BRUSH_THICKNESS_PREVIEW', payload: 44 }, { type: 'COMMIT_BRUSH_THICKNESS' }];
		const copy = on(run(unseeded, pasteOf(unseeded, 0), ...thick), 1)[0], original = on(run(unseeded, ...thick), 0)[0];
		copy.points.forEach((p, i) => {
			expect(p.x).toBeCloseTo(original.points[i].x + 40, 6);
			expect(p.y).toBeCloseTo(original.points[i].y - 25, 6);
		});
	});

	it('its gradient comes with it; with «Aplicar a todas» on it is painted like the rest, and gets its own back when that goes off', () => {
		const grad: Action[] = [{ type: 'SET_PALETTE_MODE', payload: 'grad' }, { type: 'SET_PALETTE_GRADIENT_ANGLE', payload: 45 }, { type: 'COMMIT_PALETTE_GRADIENT' }];
		const before = run(richState(1), ...grad), s = run(before, pasteOf(before, 1));
		expect([s.layerRenderModes[3], s.layerGradParams[3], s.paletteMode]).toEqual(['grad', before.layerGradParams[1], 'grad']);
		const flat = run(before, { type: 'SET_CURRENT_LAYER', payload: 0 }, { type: 'TOGGLE_PALETTE_APPLY_TO_ALL' });
		expect(flat.paletteApplyToAllActive).toBe(true);
		const all = run(flat, pasteOf(before, 1));
		expect(all.layerRenderModes[3]).toBe(all.layerRenderModes[0]);
		// Going off, the active layer keeps what it shows: seen from another one.
		const back = run(all, { type: 'SET_CURRENT_LAYER', payload: 0 }, { type: 'TOGGLE_PALETTE_APPLY_TO_ALL' });
		expect([back.layerRenderModes[3], back.layerGradParams[3]]).toEqual(['grad', before.layerGradParams[1]]);
	});

	it('one undo step, and redo brings it back; the pictures stay out of the history', () => {
		const before = run(richState(1), { type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: picture('pic', 'img-1') } });
		const s = run(before, pasteOf(before, 3));
		expect(s.historyIndex).toBe(before.historyIndex + 1);
		expect(JSON.stringify(s.history)).not.toContain('base64');
		const undone = appReducer(s, { type: 'UNDO' });
		expect([undone.shapes, undone.totalLayers]).toEqual([before.shapes, before.totalLayers]);
		expect(diorOf(appReducer(undone, { type: 'REDO' })).shapes).toEqual(diorOf(s).shapes);
		// In another drawing, the picture comes too.
		const other = run(base(), pasteOf(before, 3));
		expect([other.totalLayers, Object.keys(other.images), on(other, 0)[0].image]).toEqual([1, ['img-1'], picture('pic', 'img-1').image]);
	});

	it('an empty active layer takes it, shown if it was hidden; with ink on it, a new one on top; with ten in use, nothing', () => {
		const copied = richState(1), empty = run(richState(0), { type: 'ADD_LAYER' }), i = empty.currentLayerIndex;
		const s = run(empty, { type: 'TOGGLE_LAYER_VISIBILITY', payload: i }, pasteOf(copied, 2));
		expect([s.totalLayers, s.currentLayerIndex, on(s, i).length, s.hiddenLayers]).toEqual([empty.totalLayers, i, 2, []]);
		let full = copied;
		while (full.totalLayers < 10) full = run(full, pasteOf(copied, 1));
		expect(run(full, pasteOf(copied, 1))).toBe(full);
	});

	it('merged onto the layer it was copied from, each keeps its own isolated groups', () => {
		const one = run(base(), { type: 'ADD_SHAPES', payload: [{ ...blob('a'), group: ['g1'] }, { ...blob('b'), group: ['g1', 'g2'] }] });
		const groups = on(run(one, pasteOf(one, 0)), 1).map(x => x.group!);
		expect(groups[0][0]).toBe(groups[1][0]);
		expect(groups.flat().some(g => g === 'g1' || g === 'g2')).toBe(false);
	});
});
