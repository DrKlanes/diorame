// Which sheet of the larger view of the layers a hand takes (newui/layers/grab.ts): a press chooses what is seen there, a pull takes the layer already
// chosen from anywhere on its sheet. With real contacts, and under the bar of the iPad, in e2e/newInterfaceGrab.spec.ts.
import { describe, expect, it } from 'vitest';
import { railY, sheetMatrix, towerOf } from '../src/components/strata/newui/layers/geometry';
import { grabAt, type Mask, type Target } from '../src/components/strata/newui/layers/grab';

const G = towerOf(460, 496, 1.6);
/** Painted where `is` says, from 0 to 1 across and down. */
const mask = (is: (u: number, v: number) => boolean): Mask => ({ w: 320, h: 200, alpha: Array.from({ length: 320 * 200 }, (_, i) => (is((i % 320 + .5) / 320, (Math.floor(i / 320) + .5) / 200) ? 255 : 0)) });
const blank = mask(() => false), full = mask(() => true), line = mask((_, v) => Math.abs(v - .5) < .008), left = mask(u => u < .5);
const layers = (...all: [number, Mask, boolean?][]): Target[] => all.map(([position, m, hidden = false], layer) => ({ layer, position, hidden, mask: m }));
/** A point of a sheet, on the screen. */
const on = (position: number, u: number, v: number): [number, number] => { const [a, b, c, d, e, f] = sheetMatrix(G, position); return [a * u * G.w + c * v * G.h + e, b * u * G.w + d * v * G.h + f]; };
const spots = [[.5, .5], [.02, .02], [.98, .5], [.1, .95], [.7, .2]];

describe('what a hand takes in the larger view of the layers', () => {
	it('pulls the chosen layer from anywhere on its sheet, whatever lies over it, put out or empty', () => {
		const all = layers([0, full], [1, blank], [2, full], [3, blank, true], [4, full], [5, full], [6, line], [7, full]);
		for (const { layer, position } of all) for (const by of ['touch', 'pen', 'mouse'] as const) for (const [u, v] of spots) expect(grabAt(G, all, [layer], ...on(position, u, v), by).drag, `${layer} ${by} ${u},${v}`).toBe(layer);
	});
	it('chooses what is seen under the point, and pulls it when it is off the chosen sheet', () => {
		const all = layers([0, full], [1, blank], [7, left]);
		expect(grabAt(G, all, [0], ...on(7, .25, .1), 'touch')).toEqual({ tap: 2, drag: 2 });
		// Through the paper of the one in front, what is painted behind it.
		expect(grabAt(G, all, [1], ...on(0, .5, .5), 'pen')).toEqual({ tap: 0, drag: 1 });
		// Nothing painted: the sheet in front, and not the chosen one.
		const empty = layers([0, blank], [1, blank], [2, blank]);
		expect(grabAt(G, empty, [0], ...on(1, .5, .5), 'touch').tap).toBe(2);
		// The strip of it that shows under the ones in front.
		expect(grabAt(G, empty, [2], ...on(1, .5, .97), 'touch').tap).toBe(1);
	});
	it('something thin is taken from beside it, further with a finger; the edge of something large is not', () => {
		const all = layers([0, full], [1, line]), [x, y] = on(1, .5, .5);
		expect(grabAt(G, all, [0], x, y + 7, 'touch').tap).toBe(1);
		expect(grabAt(G, all, [0], x, y + 7, 'mouse').tap).toBe(0);
		const [ex, ey] = on(1, .5, .5);
		expect(grabAt(G, layers([0, full], [1, left]), [0], ex + 6, ey, 'touch').tap).toBe(0);
	});
	it('a layer that is put out does not get in the way of the ones that are seen', () => {
		const all = layers([0, full], [1, full, true], [2, blank, true]);
		expect(grabAt(G, all, [1], ...on(1, .5, .5), 'touch').tap).toBe(0);
		expect(grabAt(G, all, [0], ...on(2, .5, .02), 'touch').tap).toBe(2);
	});
	it('a little outside the sheets is still the nearest one; far from them, nobody', () => {
		const all = layers([0, blank], [1, blank]), [x, y] = on(0, .5, 1);
		expect(grabAt(G, all, [1], x, y + 8, 'touch').tap).toBe(0);
		expect(grabAt(G, all, [1], x, y + 40, 'touch')).toEqual({ tap: null, drag: null });
	});
	it('the marks of the rail: the nearest, and of two close together the chosen one to be pulled', () => {
		const all = layers([0, blank], [4, blank], [4.1, blank], [6, blank]);
		expect(grabAt(G, all, [0], G.rail, railY(G, 6) + 10, 'touch')).toEqual({ tap: 3, drag: 3 });
		expect(grabAt(G, all, [1], G.rail, railY(G, 4.1), 'touch')).toEqual({ tap: 2, drag: 1 });
	});
	it('with several chosen, any of them; and while an animation plays nobody comes first', () => {
		const all = layers([0, full], [1, full], [2, full], [3, full]);
		expect([0, 1]).toContain(grabAt(G, all, [0, 1], ...on(1, .5, .5), 'touch').drag);
		expect(grabAt(G, all, [], ...on(3, .5, .5), 'touch')).toEqual({ tap: 3, drag: 3 });
	});
});
