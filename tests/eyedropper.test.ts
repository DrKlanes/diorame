// What the eyedropper does with the ink it finds (newui/eyedropper/): which swatch it is, what is loaded, and where its ring goes.
import { describe, expect, it } from 'vitest';
import { ALTERNATIVE_PALETTE, FIXED_PALETTE } from '../src/constants/palette';
import { ringAt } from '../src/components/strata/newui/eyedropper/Eyedropper';
import { seenLayers, swatchOf } from '../src/components/strata/newui/eyedropper/inkUnder';
import { appReducer } from '../src/state/appReducer';
import { base, blob } from './helpers/fixtures';

describe('the swatch of an ink', () => {
	it('is found whatever its case, in the palette in hand before the other', () => {
		expect(swatchOf('#6fd452', 'primary')).toEqual({ paletteId: 'primary', index: FIXED_PALETTE.indexOf('#6FD452') });
		const only = ALTERNATIVE_PALETTE.findIndex(c => !FIXED_PALETTE.some(f => f.toLowerCase() === c.toLowerCase()));
		expect(swatchOf(ALTERNATIVE_PALETTE[only], 'primary')).toEqual({ paletteId: 'alternative', index: only });
		const both = FIXED_PALETTE.find(c => ALTERNATIVE_PALETTE.some(a => a.toLowerCase() === c.toLowerCase()));
		if (both) for (const id of ['primary', 'alternative'] as const) expect(swatchOf(both, id)?.paletteId).toBe(id);
	});
	it('is none for an ink that is in neither', () => expect(swatchOf('#123456', 'primary')).toBeNull());
});

describe('loading it', () => {
	const drawn = appReducer(base('uniform', 3), { type: 'ADD_SHAPE', payload: blob('a', 0, 40) });
	it('only chooses, in the same palette', () => {
		const after = appReducer(drawn, { type: 'LOAD_COLOR', payload: { paletteId: 'primary', index: 7 } });
		expect(after).toEqual({ ...drawn, currentColorIndex: 7 });
	});
	it('goes to the other palette without touching the drawing, and an undo does not bring the last one back', () => {
		const after = appReducer(drawn, { type: 'LOAD_COLOR', payload: { paletteId: 'alternative', index: 7 } });
		expect(after.shapes).toBe(drawn.shapes);
		expect([after.activePaletteId, after.palette[after.currentColorIndex], after.historyIndex]).toEqual(['alternative', ALTERNATIVE_PALETTE[7], drawn.historyIndex]);
		expect([after.tool, after.currentLayerIndex, after.layerRenderModes]).toEqual([drawn.tool, drawn.currentLayerIndex, drawn.layerRenderModes]);
		const more = appReducer(appReducer(after, { type: 'ADD_SHAPE', payload: blob('b', 0, 60) }), { type: 'UNDO' });
		expect(more.activePaletteId).toBe('alternative');
		expect(more.shapes).toHaveLength(drawn.shapes.length);
	});
});

describe('the layers one sees', () => {
	const at = { totalLayers: 5, hiddenLayers: [3], isAnimationMode: false, currentLayerIndex: 2, locked3DLayers: [0] };
	it('front to back, without the hidden ones', () => expect(seenLayers(at)).toEqual([4, 2, 1, 0]));
	it('in animation, the frame on screen and what is pinned behind it', () => {
		expect(seenLayers({ ...at, isAnimationMode: true })).toEqual([2, 0]);
		expect(seenLayers({ ...at, isAnimationMode: true, currentLayerIndex: 3 })).toEqual([0]);
		expect(seenLayers({ ...at, isAnimationMode: true, currentLayerIndex: 0 })).toEqual([0]);
	});
});

describe('the ring', () => {
	it('goes over the tip, away from it, and never out of the window', () => {
		expect(ringAt(600, 400, 'pen', 1180)).toEqual({ x: 600, y: 318 });
		expect(ringAt(4, 400, 'pen', 1180).x).toBe(48);
		expect(ringAt(1178, 400, 'touch', 1180)).toEqual({ x: 1132, y: 292 });
	});
	it('goes beside it where there is no room above', () => {
		expect(ringAt(600, 60, 'pen', 1180)).toEqual({ x: 518, y: 60 });
		expect(ringAt(60, 10, 'pen', 1180)).toEqual({ x: 142, y: 48 });
	});
});
