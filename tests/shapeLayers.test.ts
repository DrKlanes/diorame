// Several layers of shapes at once (ADD_SHAPE_LAYERS, state/shapeLayers.ts): what an SVG import does to the drawing.
import { describe, expect, it } from 'vitest';
import { appReducer } from '../src/components/strata/StrataContext';
import { DRAW_FOCAL_LENGTH } from '../src/constants/renderConstants';
import { svgShapes } from '../src/utils/svgImport';
import { base, blob, diorOf, richState, run, type Action } from './helpers/fixtures';
import type { AppState, Shape } from '../src/types/strataTypes';

const layersOf = (n: number): Shape[][] => Array.from({ length: n }, (_, i) => [blob(`svg-${i}`, 0, 100)]);
const add = (n: number): Action => ({ type: 'ADD_SHAPE_LAYERS', payload: layersOf(n) });
const at = (s: AppState, id: string) => s.shapes.find(x => x.id === id)!.zIndex / -150 || 0;

describe('ADD_SHAPE_LAYERS', () => {
	it('on a blank drawing the first takes the empty layer and the last ends up active', () => {
		const s = run(base(), add(3));
		expect([s.totalLayers, s.currentLayerIndex, s.isLayerSelected, s.isDirty]).toEqual([3, 2, true, true]);
		expect([0, 1, 2].map(i => at(s, `svg-${i}`))).toEqual([0, 1, 2]);
	});
	it('in animation, where each frame is seen from itself, every one comes in at the size it has in the file', () => {
		const s = run({ ...base(), isAnimationMode: true }, add(3));
		expect(s.shapes.map(x => x.points)).toEqual(layersOf(3).map(([x]) => x.points));
	});
	it('over a drawing they go on top, in order, and one undo takes them all away', () => {
		const before = richState(1), s = run(before, add(2));
		expect(s.totalLayers).toBe(before.totalLayers + 2);
		expect([at(s, 'svg-0'), at(s, 'svg-1')]).toEqual([before.totalLayers, before.totalLayers + 1]);
		expect(s.historyIndex).toBe(before.historyIndex + 1);
		const undone = appReducer(s, { type: 'UNDO' });
		expect([undone.shapes, undone.totalLayers]).toEqual([before.shapes, before.totalLayers]);
		expect(diorOf(appReducer(undone, { type: 'REDO' })).shapes).toEqual(diorOf(s).shapes);
	});
	it('onto an empty layer that was hidden, it is shown: what came in is seen', () => {
		const hidden = run(richState(1), { type: 'ADD_LAYER' }), i = hidden.currentLayerIndex;
		const s = run(run(hidden, { type: 'TOGGLE_LAYER_VISIBILITY', payload: i }), add(1));
		expect([at(s, 'svg-0'), s.hiddenLayers.includes(i)]).toEqual([i, false]);
	});
	it('one layer more than there is room for: nothing at all', () => {
		const s = run(base(), add(10));
		expect(s.totalLayers).toBe(10);
		const blank = base();
		expect(run(blank, add(11))).toBe(blank);
		const full = richState(1);
		expect(run(full, add(11 - full.totalLayers))).toBe(full);
	});
	it('in DRAW they are seen in register: each layer under the active one is larger by what its depth takes away', () => {
		const s = run(richState(1), add(4)), k = (id: string) => {
			const shape = s.shapes.find(x => x.id === id)!, dz = shape.zIndex - s.currentLayerIndex * -150;
			return shape.points.map(p => p.x * DRAW_FOCAL_LENGTH / (DRAW_FOCAL_LENGTH + dz));
		};
		for (const id of ['svg-0', 'svg-1', 'svg-2']) k(id).forEach((x, i) => expect(Math.abs(x - k('svg-3')[i])).toBeLessThan(0.02));
	});
	it('Blobs of one kin share the first two characters of their id, the others do not, and no id is repeated', () => {
		const xy = new Float64Array([0, 0, 9, 0, 9, 9]);
		const [layer] = svgShapes([[{ color: '#112233', kin: 7, xy }, { color: '#112233', kin: 7, xy }, { color: '#112233', kin: 8, xy }]], 100, 50);
		expect(layer[0].points[1]).toEqual({ x: 109, y: 50 });
		expect(layer[0].id.slice(0, 2)).toBe(layer[1].id.slice(0, 2));
		expect(layer[0].id.slice(0, 2)).not.toBe(layer[2].id.slice(0, 2));
		expect(new Set(layer.map(s => s.id)).size).toBe(3);
	});
});
