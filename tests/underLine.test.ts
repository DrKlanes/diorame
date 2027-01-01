import { describe, expect, it } from 'vitest';
import { linesOf, putUnder, stackOf, type Touch } from '../src/components/strata/canvas/underOrder';
import { appReducer } from '../src/state/appReducer';
import type { Shape } from '../src/types/strataTypes';
import { base, run } from './helpers/fixtures';

// «Bajo la línea»: the place of the new shape in the order of its layer. What is painted is checked on a sheet of cells, each holding who is
// seen on it, with the rules of the painters (renderPathShape.ts, renderShapeRun.ts).
const SIDE = 12;
type Box = [x: number, y: number, w: number, h: number];
const shape = (id: string, [x, y, w, h]: Box, more: Partial<Shape> = {}): Shape =>
	({ id, color: '#000000', zIndex: 0, points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], t: 1, ...more });
const line = (id: string, box: Box, more: Partial<Shape> = {}): Shape => shape(id, box, { originalPoints: [{ x: box[0], y: box[1] }], brushMode: 'uniform', ...more });
const holds = (s: Shape, x: number, y: number) => x >= s.points[0].x && x < s.points[2].x && y >= s.points[0].y && y < s.points[2].y;

function seen(shapes: readonly Shape[], depth = 0): (string | null)[] {
	const sheet: (string | null)[] = Array(SIDE * SIDE).fill(null);
	for (let i = 0; i < shapes.length;) {
		const s = shapes[i], id = s.group?.[depth];
		let end = i + 1;
		if (id !== undefined) {
			while (end < shapes.length && shapes[end].group?.[depth] === id) end++;
			seen(shapes.slice(i, end), depth + 1).forEach((who, c) => { if (who) sheet[c] = who; });
		} else for (let c = 0; c < sheet.length; c++) {
			if (!holds(s, c % SIDE, Math.floor(c / SIDE))) continue;
			if (s.isEraser) sheet[c] = null;
			else if (s.isDrawBehind) sheet[c] ??= s.id;
			else if (!s.isDrawInside || sheet[c]) sheet[c] = s.id;
		}
		i = end;
	}
	return sheet;
}
/** What the new one touches, as canvas/underTouch.ts reads it: the fills alone, each cell the one that is seen. */
function touched(layer: Shape[], added: Shape): Touch {
	const lines = linesOf(layer, new Set()), fills = layer.filter(s => !lines.has(s)), height = stackOf(layer).map(s => s.id);
	const under = new Set(seen(fills).filter((_, c) => holds(added, c % SIDE, Math.floor(c / SIDE))));
	const all = fills.filter(s => under.has(s.id)), top = [...all].sort((a, b) => height.indexOf(b.id) - height.indexOf(a.id))[0];
	return { fill: top?.id, behind: all.filter(s => s.isDrawBehind).at(-1)?.id };
}
const put = (layer: Shape[], added: Shape) => putUnder(layer, added, touched(layer, added), new Set());
const ids = (shapes: Shape[]) => shapes.map(s => s.id).join(' ');
const inside = (id: string, box: Box) => shape(id, box, { isDrawInside: true, t: 9 });
const at = (shapes: Shape[], x: number, y: number) => seen(shapes)[y * SIDE + x];

describe('where it goes', () => {
	const fill = shape('fill', [0, 0, 6, 6]), ink = line('ink', [2, 0, 1, 6]);

	it('over the fill and under the line drawn on it', () => {
		const after = put([fill, ink], inside('new', [1, 1, 8, 2]));
		expect(ids(after)).toBe('fill new ink');
		expect([at(after, 1, 1), at(after, 2, 1), at(after, 7, 1)]).toEqual(['new', 'ink', null]);
	});

	it('with no line over the fill, at the end, as Dentro', () => {
		expect(ids(put([ink, fill], inside('new', [1, 1, 2, 2])))).toBe('ink fill new');
	});

	it('a second one goes over the first', () => {
		expect(ids(put(put([fill, ink], inside('one', [1, 1, 3, 2])), inside('two', [1, 1, 3, 3])))).toBe('fill one two ink');
	});

	it('another stroke of the Pincel under the line is a colour, not a line, for the next', () => {
		const shade = line('shade', [1, 1, 4, 1], { isDrawInside: true, t: 5 }), layer = put([fill, ink], shade);
		expect(ids(layer)).toBe('fill shade ink');
		expect(ids(put(layer, inside('new', [1, 1, 3, 2])))).toBe('fill shade new ink');
	});

	it('the fill painted with Detrás comes after the line: it is taken to the bottom, and nothing changes', () => {
		const layer = [ink, shape('fill', [0, 0, 6, 6], { isDrawBehind: true })], after = put(layer, inside('new', [1, 1, 3, 2]));
		expect(ids(after)).toBe('fill new ink');
		expect(seen(after.filter(s => s.id !== 'new'))).toEqual(seen(layer));
		expect(after.some(s => s.group)).toBe(false);
	});

	it('with an eraser in between, what it erased goes in a group of its own', () => {
		const layer = [ink, shape('hole', [2, 2, 2, 2], { isEraser: true }), shape('fill', [0, 0, 6, 6], { isDrawBehind: true })], after = put(layer, inside('new', [1, 1, 4, 3]));
		expect(ids(after)).toBe('fill new ink hole');
		expect(seen(after.filter(s => s.id !== 'new'))).toEqual(seen(layer));
		expect([at(after, 2, 1), at(after, 2, 2), at(after, 1, 1)]).toEqual(['ink', 'new', 'new']);
	});

	it('one character of two: the other is not touched', () => {
		const other = [shape('fill2', [7, 0, 5, 6]), line('ink2', [9, 0, 1, 6])];
		expect(ids(put([fill, ink, ...other], inside('new', [1, 1, 3, 2])))).toBe('fill new ink fill2 ink2');
		expect(ids(put([fill, ink, ...other], inside('new', [8, 1, 3, 2])))).toBe('fill ink fill2 new ink2');
	});

	it('in a merged layer it goes into the group of what it touches, which stays whole', () => {
		const g = (s: Shape) => ({ ...s, group: ['g1'] }), after = put([line('low', [0, 8, 9, 1]), g(fill), g(ink), line('top', [0, 1, 9, 1])], inside('new', [1, 1, 3, 2]));
		expect(ids(after)).toBe('low fill new ink top');
		expect(after.map(s => s.group?.join() ?? '-')).toEqual(['-', 'g1', 'g1', 'g1', '-']);
		const apart = put([g(fill), { ...ink, group: ['g2'] }], inside('new', [1, 1, 3, 2]));
		expect(apart.map(s => s.id + (s.group ?? ''))).toEqual(['fillg1', 'newg1', 'inkg2']);
	});

	it('where there is no fill it is not seen, and no line is painted over', () => {
		const layer = [ink], after = put(layer, inside('new', [0, 1, 6, 2]));
		expect(seen(after)).toEqual(seen(layer));
	});
});

describe('whatever the layer', () => {
	let seed = 7;
	const dice = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
	const box = (): Box => [dice(SIDE - 2), dice(SIDE - 2), 1 + dice(7), 1 + dice(7)];
	const some = (i: number): Shape => {
		const kind = dice(10), id = `s${i}`, t = i;
		if (kind < 3) return shape(id, box(), { t });
		if (kind < 6) return line(id, box(), { t });
		if (kind < 8) return shape(id, box(), { t, isDrawBehind: true });
		if (kind < 9) return shape(id, box(), { t, isDrawInside: true });
		return shape(id, box(), { t, isEraser: true });
	};
	const layers = Array.from({ length: 3000 }, () => {
		const layer = Array.from({ length: 2 + dice(8) }, (_, i) => some(i));
		if (dice(3)) return layer;
		const from = dice(layer.length), to = from + 1 + dice(layer.length - from);
		return layer.map((s, i) => (i >= from && i < to ? { ...s, group: ['g'] } : s));
	});

	it('what was painted stays as it was, and no line over the fill is painted over', () => {
		for (const layer of layers) {
			const added = { ...inside('new', box()), t: 99 }, after = put(layer, added), stack = stackOf(layer), fill = stack.findIndex(s => s.id === touched(layer, added).fill);
			const lines = linesOf(layer, new Set()), over = new Set(stack.slice(fill + 1).filter(s => lines.has(s)).map(s => s.id)), before = seen(layer);
			expect(seen(after.filter(s => s.id !== 'new')), JSON.stringify(layer)).toEqual(before);
			seen(after).forEach((who, c) => {
				if (who !== before[c]) expect(who === 'new' && !over.has(before[c] ?? ''), JSON.stringify({ layer, added, c })).toBe(true);
			});
		}
	});

	it('it is seen on what it touches highest', () => {
		let missed = 0, tried = 0;
		for (const layer of layers) {
			const added = { ...inside('new', box()), t: 99 }, { fill } = touched(layer, added), before = seen(layer);
			if (!fill || !before.some((who, c) => who === fill && holds(added, c % SIDE, Math.floor(c / SIDE)))) continue;
			tried++;
			const after = seen(put(layer, added));
			if (before.some((who, c) => who === fill && holds(added, c % SIDE, Math.floor(c / SIDE)) && after[c] !== 'new')) missed++;
		}
		expect(tried).toBeGreaterThan(500);
		expect(missed).toBe(0);
	});
});

describe('the mode', () => {
	const on = (s: ReturnType<typeof base>) => [s.isDrawInside && !s.isDrawUnder, s.isDrawBehind, s.isDrawInside && s.isDrawUnder];

	it('Dentro, Detrás and Bajo la línea put each other out', () => {
		let s = run(base(), { type: 'TOGGLE_DRAW_UNDER' });
		expect(on(s)).toEqual([false, false, true]);
		s = run(s, { type: 'TOGGLE_DRAW_INSIDE' });
		expect(on(s)).toEqual([true, false, false]);
		s = run(s, { type: 'TOGGLE_DRAW_UNDER' }, { type: 'TOGGLE_DRAW_BEHIND' });
		expect(on(s)).toEqual([false, true, false]);
		s = run(s, { type: 'TOGGLE_DRAW_UNDER' }, { type: 'TOGGLE_DRAW_UNDER' });
		expect(on(s)).toEqual([false, false, false]);
		s = run(s, { type: 'TOGGLE_DRAW_UNDER' }, { type: 'CLEAR_DRAW_MODES' }, { type: 'TOGGLE_DRAW_INSIDE' });
		expect(on(s)).toEqual([true, false, false]);
	});

	it('a stroke put in its place is one step, and leaves the other layers as they were', () => {
		const far = shape('far', [0, 0, 3, 3], { zIndex: -150 });
		const before = run(base(), { type: 'ADD_SHAPES', payload: [shape('fill', [0, 0, 6, 6]), far, line('ink', [2, 0, 1, 6])] });
		const after = appReducer(before, { type: 'ADD_SHAPE', payload: inside('new', [1, 1, 3, 2]), place: (shapes, [added]) => [shapes[0], added, ...shapes.slice(1)] });
		expect(ids(after.shapes)).toBe('fill new far ink');
		expect(after.historyIndex).toBe(before.historyIndex + 1);
		expect(after.isDirty).toBe(true);
		expect(ids(run(after, { type: 'UNDO' }).shapes)).toBe(ids(before.shapes));
	});
});
