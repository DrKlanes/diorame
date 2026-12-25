// An imported vector keeps its path (utils/originalNodes.ts): out again with the nodes it came in with after anything that
// only moves, turns, scales or mirrors it, and with none once it is another shape.
import { describe, expect, it } from 'vitest';
import { appReducer } from '../src/components/strata/StrataContext';
import { DRAWING_WEIGHT, NODE_NUMBERS_ALWAYS } from '../src/constants/svgImport';
import { nodesPath } from '../src/utils/originalNodes';
import { svgShapes } from '../src/utils/svgImport';
import { readSvg } from '../src/utils/svgRead';
import { readPath, type Curve } from '../src/utils/svgRead/pathData';
import { base, diorOf, run, type Action } from './helpers/fixtures';
import type { AppState, Point } from '../src/types/strataTypes';

const svg = (inner: string, viewBox = '0 0 120 120') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${inner}</svg>`;
const read = (text: string) => {
	const out = readSvg(text, { side: 600, budget: DRAWING_WEIGHT, most: 10 });
	if (out.kind !== 'ok') throw new Error(out.kind);
	return out.layers;
};
const bringIn = (text: string, on: AppState = base()): AppState => run(on, { type: 'ADD_SHAPE_LAYERS', payload: svgShapes(read(text), 13.37, -4.2) });
const pathsOf = (s: AppState) => s.shapes.map(x => nodesPath(x, 1, 0, 0));
/** Nodes of each outline of a path: one where it starts, one per step that goes on from there. */
const nodesOf = (d: string | null) => readPath(d ?? '').map(c => {
	const n = c.xy.length, home = c.closed && Math.hypot(c.xy[n - 2] - c.xy[0], c.xy[n - 1] - c.xy[1]) < 0.01;
	return c.kinds.length + (home ? 0 : 1);
});
const kindsOf = (d: string | null) => readPath(d ?? '').map(c => [c.kinds.filter(k => !k).length, c.kinds.filter(Boolean).length]);

// As Illustrator writes them. The A has its counter the same way round as its outline, for evenodd.
const CIRCLE = '<circle cx="50" cy="50" r="40"/>';
const PILL = '<rect x="10" y="20" width="100" height="60" rx="14"/>';
const O = 'M60,8c28.7,0,52,23.3,52,52s-23.3,52-52,52S8,88.7,8,60,31.3,8,60,8ZM60,40c-11,0-20,9-20,20s9,20,20,20,20-9,20-20-9-20-20-20Z';
const A = 'M60,5L15,115h24l7,-22h28l7,22h24L70,5H60zM65,37l10,38h-20z';

describe('the nodes that come back', () => {
	it.each([
		['a circle', CIRCLE, [[4]]],
		['a rounded rectangle', PILL, [[8]]],
		['a square one', '<rect x="10" y="20" width="100" height="60"/>', [[4]]],
		['an O: its hole is a path of its own, in the same one', `<path d="${O}"/>`, [[4, 4]]],
		['an A with evenodd', `<path fill-rule="evenodd" d="${A}"/>`, [[8, 3]]],
		['a simple logo, on two layers', `<g><path d="${O}"/></g><g>${CIRCLE}</g>`, [[4, 4], [4]]],
		['quadratics and arcs, as cubics', '<path d="M20 60Q50 10 80 60T20 60zM20 100a10 10 0 0 0 20 0z"/>', [[2], [3]]],
	])('%s', (_, inner, nodes) => {
		expect(pathsOf(bringIn(svg(inner))).map(nodesOf)).toEqual(nodes);
	});
	it('straight sides are lines and curves are cubics, where they were', () => {
		const [d] = pathsOf(bringIn(svg(PILL)));
		expect(kindsOf(d)).toEqual([[4, 4]]);
		// 100 wide is 600: the sides, to the thousandth.
		const xs = readPath(d!)[0].xy.filter((_, i) => i % 2 === 0), ys = readPath(d!)[0].xy.filter((_, i) => i % 2);
		expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(v => Math.round(v * 100) / 100)).toEqual([-286.63, 313.37, -184.2, 175.8]);
	});
	it('a hole goes round the other way, also when its file told it by evenodd', () => {
		const area = ({ xy }: Curve) => { let sum = 0; for (let i = 0; i < xy.length; i += 2) { const j = (i + 2) % xy.length; sum += xy[i] * xy[j + 1] - xy[j] * xy[i + 1]; } return sum; };
		for (const inner of [`<path d="${O}"/>`, `<path fill-rule="evenodd" d="${A}"/>`]) {
			const [outline, hole] = readPath(pathsOf(bringIn(svg(inner)))[0]!);
			expect(Math.sign(area(hole))).toBe(-Math.sign(area(outline)));
		}
	});
	it('two nodes on the same place are one: files close an outline with a step of no length', () => {
		expect(pathsOf(bringIn(svg('<path d="M10 10h50v50h0h-50v-50l0,0z"/>'))).map(nodesOf)).toEqual([[4]]);
	});
});

const move: Action = { type: 'MOVE_LAYER', payload: { layerIndex: 0, deltaX: 12.3456, deltaY: -98.7654 } };
const turn: Action = { type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { rotation: 0.7, scale: 1.3, dx: 5, dy: 6, centerX: 10, centerY: 20 } } };
const stretch: Action = { type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { rotation: -0.4, scale: 1, scaleX: 1.7, scaleY: 0.35, dx: 0, dy: 1, centerX: -3, centerY: 4 } } };
const flip = (direction: 'horizontal' | 'vertical'): Action => ({ type: 'FLIP_LAYER', payload: { layerIndex: 0, direction, centerX: 7, centerY: -8 } });
const tiny: Action = { type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { rotation: 0, scale: 0.004, dx: 0, dy: 0, centerX: 0, centerY: 0 } } };

/** Points along the curves of a path, the closing side too. */
function along(d: string): Point[] {
	const on: Point[] = [];
	for (const { xy, kinds, closed } of readPath(d)) {
		let i = 2, x = xy[0], y = xy[1];
		const step = (k: number[]) => { for (let n = 0; n <= 60; n++) { const t = n / 60, u = 1 - t; on.push({ x: u * u * u * x + 3 * u * u * t * k[0] + 3 * u * t * t * k[2] + t * t * t * k[4], y: u * u * u * y + 3 * u * u * t * k[1] + 3 * u * t * t * k[3] + t * t * t * k[5] }); } x = k[4]; y = k[5]; };
		const side = (ex: number, ey: number) => step([x + (ex - x) / 3, y + (ey - y) / 3, x + (ex - x) * 2 / 3, y + (ey - y) * 2 / 3, ex, ey]);
		for (const k of kinds) { if (k) step(xy.slice(i, i + 6)); else side(xy[i], xy[i + 1]); i += k ? 6 : 2; }
		if (closed) side(xy[0], xy[1]);
	}
	return on;
}
/** How far the curves of `d` go from the line through the points of a shape, at most. */
const farthest = (d: string, line: readonly Point[]): number => Math.max(...along(d).map(({ x, y }) => {
	let best = Infinity;
	for (let i = 1; i < line.length; i++) {
		const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
		const t = l ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / l)) : 0;
		best = Math.min(best, Math.hypot(a.x + dx * t - x, a.y + dy * t - y));
	}
	return best;
}));

describe('what keeps them', () => {
	const was = bringIn(svg(`<path d="${O}"/>`));
	const all: [string, Action[]][] = [
		['moved', [move]], ['turned and scaled', [turn]], ['stretched after a turn', [turn, stretch]], ['mirrored', [flip('horizontal')]],
		['everything, many times over', Array.from({ length: 40 }, () => [move, turn, flip('vertical'), stretch, { type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { rotation: 0, scale: 1, scaleX: 0.6, scaleY: 2.2, dx: 0, dy: 0, centerX: 0, centerY: 0 } } } as Action]).flat()],
		['made tiny and large again', [tiny, { ...tiny, payload: { ...tiny.payload, transform: { ...tiny.payload.transform, scale: 250 } } } as Action]],
	];
	it.each(all)('%s: the same nodes, on the line that is painted', (_, actions) => {
		const now = run(was, ...actions), [d] = pathsOf(now), size = Math.max(...now.shapes[0].points.map(p => Math.hypot(p.x - now.shapes[0].points[0].x, p.y - now.shapes[0].points[0].y)));
		expect(nodesOf(d)).toEqual([4, 4]);
		expect(farthest(d!, now.shapes[0].points)).toBeLessThan(size * 0.004);
		// Kept by itself: nothing on the way wrote to it.
		expect(now.shapes[0].nodes).toBe(was.shapes[0].nodes);
	});
	it('duplicated, merged down, recoloured, undone and done again', () => {
		const twice = run(was, { type: 'DUPLICATE_LAYER', payload: 0 }, { ...move, payload: { ...move.payload, layerIndex: 1 } } as Action);
		expect(pathsOf(twice).map(nodesOf)).toEqual([[4, 4], [4, 4]]);
		const merged = run(twice, { type: 'MERGE_LAYER_DOWN' });
		expect(merged.totalLayers).toBe(1);
		expect(pathsOf(merged).map(nodesOf)).toEqual([[4, 4], [4, 4]]);
		expect(pathsOf(run(merged, { type: 'UNDO' }, { type: 'UNDO' }, { type: 'REDO' })).map(nodesOf)).toEqual([[4, 4], [4, 4]]);
		expect(nodesOf(nodesPath({ ...was.shapes[0], color: '#ff0000' }, 1, 0, 0))).toEqual([4, 4]);
	});
	it('several layers, where each comes in a little larger than the one in front', () => {
		const s = bringIn(svg(`<g><path d="${O}"/></g><g>${CIRCLE}</g><g>${PILL}</g>`));
		expect(pathsOf(s).map(nodesOf)).toEqual([[4, 4], [4], [8]]);
		s.shapes.forEach((x, i) => expect(farthest(pathsOf(s)[i]!, x.points)).toBeLessThan(0.3));
	});
	it('saved and opened, after having been turned', () => {
		const s = run(was, turn), file = JSON.parse(JSON.stringify(diorOf(s)));
		const opened = appReducer(base(), { type: 'LOAD_PROJECT', payload: file });
		expect(opened.shapes[0].nodes).toEqual(was.shapes[0].nodes);
		expect(pathsOf(opened)).toEqual(pathsOf(s));
	});
	it('asked for larger and somewhere else, as the SVG places it', () => {
		const [a] = readPath(nodesPath(was.shapes[0], 1, 0, 0)!), [b] = readPath(nodesPath(was.shapes[0], 2, 100, -50)!);
		a.xy.forEach((v, i) => expect(Math.abs(v * 2 + (i % 2 ? -50 : 100) - b.xy[i])).toBeLessThan(0.002));
	});
});

describe('what loses them, or never had them', () => {
	const shape = bringIn(svg(`<path d="${O}"/>`)).shapes[0];
	const bent = (points: Point[]) => nodesPath({ ...shape, points }, 1, 0, 0);
	it('any point out of its place, one less, or one more', () => {
		expect(nodesOf(bent(shape.points))).toEqual([4, 4]);
		for (let i = 0; i < shape.points.length; i++) expect(bent(shape.points.map((p, k) => (k === i ? { ...p, y: p.y + 0.02 } : p)))).toBeNull();
		expect(bent(shape.points.slice(0, -1))).toBeNull();
		expect(bent([...shape.points, shape.points[0]])).toBeNull();
	});
	it('a bend, however soft, is not a move', () => {
		expect(bent(shape.points.map(p => ({ x: p.x + p.y * p.y * 1e-6, y: p.y })))).toBeNull();
		expect(bent(shape.points.map(p => ({ x: p.x, y: 3 })))).toBeNull();
	});
	it('the path of another shape', () => {
		const other = bringIn(svg(CIRCLE)).shapes[0];
		expect(nodesPath({ ...shape, nodes: { ...shape.nodes!, d: other.nodes!.d } }, 1, 0, 0)).toBeNull();
		expect(nodesPath({ ...other, nodes: shape.nodes }, 1, 0, 0)).toBeNull();
	});
	it('an outline with thickness has none, and the fill it goes round keeps its own', () => {
		expect(pathsOf(bringIn(svg('<circle cx="50" cy="50" r="40" stroke="#f00" stroke-width="8"/>'))).map(nodesOf)).toEqual([[4], []]);
	});
	it('nor what a clip cuts, or overlaps under evenodd; inside its clip, it keeps them', () => {
		const clip = '<clipPath id="c"><circle cx="60" cy="60" r="50"/></clipPath>';
		expect(pathsOf(bringIn(svg(`${clip}<rect x="0" y="50" width="120" height="20" clip-path="url(#c)"/>`)))).toEqual([null]);
		expect(pathsOf(bringIn(svg(`${clip}<rect x="40" y="50" width="30" height="20" clip-path="url(#c)"/>`))).map(nodesOf)).toEqual([[4]]);
		expect(pathsOf(bringIn(svg('<path fill-rule="evenodd" d="M10 10h60v60h-60zM40 40h60v60h-60z"/>'))).every(d => d === null)).toBe(true);
	});
	it('a drawing from before, or drawn by hand', () => {
		const { nodes: _, ...old } = shape;
		expect(nodesPath(old, 1, 0, 0)).toBeNull();
	});
	it('a file that says something else about them: they go, and the shape stays', () => {
		const file = JSON.parse(JSON.stringify(diorOf(bringIn(svg(CIRCLE)))));
		const open = (nodes: unknown) => appReducer(base(), { type: 'LOAD_PROJECT', payload: { ...file, shapes: [{ ...file.shapes[0], nodes }] } }).shapes[0];
		for (const bad of [null, 7, 'M0 0', {}, { d: 5, at: [], sum: 0 }, { d: 'M0 0', at: [1, 2], sum: 1 }, { ...file.shapes[0].nodes, at: Array(9).fill(null) }]) {
			expect('nodes' in open(bad)).toBe(false);
			expect(open(bad).points).toEqual(file.shapes[0].points);
		}
		const { d, at, sum } = file.shapes[0].nodes;
		for (const odd of [{ d: d + '"/><script>', at, sum }, { d, at: [1e9, 0, 0, 1, 0, 0, 2, 0, 0], sum }, { d: d.replace('M', 'M1e999 '), at, sum }, { d: 'L1 1', at, sum }, { d: '', at, sum }]) {
			expect(nodesPath(open(odd), 1, 0, 0)).toBeNull();
		}
	});
	it('too many: the outlines with the most go without, and the rest keep theirs', () => {
		const n = Math.ceil(NODE_NUMBERS_ALWAYS / 6), step = Math.PI * 2 / n;
		const at = (i: number) => `${(60 + 40 * Math.cos(i * step)).toFixed(4)} ${(60 + 40 * Math.sin(i * step)).toFixed(4)}`;
		const trace = `<path d="M${at(0)}${Array.from({ length: n }, (_, i) => `C${at(i + 0.33)} ${at(i + 0.67)} ${at(i + 1)}`).join('')}Z"/>`;
		expect(pathsOf(bringIn(svg(trace + '<circle cx="60" cy="60" r="10" fill="red"/>'))).map(nodesOf)).toEqual([[], [4]]);
	});
});
