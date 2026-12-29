// Layers copied in Diorame and pasted (PASTE_LAYERS, state/pasteLayer.ts): nothing of their strokes is lost on the way.
import { describe, expect, it } from 'vitest';
import { appReducer } from '../src/components/strata/StrataContext';
import { GRADIENT_DEFAULTS } from '../src/constants/palette';
import { DRAW_FOCAL_LENGTH } from '../src/constants/renderConstants';
import { inOneLayer } from '../src/utils/pasteOwn';
import { resolveLayerBrush } from '../src/utils/layerBrush';
import { positionOf } from '../src/utils/layerDepth';
import type { CopiedLayer } from '../src/utils/layerClipboard';
import { base, blob, diorOf, eraser, layerOf, picture, PICTURE, richState, run, straight, stroke, zOf, type Action } from './helpers/fixtures';
import type { AppState, Point, Shape } from '../src/types/strataTypes';

/** What Ctrl+C remembers of a layer (canvas/copyLayer.ts). */
const copyOf = (s: AppState, layer: number): CopiedLayer => ({
	index: layer, position: positionOf(s.layerPositions, layer),
	shapes: s.shapes.filter(x => x.zIndex === zOf(layer)),
	brush: resolveLayerBrush(s.shapes, layer, s.layerBrushSettings[layer]),
	renderMode: s.layerRenderModes[layer] ?? 'flat', gradParams: s.layerGradParams[layer] ?? GRADIENT_DEFAULTS,
});
/** Those layers pasted 40 px to the right and 25 up. */
const pasteOf = (s: AppState, ...layers: number[]): Action =>
	({ type: 'PASTE_LAYERS', payload: { layers: layers.map(i => copyOf(s, i)), images: s.images, dx: 40, dy: -25 } });
const on = (s: AppState, layer: number) => s.shapes.filter(x => x.zIndex === zOf(layer));
const moved = (points?: Point[]) => points?.map(p => ({ ...p, x: p.x + 40, y: p.y - 25 }));
/** Everything a shape is, but its name, its layer and when it was made. */
const itself = ({ id: _id, zIndex: _z, t: _t, group: _g, ...rest }: Shape) => rest;

describe('PASTE_LAYERS', () => {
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

	it('its gradient comes whole: over the layer, from a point, and where the light is', () => {
		const light = { ...GRADIENT_DEFAULTS, whole: true, radial: true, lightX: -.3, lightY: .5 }, old = richState(1);
		const before: AppState = { ...old, layerRenderModes: { ...old.layerRenderModes, 1: 'grad' }, layerGradParams: { ...old.layerGradParams, 1: light } }, s = run(before, pasteOf(before, 1));
		expect([s.layerRenderModes[3], s.layerGradParams[3], diorOf(s).layerGradParams]).toEqual(['grad', light, { ...before.layerGradParams, 3: light }]);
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

/** Where DRAW shows the points of a layer, seen from the active one. */
const seen = (s: AppState, layer: number, active = s.currentLayerIndex) => {
	const r = DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + (active - layer) * 150);
	return on(s, layer).flatMap(x => x.points.map(p => ({ x: p.x * r, y: p.y * r })));
};
const expectShown = (a: { x: number; y: number }[], b: { x: number; y: number }[], dx: number, dy: number) => {
	expect(a).toHaveLength(b.length);
	a.forEach((p, i) => { expect(p.x).toBeCloseTo(b[i].x + dx, 6); expect(p.y).toBeCloseTo(b[i].y + dy, 6); });
};

describe('PASTE_LAYERS · several at once', () => {
	it('on top, in order, each with its strokes and its gradient; one undo step; the front one active', () => {
		const before = run(richState(1), { type: 'SET_PALETTE_MODE', payload: 'grad' }), s = run(before, pasteOf(before, 0, 1, 2));
		expect([s.totalLayers, s.currentLayerIndex, s.historyIndex]).toEqual([6, 5, before.historyIndex + 1]);
		expect(s.shapes.filter(x => layerOf(x) < 3)).toEqual(before.shapes);
		for (const i of [0, 1, 2]) {
			const strokes = (x: Shape) => ({ thickness: x.brushThickness, mode: x.brushMode, color: x.color, text: x.text, fontSize: x.fontSize, eraser: x.isEraser });
			expect(on(s, 3 + i).map(strokes)).toEqual(on(before, i).map(strokes));
			expect(s.layerBrushSettings[3 + i]).toEqual(before.layerBrushSettings[i]);
			expect(s.layerRenderModes[3 + i]).toBe(before.layerRenderModes[i] ?? 'flat');
		}
		const undone = appReducer(s, { type: 'UNDO' });
		expect([undone.shapes, undone.totalLayers]).toEqual([before.shapes, before.totalLayers]);
		expect(diorOf(appReducer(undone, { type: 'REDO' })).shapes).toEqual(diorOf(s).shapes);
	});

	it('DRAW shows them with each other as it showed the ones copied, moved all alike', () => {
		const before = richState(2), s = run(before, pasteOf(before, 0, 1, 2));
		for (const i of [0, 1, 2]) expectShown(seen(s, 3 + i), seen(before, i), 40, -25);
	});

	it('also with a layer left out between two of them, which on the new drawing are neighbours', () => {
		const before = richState(2), s = run(base(), pasteOf(before, 0, 2));
		expect([s.totalLayers, s.currentLayerIndex]).toEqual([2, 1]);
		for (const [to, from] of [[0, 0], [1, 2]]) expectShown(seen(s, to), seen(before, from), 40, -25);
		// The thickness goes with the size, in the strokes and in the layer's pair.
		const k = (DRAW_FOCAL_LENGTH + 150) / (DRAW_FOCAL_LENGTH + 300);
		expect(on(s, 0)[0].brushThickness).toBeCloseTo(10 * k, 9);
		expect(s.layerBrushSettings[0].thickness).toBeCloseTo(10 * k, 9);
	});

	it('in animation, where each frame is seen from itself, none drifts from the others nor changes size', () => {
		const before = richState(2), s = run({ ...base(), isAnimationMode: true }, pasteOf(before, 0, 2));
		for (const [to, from] of [[0, 0], [1, 2]]) expect(on(s, to).map(x => x.points)).toEqual(on(before, from).map(x => moved(x.points)));
		expect(on(s, 0)[0].brushThickness).toBe(on(before, 0)[0].brushThickness);
	});

	it('they keep their distances in «Espacio», without moving what was there', () => {
		const spread = { ...richState(1), layerPositions: [0, 2.5, 3] };
		const blank = run(base(), pasteOf(spread, 0, 1, 2));
		expect(blank.layerPositions).toEqual([0, 2.5, 3]);
		expect(run(spread, pasteOf(spread, 0, 1, 2)).layerPositions).toEqual([0, 2.5, 3, 4, 6.5, 7]);
		// Nobody has been moved: nothing is said.
		expect(run(richState(1), pasteOf(richState(1), 0, 1, 2)).layerPositions).toBeNull();
	});

	it('all or none: one more than there is room for changes nothing', () => {
		const copied = richState(1), six = run(copied, pasteOf(copied, 0, 1, 2)), nine = run(six, pasteOf(copied, 0, 1, 2));
		expect(nine.totalLayers).toBe(9);
		expect(run(nine, pasteOf(copied, 0, 1))).toBe(nine);
		const ten = run(nine, pasteOf(copied, 0));
		expect([ten.totalLayers, run(ten, pasteOf(copied, 0))]).toEqual([10, ten]);
	});

	it('«En una capa»: as merged down, seen the same, and what erases or is drawn inside only reaches its own layer', () => {
		const before = run(richState(2), { type: 'ADD_SHAPE', payload: { ...eraser('l2-eraser', 2), t: 1 } });
		const one = inOneLayer([0, 1, 2].map(i => copyOf(before, i)));
		const s = run(base(), { type: 'PASTE_LAYERS', payload: { layers: [one], images: {}, dx: 0, dy: 0 } });
		expect([s.totalLayers, s.shapes.length]).toEqual([1, before.shapes.length]);
		expectShown(seen(s, 0), [0, 1, 2].flatMap(i => seen(before, i)), 0, 0);
		const groups = s.shapes.map(x => x.group?.[0]), bottom = on(before, 0).length, middle = on(before, 1).length;
		expect(groups.slice(0, bottom + middle).every(g => g === undefined)).toBe(true); // nothing under the first; no eraser on the second
		expect(new Set(groups.slice(bottom + middle)).size).toBe(1);
		expect(groups.at(-1)).toBeTruthy();
	});
});
