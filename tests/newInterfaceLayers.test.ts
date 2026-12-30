// The layers of the new interface: dragging one past the others, and what it writes. What it looks like, in e2e/newInterface.spec.ts.
import { describe, expect, it } from 'vitest';
import { column, EYE, framed, headOf, KEYS_MIDDLE, LIFT, reachOf } from '../src/components/strata/newui/layers/geometry';
import { push } from '../src/components/strata/newui/layers/push';
import { settleLayers } from '../src/components/strata/newui/layers/settle';
import { barTop, LARGEST, placeOf, sizeAt, SMALLEST } from '../src/components/strata/newui/text/size';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { initialState } from '../src/constants/initialState';
import { appReducer } from '../src/state/appReducer';
import type { AppState, Shape } from '../src/types/strataTypes';

const UNIT = 30, sites = [0, 1, 2, 3], still = [0, 1, 2, 3];

describe('a layer pulled in depth', () => {
	it('catches on its neighbour, and past it when it is pulled further', () => {
		expect(push(sites, still, 1, 1.5, UNIT)).toMatchObject({ order: still, positions: [0, 1.5, 2, 3], caught: null });
		expect(push(sites, still, 1, 2.3, UNIT)).toMatchObject({ order: still, positions: [0, 1.9, 2, 3], caught: 2 });
		expect(push(sites, still, 1, 2.7, UNIT)).toMatchObject({ order: [0, 2, 1, 3], caught: null });
		expect(push(sites, still, 1, 9, UNIT)).toMatchObject({ order: [0, 2, 3, 1], positions: [0, 2, 3, 9] });
	});
	it('takes the same pull to come back', () => {
		const { order } = push(sites, still, 1, 2.7, UNIT);
		expect(push(sites, order, 1, 1.7, UNIT)).toMatchObject({ order, caught: 2 });
		expect(push(sites, order, 1, 1.3, UNIT).order).toEqual(still);
	});
	it('does not go past another if they do not cross: the frames of an animation', () => {
		expect(push(sites, still, 1, 9, UNIT, false)).toMatchObject({ order: still, positions: [0, 1.9, 2, 3] });
		expect(push(sites, still, 1, -3, UNIT, false)).toMatchObject({ order: still, positions: [0, .1, 2, 3] });
	});
	it('always leaves them in order, inside the rail and with their gap, also ten of them close together', () => {
		const tight = Array.from({ length: 10 }, (_, i) => i / 10 + 8.1);
		for (const from of [sites, tight, Array.from({ length: 10 }, (_, i) => i)]) for (let moving = 0; moving < from.length; moving++) {
			let order = from.map((_, i) => i);
			for (let wanted = -3; wanted < 12; wanted += .17) {
				const p = push(from, order, moving, wanted, UNIT);
				order = p.order;
				expect([...order].sort((a, b) => a - b)).toEqual(from.map((_, i) => i));
				p.positions.forEach((at, i) => { expect(at).toBeGreaterThanOrEqual(0); expect(at).toBeLessThanOrEqual(9); if (i) expect(at - p.positions[i - 1]).toBeGreaterThan(.098); });
			}
		}
	});
});

describe('what a drag writes', () => {
	const shapes = [0, 1, 2, 3].map(i => ({ id: `s${i}`, type: 'stroke', points: [{ x: i, y: 0 }, { x: i + 1, y: 1 }], color: '#000000', zIndex: i * -BASE_DEPTH_STEP, isDrawInside: false, isDrawBehind: false }) as unknown as Shape);
	const begin = () => appReducer({ ...initialState, totalLayers: 4, shapes, currentLayerIndex: 1 } as AppState, { type: 'COMMIT_LAYER_POSITIONS' });
	const settle = (state: AppState, from: number, to: number, positions?: number[]) => { let s = state; settleLayers(action => { s = appReducer(s, action); }, state, from, to, positions); return s; };
	const layerOf = (s: AppState, id: string) => Math.round(Math.abs(s.shapes.find(q => q.id === id)!.zIndex / BASE_DEPTH_STEP));

	it('is one step of undo, with the order and the depth together', () => {
		// A first step to come back to.
		const before = settle(begin(), 0, 1);
		for (const [to, positions] of [[3, [0, 2, 3, 5.4]], [1, [0, 1.6, 2, 3]], [3, undefined], [0, [.5, 4, 8, 9]]] as [number, number[] | undefined][]) {
			const after = settle(before, 1, to, positions);
			expect(after.historyIndex).toBe(before.historyIndex + 1);
			if (positions) expect(after.layerPositions).toEqual(positions);
			const undone = appReducer(after, { type: 'UNDO' });
			expect(undone.shapes.map(q => q.zIndex)).toEqual(before.shapes.map(q => q.zIndex));
			expect(undone.layerPositions).toEqual(before.layerPositions);
			const redone = appReducer(undone, { type: 'REDO' });
			expect(redone.shapes).toEqual(after.shapes);
			expect(redone.layerPositions).toEqual(after.layerPositions);
		}
	});
	it('moves one layer and shifts the ones between', () => {
		const after = settle(begin(), 1, 3, [0, 2, 3, 5.4]);
		expect(['s0', 's1', 's2', 's3'].map(id => layerOf(after, id))).toEqual([0, 3, 1, 2]);
	});
});

describe('the strip', () => {
	it('gives ten layers room for a finger once open, and stays over the palette', () => {
		const { y, end } = column(Array.from({ length: 10 }, (_, i) => (i ? 0 : 1)), 1, 1.5, reachOf(820));
		for (let i = 1; i < y.length; i++) expect(y[i] - y[i - 1]).toBeGreaterThanOrEqual(40);
		expect(end).toBeLessThan(reachOf(820));
	});
	it.each([.4, .75, 1.5, 3])('leaves its buttons where they are, with one layer or ten, at rest or open: a drawing of %f', aspect => {
		for (const inCinema of [false, true]) for (const n of [1, 10]) for (const e of [0, 1]) for (const lift of [0, 1]) {
			const { y, h, width } = column(Array.from({ length: n }, () => lift), e, aspect, reachOf(820, inCinema), headOf(inCinema));
			expect(y[0] - h * 1.24 / 2).toBeGreaterThanOrEqual(headOf(inCinema) - h * .12 - .01);
			expect(width).toBeGreaterThanOrEqual(2 * KEYS_MIDDLE);
		}
	});
	it.each([.4, .75, 1.5, 1.9, 3])('leaves beside its sheets, also the chosen one, room for the eye, and is 102 px wide at rest: a drawing of %f', aspect => {
		for (const e of [0, .5, 1]) {
			const { w, width, margin, eye } = column([0, 1, 0], e, aspect, reachOf(820));
			expect(eye).toBeGreaterThan(2);
			expect(width - margin - w * (1 + LIFT) - eye - EYE).toBeGreaterThan(3);
			if (!e) expect(width).toBe(102);
		}
	});
	it('frames what is painted, and not something tiny until it cannot be recognised', () => {
		const whole = { x: 0, y: 0, w: 900, h: 600 };
		expect(framed(whole, { x: 100, y: 100, w: 300, h: 100 })).toMatchObject({ w: 348 });
		expect(framed(whole, { x: 100, y: 100, w: 2, h: 2 }).w).toBeCloseTo(144);
		expect(framed(whole, { x: 10, y: 10, w: 850, h: 500 })).toBe(whole);
	});
});

describe('the bar of the text', () => {
	it('goes from the smallest to the largest size, and back to the same place', () => {
		expect([sizeAt(0), sizeAt(1), sizeAt(placeOf(40))]).toEqual([SMALLEST, LARGEST, 40]);
	});
	it('stays over the keyboard of the iPad', () => {
		expect(barTop(820, { top: 0, height: 820 }, 164)).toBe(528);
		expect(barTop(820, { top: 40, height: 430 }, 164)).toBe(294);
		expect(barTop(820, { top: 0, height: 120 }, 164)).toBe(8);
	});
});
