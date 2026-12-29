// The pictures of the layers when the layers change (newui/layers/carry.ts): in both the strip and the larger view, which share it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Box, Kept } from '../src/hooks/useLayerThumbs';
import { carryPictures } from '../src/components/strata/newui/layers/carry';
import { initialState } from '../src/constants/initialState';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { appReducer } from '../src/state/appReducer';
import type { Action } from '../src/types/strataActions';
import type { AppState, Shape } from '../src/types/strataTypes';

type Paper = { width: number; height: number; drawn: Paper[]; name?: string };
const paper = (name?: string): Paper => ({ width: 360, height: 240, drawn: [], name });
/** What is seen in it, in the end. */
const seen = (c: unknown): string => { const p = c as Paper | null; return !p || !p.width ? 'nothing' : p.name ?? p.drawn.map(seen).join('+'); };

beforeEach(() => {
	vi.stubGlobal('document', { createElement: () => { const p = paper(); return Object.assign(p, { getContext: () => ({ drawImage: (from: Paper) => { p.drawn.push(from); } }) }); } });
});
afterEach(() => { vi.unstubAllGlobals(); });

const FRAME: Box = { x: 0, y: 0, w: 90, h: 60 };
const layersOf = (s: AppState): Shape[][] => Array.from({ length: s.totalLayers }, (_, i) => s.shapes.filter(q => q.zIndex === i * -BASE_DEPTH_STEP));

function open(names: string[]) {
	const shapes = names.flatMap((n, i) => (n ? [{ id: n, type: 'stroke', points: [{ x: i, y: 0 }, { x: i + 9, y: 9 }], color: n, zIndex: i * -BASE_DEPTH_STEP, isDrawInside: false, isDrawBehind: false }] : [])) as unknown as Shape[];
	const swap: Action = { type: 'REORDER_LAYERS', payload: { fromIndex: 0, toIndex: 1 } };
	// There and back: a step for undo to come back to.
	let state = appReducer(appReducer({ ...initialState, totalLayers: names.length, shapes, currentLayerIndex: 1 } as AppState, swap), swap);
	let layers = layersOf(state), kept: Kept[] = layers.map((l, i) => ({ key: 'k', shapes: l, canvas: l.length ? paper(names[i]) as unknown as HTMLCanvasElement : null, box: FRAME }));
	const past: Kept[] = [];
	return {
		see: (action: Action) => {
			state = appReducer(state, action);
			const next = layersOf(state);
			kept = carryPictures(kept, layers, next, next.map(() => FRAME), past);
			layers = next;
			return kept.map(k => (k.bare ? 'bare' : seen(k.canvas)));
		},
	};
}

describe('the picture of a layer', () => {
	it('is there at once for a copy, a merge, and whatever undo and redo bring back', () => {
		const { see } = open(['red', 'blue', 'black']);
		expect(see({ type: 'DUPLICATE_LAYER', payload: 1 })).toEqual(['red', 'blue', 'blue', 'black']);
		expect(see({ type: 'UNDO' })).toEqual(['red', 'blue', 'black']);
		expect(see({ type: 'REDO' })).toEqual(['red', 'blue', 'blue', 'black']);
		expect(see({ type: 'MERGE_LAYER_DOWN' })).toEqual(['red', 'blue+blue', 'black']);
		expect(see({ type: 'MERGE_LAYER_DOWN' })).toEqual(['red+blue+blue', 'black']);
		expect(see({ type: 'UNDO' })).toEqual(['red', 'blue+blue', 'black']);
		expect(see({ type: 'DELETE_CURRENT_LAYER' })).not.toContain('bare');
		expect(see({ type: 'UNDO' })).toEqual(['red', 'blue+blue', 'black']);
	});
	it('goes with the layer that changes places', () => {
		const { see } = open(['red', '', 'black']);
		expect(see({ type: 'REORDER_LAYERS', payload: { fromIndex: 2, toIndex: 1 } })).toEqual(['red', 'black', 'nothing']);
		expect(see({ type: 'MOVE_LAYER_TO', payload: { fromIndex: 0, toIndex: 2 } })).toEqual(['black', 'nothing', 'red']);
	});
	it('is not touched by drawing, and the first stroke of an empty layer does not hurry anything', () => {
		const shape = (id: string) => ({ id, points: [], zIndex: 0 }) as unknown as Shape, a = [shape('a')], kept: Kept[] = [{ key: 'k', shapes: a, canvas: paper('a') as unknown as HTMLCanvasElement }];
		expect(carryPictures(kept, [a], [[...a, shape('b')]], [FRAME], [])).toBe(kept);
		expect(carryPictures([{ key: '', shapes: [], canvas: null }], [[]], [a], [FRAME], [])[0].bare).toBeUndefined();
		// Another file: nothing is known of it.
		expect(carryPictures(kept, [a], [[shape('x'), shape('y')], [shape('z')]], [FRAME, FRAME], [])[1].bare).toBe(true);
	});
});
