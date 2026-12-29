// A colour dropped on the drawing (CHANGE_INK): what is of that colour in the active layer, and nothing else.
import { describe, expect, it } from 'vitest';
import { base, blob, diffKeys, diorOf, eraser, picture, PICTURE, run, straight, stroke, zOf } from './helpers/fixtures';
import type { AppState, Shape } from '../src/types/strataTypes';

const RED = '#e73d3d', BLUE = '#387fba', LIME = '#6FD452';
const text = (id: string, color: string): Shape => ({ ...blob(id, 0, 20), type: 'text', text: 'Hola', fontSize: 40, color } as unknown as Shape);

/** Layer 0, the active one, in two colours, with a text, an eraser pass and a picture that are of the first one too. Layer 1, in it. */
const drawing = (): AppState => run(base(),
	{ type: 'ADD_IMAGE', payload: { asset: PICTURE, shape: { ...picture('picture', 'img'), color: RED } } },
	{ type: 'ADD_SHAPES', payload: [
		stroke('red', 'ink', straight(0), 20, 0, { color: RED }), stroke('blue', 'ink', straight(40), 20, 0, { color: BLUE }),
		stroke('red-too', 'tapered', straight(80), 20, 0, { color: RED.toUpperCase() }), text('text', RED), { ...eraser('eraser'), color: RED },
		stroke('behind', 'ink', straight(0), 20, 1, { color: RED }),
	] },
	{ type: 'SET_CURRENT_LAYER', payload: 0 },
	{ type: 'SET_PALETTE_MODE', payload: 'grad' }, { type: 'SET_PALETTE_GRADIENT_TYPE', payload: 'fade' }, { type: 'SET_PALETTE_GRADIENT_ANGLE', payload: 45 },
	{ type: 'SET_PALETTE_GRADIENT_INTENSITY', payload: .6 }, { type: 'COMMIT_PALETTE_GRADIENT' }, { type: 'MARK_CLEAN' },
);
const change = (from: string, to: string) => ({ type: 'CHANGE_INK', payload: { from, to } }) as const;
const changed = (before: AppState, after: AppState) => after.shapes.filter((s, i) => s !== before.shapes[i]).map(s => s.id);

describe('changing the ink of a layer', () => {
	it('changes its strokes and its texts of that colour, and only their colour', () => {
		const before = drawing(), after = run(before, change(RED, LIME));
		expect(before.shapes.filter(s => s.zIndex === zOf(0) && s.color.toLowerCase() === RED).map(s => s.id)).toEqual(expect.arrayContaining(['picture', 'eraser']));
		expect(changed(before, after)).toEqual(['red', 'red-too', 'text']);
		after.shapes.forEach((s, i) => expect(s).toEqual({ ...before.shapes[i], color: changed(before, after).includes(s.id) ? LIME : before.shapes[i].color }));
		expect(after.isDirty).toBe(true);
	});

	it('keeps the fade of the layer: in the file, only the strokes are different', () => {
		const before = drawing(), after = run(before, change(RED, LIME));
		expect(before.layerGradParams[0]).toMatchObject({ angle: 45, intensity: .6, gradType: 'fade' });
		expect(diffKeys(diorOf(before), diorOf(after))).toEqual(['shapes']);
	});

	it('is one undo step, there and back, and is saved and opened as it is', () => {
		const before = drawing(), after = run(before, change(RED, LIME));
		expect(after.historyIndex).toBe(before.historyIndex + 1);
		const back = run(after, { type: 'UNDO' });
		expect(back.shapes).toEqual(before.shapes);
		expect(run(back, { type: 'REDO' }).shapes).toEqual(after.shapes);
		const opened = run(base(), { type: 'LOAD_PROJECT', payload: diorOf(after) as never });
		expect(opened.shapes.map(s => [s.id, s.color])).toEqual(after.shapes.map(s => [s.id, s.color]));
	});

	it('does nothing, not even an undo step, when there is nothing to change', () => {
		const before = drawing();
		for (const action of [change('#123456', LIME), change(RED, RED), change(RED, RED.toUpperCase())]) expect(run(before, action)).toBe(before);
	});
});

describe('and in every layer', () => {
	/** `drawing`, with a layer 2 in the same ink that is hidden, dropped on in layer 0. */
	const dropped = () => {
		const before = run(drawing(), { type: 'ADD_LAYER' }, { type: 'ADD_LAYER' }, { type: 'ADD_SHAPES', payload: [
			stroke('other', 'ink', straight(0), 20, 1, { color: RED }), stroke('hidden', 'ink', straight(0), 20, 2, { color: RED }),
		] },
			{ type: 'TOGGLE_LAYER_VISIBILITY', payload: 2 }, { type: 'SET_CURRENT_LAYER', payload: 0 });
		return { before, after: run(before, change(RED, LIME)) };
	};
	const everywhere = { type: 'CHANGE_INK', payload: { from: RED, to: LIME, everywhere: true } } as const;

	it('changes it in the other layers one sees: not in a hidden one, nor a picture, nor the eraser', () => {
		const { before, after } = dropped(), all = run(after, everywhere);
		expect(before.hiddenLayers).toEqual([2]);
		expect(changed(after, all)).toEqual(['other']);
		expect(changed(before, all)).toEqual(['red', 'red-too', 'text', 'other']);
		expect(all.layerGradParams).toEqual(before.layerGradParams);
		expect(all.layerRenderModes).toEqual(before.layerRenderModes);
	});

	it('is one undo step with the drop, there and back', () => {
		const { before, after } = dropped(), all = run(after, everywhere);
		expect(all.historyIndex).toBe(after.historyIndex);
		const back = run(all, { type: 'UNDO' });
		expect(back.shapes).toEqual(before.shapes);
		expect(run(back, { type: 'REDO' }).shapes).toEqual(all.shapes);
	});
});
