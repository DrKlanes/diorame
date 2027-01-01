// Several layers at once in «Espacio» (newui/layers/group.ts): moved together, past the ones in their way, and nearer or further from one
// another; and what the gesture leaves in the drawing, in one step (settle.ts, ARRANGE_LAYERS).
import { describe, it, expect } from 'vitest';
import { pushSeveral, spreadOf } from '../src/components/strata/newui/layers/group';
import { CLASP, claspOf, gripPath } from '../src/components/strata/newui/layers/geometry';
import { settleSeveral } from '../src/components/strata/newui/layers/settle';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import { positionList } from '../src/utils/layerDepth';
import type { AppState, Shape } from '../src/types/strataTypes';

/** Px from one mark to the next: a jump is 18 of them, .6 positions. */
const UNIT = 30;
const SIX = [0, 1, 2, 3, 4, 5];
/** A gesture through these places, each one in positions from where it began. */
function pull(sites: readonly number[], chosen: number[], moving: number, path: number[], crosses = true) {
	let order = sites.map((_, i) => i), last = pushSeveral(sites, order, chosen, moving, 0, UNIT, crosses);
	for (const d of path) { last = pushSeveral(sites, order, chosen, moving, d, UNIT, crosses); order = last.order; }
	return last;
}
const where = (p: { order: number[]; positions: number[] }) => p.order.map((l, i) => [l, p.positions[i]]);

describe('several layers, moved together', () => {
	it('with room, all the same distance and the rest still', () => {
		expect(pull([0, 1, 4, 5], [0, 1], 1, [1.5]).positions).toEqual([1.5, 2.5, 4, 5]);
	});
	it('three apart from one another go past the one each has in front, and they are as far apart as before', () => {
		// 0, 2 and 4 chosen: what stops one stops all…
		const held = pull(SIX, [0, 2, 4], 2, [1.3]);
		expect(held.order).toEqual(SIX);
		expect(held.positions).toEqual([.9, 1, 2.9, 3, 4.9, 5]);
		expect(held.give).toBeGreaterThan(0);
		// …and each one goes past its own.
		const past = pull(SIX, [0, 2, 4], 2, [1.3, 1.8]);
		expect(where(past)).toEqual([[1, 1], [0, 1.8], [3, 3], [2, 3.8], [5, 5], [4, 5.8]]);
	});
	it('only the one that reaches another goes past it', () => {
		const p = pull([0, 2, 3, 6], [0, 2], 0, [1.5]);
		expect(where(p)).toEqual([[0, 1.5], [1, 2], [2, 4.5], [3, 6]]);
		expect(pull([0, 2, 3, 6], [0, 1], 0, [1.7]).order).toEqual([0, 2, 1, 3]);
	});
	it('at either end of the rail the whole of them stop', () => {
		expect(pull([0, 1, 7, 8], [1, 3], 1, [5]).positions).toEqual([0, 2, 7, 9]);
		expect(pull([0, 1, 7, 8], [0, 2], 2, [-5]).positions).toEqual([0, 1, 7, 8]);
		// With one of them at the end, no other passes anyone.
		expect(pull([0, 1, 2, 9], [0, 3], 0, [4]).order).toEqual([0, 1, 2, 3]);
	});
	it('coming back, all is as it was, also with layers a hair apart', () => {
		for (const sites of [SIX, [0, .1, .2, .3, .4, .5], [0, .1, 3, 3.1, 8.9, 9]]) for (const chosen of [[0, 2, 4], [1, 2], [0, 5], [3, 4, 5]]) for (const far of [7, -7, 1.7, -1.7]) {
			const p = pull(sites, chosen, chosen[1], [far / 2, far, far / 3, 0]);
			expect(p.order).toEqual(SIX);
			expect(p.positions).toEqual(sites);
		}
	});
	it('the frames of an animation stop at their neighbours', () => {
		expect(pull(SIX, [1, 3], 1, [3], false)).toMatchObject({ order: SIX, positions: [0, 1.9, 2, 3.9, 4, 5] });
	});
	it('whatever is chosen and wherever it is taken: in order, a gap apart, inside the rail, and with their distances', () => {
		let seed = 11;
		const R = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
		for (let n = 0; n < 1500; n++) {
			const count = 3 + Math.floor(R() * 8), loose = R();
			let at = R(), sites = Array.from({ length: count }, () => { const p = at; at += .1 + (R() < loose ? R() * 1.5 : 0); return p; });
			const k = Math.min(1, (9 - .1 * count) / sites[count - 1]);
			sites = sites.map((p, i) => Math.round((p - .1 * i) * k * 1000) / 1000 + .1 * i).map(p => Math.round(p * 1000) / 1000);
			const chosen = sites.map((_, i) => i).filter(() => R() < .5);
			if (chosen.length < 2) continue;
			let order = sites.map((_, i) => i), d = 0;
			for (let s = 0; s < 8; s++) {
				d += (R() - .5) * 5;
				const p = pushSeveral(sites, order, chosen, chosen[0], d, UNIT), is = (l: number) => chosen.includes(l), of = (l: number) => p.positions[p.order.indexOf(l)];
				order = p.order;
				for (let i = 1; i < count; i++) expect(p.positions[i] - p.positions[i - 1]).toBeGreaterThan(.0999);
				expect(p.positions[0]).toBeGreaterThanOrEqual(0);
				expect(p.positions[count - 1]).toBeLessThanOrEqual(9);
				for (const l of chosen) expect(of(l) - sites[l]).toBeCloseTo(of(chosen[0]) - sites[chosen[0]], 6);
				expect(order.filter(is)).toEqual(chosen);
				expect(order.filter(l => !is(l))).toEqual(sites.map((_, i) => i).filter(l => !is(l)));
			}
		}
	});
});

describe('the bracket', () => {
	it('opens and closes them in proportion, with the other end still', () => {
		expect(spreadOf([0, 1, 2, 3], [1, 2, 3], 'front', 7)).toEqual([0, 1, 4, 7]);
		expect(spreadOf([0, 2, 4, 6], [1, 2, 3], 'back', 1)).toEqual([0, 1, 3.5, 6]);
		expect(spreadOf([0, 1, 2, 3], [1, 2, 3], 'front', 12)).toEqual([0, 1, 5, 9]);
	});
	it('goes past no one: whatever stops one stops all', () => {
		// The one in the middle meets the 3.
		expect(spreadOf([0, 1, 2, 3, 5], [0, 2, 4], 'front', 9)).toEqual([0, 1, 2.9, 3, 7.25]);
		// Closing, they stop a gap apart, and at whoever is among them.
		expect(spreadOf([0, 1, 2], [0, 1, 2], 'front', 0)).toEqual([0, .1, .2]);
		expect(spreadOf([0, 1, 4], [0, 2], 'front', 0)).toEqual([0, 1, 1.1]);
	});
});

describe('what it leaves in the drawing', () => {
	const shapes = SIX.map(i => ({ id: `s${i}`, type: 'stroke', points: [{ x: i, y: 0 }, { x: i + 1, y: 1 }], color: '#000000', zIndex: i * -BASE_DEPTH_STEP, isDrawInside: false, isDrawBehind: false }) as unknown as Shape);
	const drawing = (): AppState => appReducer(appReducer({ ...initialState, totalLayers: 6, currentLayerIndex: 3, shapes, hiddenLayers: [2], locked3DLayers: [4], layerRenderModes: { 4: 'grad' } } as AppState,
		{ type: 'MOVE_LAYER_TO', payload: { fromIndex: 0, toIndex: 1 } }), { type: 'MOVE_LAYER_TO', payload: { fromIndex: 1, toIndex: 0 } });
	const run = (state: AppState, order: number[], positions: number[]) => { let s = state; settleSeveral(action => { s = appReducer(s, action); }, state, order, positions); return s; };
	const layerOf = (s: AppState, id: string) => s.shapes.find(x => x.id === id)!.zIndex / -BASE_DEPTH_STEP;

	it('the drawing, the gradient and what each layer has go with it, in one step', () => {
		const before = drawing(), { order, positions } = pull(SIX, [0, 2, 4], 2, [1.8]), after = run(before, order, positions);
		expect(after.historyIndex).toBe(before.historyIndex + 1);
		expect(SIX.map(i => layerOf(after, `s${i}`))).toEqual([1, 0, 3, 2, 5, 4]);
		expect(positionList(after.layerPositions, 6)).toEqual(positions);
		expect(after).toMatchObject({ hiddenLayers: [3], locked3DLayers: [5], currentLayerIndex: 2, isDirty: true });
		expect(after.layerRenderModes[5]).toBe('grad');
		const undone = appReducer(after, { type: 'UNDO' });
		expect(undone.shapes).toEqual(before.shapes);
		expect(undone.layerPositions).toBeNull();
		// The one that is painted on goes back with its drawing, and comes with it again.
		expect(undone.currentLayerIndex).toBe(before.currentLayerIndex);
		const again = appReducer(undone, { type: 'REDO' });
		expect(again.shapes).toEqual(after.shapes);
		expect(again.currentLayerIndex).toBe(after.currentLayerIndex);
		expect(again.layerPositions).toEqual(after.layerPositions);
	});
	it('without passing anyone it is a step too; and none if they end where they were', () => {
		const before = drawing(), moved = run(before, SIX, [.5, 1, 2.5, 3, 4.5, 5]);
		expect(moved.historyIndex).toBe(before.historyIndex + 1);
		expect(moved.shapes).toBe(before.shapes);
		expect(run(before, SIX, SIX).historyIndex).toBe(before.historyIndex);
	});
});

describe('the handle of the bracket', () => {
	it('is as tall as there is room for, and never reaches the dots: where not even the smallest one fits, they part just enough', () => {
		for (let span = 0; span <= 300; span += .5) {
			const { tall, over, grip } = claspOf(span);
			expect(tall).toBeCloseTo(span + 2 * over, 9);
			expect(over).toBeGreaterThanOrEqual(CLASP.over);
			expect(grip).toBeGreaterThanOrEqual(24);
			expect(grip).toBeLessThanOrEqual(44);
			// From the ink of a dot (5.5) to that of the handle, 5 px at least: both have a rim of paper of 2.
			expect((tall - grip) / 2 - 5.5).toBeGreaterThanOrEqual(5 - 1e-9);
			if (over > CLASP.over) expect(grip).toBe(24);
		}
		expect(claspOf(0)).toEqual({ tall: 45, over: 22.5, grip: 24 });
		expect(claspOf(200)).toEqual({ tall: 228, over: 14, grip: 44 });
	});
	it('has always the same outline: only what is between its two ends is longer', () => {
		const ys = (h: number) => gripPath(h).match(/-?\d+\.\d+ -?\d+\.\d+/g)!.map(p => p.split(' ').map(Number));
		const small = ys(24), large = ys(44);
		expect(large.length).toBe(small.length);
		large.forEach(([x, y], i) => { expect(x).toBe(small[i][0]); expect(Math.abs(y - small[i][1])).toBeCloseTo(10, 1); });
		const reach = (k: number) => [Math.min(...large.map(p => p[k])), Math.max(...large.map(p => p[k]))];
		expect(Math.abs(reach(0)[1] - reach(0)[0] - 20)).toBeLessThan(1);
		expect(Math.abs(reach(1)[1] - reach(1)[0] - 44)).toBeLessThan(1);
	});
});
