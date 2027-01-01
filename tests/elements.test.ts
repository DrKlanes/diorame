// The Eraser that takes elements whole (v3.88.0), without a canvas: what it changes in the drawing (state/elements.ts) and which shape is the
// other half of one drawn with the symmetry. What is under the hand is read from pixels: e2e/eraserElement.spec.ts.
import { describe, expect, it } from 'vitest';
import { twinOf } from '../src/components/strata/canvas/elementsUnder';
import { eraserFrom, ERASER_DEFAULTS } from '../src/constants/eraser';
import { blob, diffKeys, diorOf, richState, run, setThickness, straight, stroke, wavy, base, type P } from './helpers/fixtures';
import type { AppState, Shape } from '../src/types/strataTypes';

const take = (state: AppState, ...ids: string[]) => run(state, { type: 'TAKE_ELEMENTS', payload: state.shapes.filter(s => ids.includes(s.id)) });
const ids = (state: AppState) => state.shapes.map(s => s.id);

describe('the elements taken in one gesture', () => {
	it('are one step, whatever they are and however many: undo brings them back where they were', () => {
		const before = run(richState(0), { type: 'MARK_CLEAN' }), text = before.shapes.find(s => s.type === 'text')!.id;
		const mid = take(take(before, 'l0-a'), 'l0-blob', text);
		expect([mid.historyIndex, mid.isDirty]).toEqual([before.historyIndex, false]);
		const after = run(mid, { type: 'COMMIT_TAKEN_ELEMENTS' });
		expect([after.historyIndex, after.isDirty]).toEqual([before.historyIndex + 1, true]);
		expect(ids(after)).toEqual(ids(before).filter(id => !['l0-a', 'l0-blob', text].includes(id)));
		expect(after.shapes.filter(s => s.isEraser)).toHaveLength(1);
		const back = run(after, { type: 'UNDO' });
		expect(back.shapes).toEqual(before.shapes);
		expect(ids(run(back, { type: 'REDO' }))).toEqual(ids(after));
	});

	it('come back as if nothing had happened when the gesture was another', () => {
		const before = run(richState(1), { type: 'MARK_CLEAN' });
		const back = run(take(before, 'l1-a', 'l1-b'), { type: 'GIVE_BACK_ELEMENTS', payload: before.shapes });
		expect(back.shapes).toBe(before.shapes);
		expect([back.history, back.historyIndex, back.isDirty]).toEqual([before.history, before.historyIndex, false]);
		expect(diffKeys(diorOf(before), diorOf(back))).toEqual([]);
	});

	it('the layer takes the line and the thickness of a stroke that is left, and keeps its own with none', () => {
		const two = run(base('tapered', 10), { type: 'ADD_SHAPE', payload: stroke('thin', 'tapered', straight(), 10) },
			{ type: 'ADD_SHAPE', payload: stroke('wide', 'uniform', straight(80), 40) });
		const one = run(take(two, 'wide'), { type: 'COMMIT_TAKEN_ELEMENTS' });
		expect([one.currentBrushThickness, one.brushMode, one.layerBrushSettings[0]]).toEqual([10, 'tapered', { thickness: 10, mode: 'tapered' }]);
		const none = run(take(one, 'thin'), { type: 'COMMIT_TAKEN_ELEMENTS' });
		expect([none.shapes, none.currentBrushThickness, none.brushMode]).toEqual([[], 10, 'tapered']);
		expect(run(none, ...setThickness(25), { type: 'UNDO' }).shapes.map(s => s.id)).toEqual(['thin']);
	});
});

describe('the other half of one drawn with the symmetry', () => {
	const mirror = { point: (p: P) => ({ x: 400 - p.x, y: p.y }) } as Parameters<typeof twinOf>[2];
	const other = (s: Shape, id: string): Shape => ({ ...s, id, points: s.points.map(mirror.point), originalPoints: s.originalPoints?.map(mirror.point) });

	it('is the one where the mirror says, of the same kind', () => {
		const line = stroke('line', 'ink', wavy(), 12), spot = blob('spot'), lineTwin = other(line, 'line-2'), spotTwin = other(spot, 'spot-2');
		const all = [line, spot, stroke('near', 'ink', wavy(4), 12), lineTwin, spotTwin];
		expect(twinOf(line, all, mirror)).toBe(lineTwin);
		expect(twinOf(lineTwin, all, mirror)).toBe(line);
		expect(twinOf(spot, all, mirror)).toBe(spotTwin);
	});

	it('is none when it was moved, when it is an eraser, or when there is nothing there', () => {
		const line = stroke('line', 'ink', wavy(), 12), twin = other(line, 'twin'), moved = { ...twin, originalPoints: twin.originalPoints!.map(p => ({ x: p.x + 2, y: p.y })) };
		for (const all of [[line], [line, moved], [line, { ...twin, isEraser: true }]]) expect(twinOf(line, all, mirror)).toBeUndefined();
	});
});

describe('how it erases, as this browser keeps it', () => {
	it('knows the three ways, and anything else is the patch', () => {
		for (const as of ['patch', 'stroke', 'element'] as const) expect(eraserFrom({ ...ERASER_DEFAULTS, as }).as).toBe(as);
		expect(eraserFrom({ ...ERASER_DEFAULTS, as: 'whole' }).as).toBe('patch');
	});
});
