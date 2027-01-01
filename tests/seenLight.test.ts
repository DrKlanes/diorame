// The light of what is drawn with Dentro, measured on what is seen of it (canvas/seenLight.ts). What there was is here a disc of a made-up
// canvas; the real one, and that nothing jumps when the pen is let go: e2e/seenLight.spec.ts.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { projectorOf } from '../src/components/strata/canvas/layerProjector';
import { dropBadFields } from '../src/utils/safeFields';
import { generateStrokeForMode } from '../src/utils/strokeGenerators';
import type { LayerGradParams, Point, Shape } from '../src/types/strataTypes';

type Painted = { shapes: readonly Shape[]; x: number; y: number; k: number };
const { painted } = vi.hoisted(() => ({ painted: [] as Painted[] }));
vi.mock('../src/components/strata/canvas/layerInk', () => ({
	paintLayerInk: (_: unknown, shapes: readonly Shape[], __: unknown, x: number, y: number, k: number) => { painted.push({ shapes, x, y, k }); },
}));

let reads = 0;
/** A canvas with the discs that were painted: each shape without the mark is one, around the middle of its points. */
function fakeCanvas() {
	const canvas = { width: 0, height: 0, getContext: () => ctx }, mine: Painted[] = [];
	const ctx = {
		canvas,
		getImageData: (x0: number, y0: number, w: number, h: number) => {
			reads++;
			mine.push(...painted.splice(0));
			const data = new Uint8ClampedArray(w * h * 4);
			for (const { shapes, x, y, k } of mine) for (const s of shapes) {
				const { cx, cy, r } = discOf(s.points);
				for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (Math.hypot((x0 + i + .5) / k + x - cx, (y0 + j + .5) / k + y - cy) < r) data[(j * w + i) * 4 + 3] = s.isEraser ? 0 : 255;
			}
			return { data };
		},
	};
	return canvas;
}
vi.stubGlobal('document', { createElement: fakeCanvas });
vi.stubGlobal('window', { addEventListener: () => {} });
afterAll(() => vi.unstubAllGlobals());

const discOf = (points: Point[]) => {
	const xs = points.map(p => p.x), ys = points.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
	return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r: (x1 - x0) / 2 };
};
let seq = 0;
const shape = (points: Point[], extra: Partial<Shape> = {}): Shape => ({ id: `s${seq++}`, zIndex: 0, color: '#d8433b', points, ...extra });
const disc = (x: number, y: number, r: number, extra: Partial<Shape> = {}) => shape(Array.from({ length: 64 }, (_, i) => ({ x: x + r * Math.cos(i * Math.PI / 32), y: y + r * Math.sin(i * Math.PI / 32) })), extra);
const box = (x0: number, y0: number, x1: number, y1: number, extra: Partial<Shape> = {}) => shape([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], { isDrawInside: true, seenLight: true, ...extra });
const ACROSS: LayerGradParams = { angle: 0, intensity: .7, gradType: 'solid' }, BALL: LayerGradParams = { ...ACROSS, radial: true };
const project = projectorOf((x, y, out) => { out.x = x; out.y = y; out.scale = 1; out.opacity = 1; });

let SEEN_LIGHT: typeof import('../src/components/strata/canvas/seenLight').SEEN_LIGHT;
beforeEach(async () => { vi.resetModules(); painted.length = 0; reads = 0; ({ SEEN_LIGHT } = await import('../src/components/strata/canvas/seenLight')); });
const lit = (layer: Shape[], s: Shape, grad = ACROSS) => SEEN_LIGHT(layer, s, grad, project, 0, 0);
/** From where to where the light goes, left to right. */
const ends = (layer: Shape[], s: Shape) => { const l = lit(layer, s)!; return [Math.min(l.ax, l.bx), Math.max(l.ax, l.bx)]; };
/** Where it goes over this box: along its diagonal, as for any shape. */
const near = ([from, to]: number[], [x0, y0, x1, y1]: number[]) => {
	const middle = (x0 + x1) / 2, half = Math.hypot(x1 - x0, y1 - y0) / 2;
	expect(Math.abs(from - (middle - half))).toBeLessThan(3);
	expect(Math.abs(to - (middle + half))).toBeLessThan(3);
};

describe('the light of Dentro', () => {
	it('goes from end to end of what is seen, however large the shape is', () => {
		const base = disc(0, 0, 100), s = box(0, -900, 2000, 900);
		near(ends([base, s], s), [0, -100, 100, 100]);
	});

	it('is one for all the pieces that are seen', () => {
		const s = box(-900, -20, 900, 20);
		near(ends([disc(-300, 0, 50), disc(300, 0, 50), s], s), [-350, -20, 350, 20]);
	});

	it('from a point: as wide as what is seen', () => {
		const s = box(-2000, -2000, 2000, 2000), l = lit([disc(40, 10, 100), s], s, BALL)!;
		expect(Math.hypot(l.ax - 40, l.ay - 10)).toBeLessThan(3);
		expect(Math.abs(l.r! - 100)).toBeLessThan(4);
	});

	it('nothing seen, nothing under it or a dot: the light of always', () => {
		const s = box(500, 500, 600, 600), dot = shape([], { isDrawInside: true, seenLight: true, brushMode: 'tapered', brushThickness: 30, originalPoints: [{ x: 0, y: 0 }, { x: .1, y: .1 }] });
		expect(lit([disc(0, 0, 100), s], s)).toBeNull();
		expect(lit([s], s)).toBeNull();
		expect(lit([disc(0, 0, 100), dot], dot)).toBeNull();
	});

	it('only what is before it counts: a later hole, or more ink, does not move it', () => {
		const base = disc(0, 0, 100), s = box(-50, -50, 900, 50), before = ends([base, s], s);
		expect(ends([base, s, disc(90, 0, 40, { isEraser: true }), disc(200, 0, 100)], s)).toEqual(before);
		expect(ends([base, disc(200, 0, 100), s], s)[1]).toBeGreaterThan(before[1] + 100);
	});

	it('is measured again when what is under it goes elsewhere', () => {
		const s = box(-900, -50, 900, 50);
		near(ends([disc(0, 0, 100), s], s), [-100, -50, 100, 50]);
		near(ends([disc(300, 0, 100), s], s), [200, -50, 400, 50]);
	});

	it('of a merged layer, each knows only its own', () => {
		const own = { group: ['g'] }, s = box(-900, -50, 900, 50, own);
		near(ends([disc(-400, 0, 100), disc(0, 0, 100, own), s, disc(400, 0, 100)], s), [-100, -50, 100, 50]);
	});

	it('the stroke under the pen gives the very light it will have', () => {
		const base = disc(0, 0, 100), line = Array.from({ length: 60 }, (_, i) => ({ x: -60 + i * 6, y: 20 * Math.sin(i / 5) }));
		for (const brushMode of ['tapered', 'uniform', 'ink'] as const) {
			const own = { isDrawInside: true, seenLight: true as const, brushMode, brushThickness: 24, originalPoints: line };
			const live = lit([base], shape([], { ...own, id: 'pen-0' })), done = shape(generateStrokeForMode(brushMode, line, 24), own);
			expect(lit([base, done], done)).toEqual(live);
		}
	});

	it('fifty are measured with one look at the layer, and not again while nothing changes', () => {
		const layer = [disc(0, 0, 300), ...Array.from({ length: 50 }, (_, i) => box(i * 5 - 100, -40, 900, 40 + i))];
		for (let frame = 0; frame < 3; frame++) for (const s of layer.slice(1)) lit(layer, s);
		expect(reads).toBe(1);
		// Another drawn over them, as the reducer leaves the layer: a new list with the same shapes.
		const more = [...layer, box(0, 0, 50, 50)];
		for (const s of more.slice(1)) lit(more, s);
		expect(reads).toBe(1);
	});
});

it('a file keeps the mark, and only as it is', () => {
	const read = (seenLight: unknown) => { const s: Record<string, unknown> = { ...box(0, 0, 9, 9), seenLight }; dropBadFields(s); return s; };
	expect(read(true).seenLight).toBe(true);
	for (const bad of ['true', 1, {}, null]) expect('seenLight' in read(bad)).toBe(false);
});
