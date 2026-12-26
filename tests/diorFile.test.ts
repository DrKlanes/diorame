// What a .dior holds of each coordinate (utils/diorFile.ts, docs/peso-dior.md): short where it is only painted, longer where
// something else is worked out from it. Written once, in one place, and never in the drawing that is open.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appReducer } from '../src/components/strata/StrataContext';
import { DRAWING_WEIGHT } from '../src/constants/svgImport';
import { diorText } from '../src/utils/diorFile';
import { buildDiorData, isStillAsSaved } from '../src/utils/diorPayload';
import { DIOR_FORMAT_VERSION } from '../src/utils/projectMeta';
import { nodesPath } from '../src/utils/originalNodes';
import { inkSeedFor } from '../src/utils/strokeGenerators';
import { svgShapes } from '../src/utils/svgImport';
import { readSvg } from '../src/utils/svgRead';
import { base, blob, byId, diorOf, eraser, maxDiff, picture, richState, run, setThickness, stroke, type Action } from './helpers/fixtures';
import type { AppState, Point, Shape } from '../src/types/strataTypes';

const load = (json: unknown): AppState => appReducer(base(), { type: 'LOAD_PROJECT', payload: json as never });
const holding = (...shapes: Shape[]): AppState => ({ ...base(), shapes });
const written = (state: AppState): Shape[] => (diorOf(state) as { shapes: Shape[] }).shapes;
const dataOf = (state: AppState) => buildDiorData(state, state.projectName, { formatVersion: DIOR_FORMAT_VERSION, ...state.projectMeta, shapeCount: state.shapes.length, thumbnail: null });
const decimals = (points: Point[] | undefined, key: keyof Point = 'x') => Math.max(...points!.map(p => (String(p[key]).split('.')[1] ?? '').length));

/** A hand that goes slowly, over a small drawing: hundreds of samples a hair apart, each with all its decimals. */
const slowHand = (n = 400): Point[] => Array.from({ length: n }, (_, i) => ({
	x: 10 * Math.sin(i / 60) + 1 / 3, y: 7 * Math.cos(i / 45) - 1 / 7, pressure: 0.5 + Math.sin(i / 9) / 3,
}));

describe('what a .dior holds of a stroke', () => {
	it('its outline, its eraser and its pressure with three decimals; the line it is made again from, with six', () => {
		const [ink, rubber] = written(holding(stroke('a', 'ink', slowHand(), 20), { ...eraser('b'), points: slowHand(), eraserPolygon: slowHand() }));
		expect([decimals(ink.points), decimals(ink.originalPoints), decimals(ink.originalPoints, 'pressure')]).toEqual([3, 6, 3]);
		expect([decimals(rubber.points), decimals(rubber.points, 'pressure'), decimals(rubber.eraserPolygon)]).toEqual([3, 3, 3]);
	});

	it('nothing else changes: the same fields in the same order, and each point where it was to half a unit of the last decimal', () => {
		const state = richState(), was = JSON.parse(JSON.stringify(dataOf(state))), is = JSON.parse(diorText(dataOf(state)));
		const without = (d: { shapes: Shape[] }) => JSON.stringify({ ...d, shapes: d.shapes.map(s => ({ ...s, points: 0, ...(s.originalPoints && { originalPoints: 0 }), ...(s.eraserPolygon && { eraserPolygon: 0 }) })) });
		expect(without(is)).toBe(without(was));
		(is.shapes as Shape[]).forEach((s, i) => {
			expect(maxDiff(s.points, was.shapes[i].points)).toBeLessThan(0.00071);
			if (s.originalPoints) expect(maxDiff(s.originalPoints, was.shapes[i].originalPoints)).toBeLessThan(0.00000071);
		});
	});

	it('a point without pressure gets none, and one with something else keeps it', () => {
		const [s] = written(holding({ ...blob('a'), points: [{ x: 1 / 3, y: 2 / 3 }, { x: 1, y: 2, tilt: 1 / 3 } as Point] }));
		expect(s.points).toEqual([{ x: 0.333, y: 0.667 }, { x: 1, y: 2, tilt: 1 / 3 }]);
	});

	it('a text and a picture go as they are', () => {
		const text = { ...blob('t'), type: 'text' as const, text: 'Hola', points: [{ x: 1 / 3, y: 2 / 3 }] }, image = picture('i', 'pic', 1 / 3, 2 / 3);
		expect(written(holding(text, image)).map(s => s.points)).toEqual([text.points, image.points]);
	});

	it('ten times saved and opened, no point goes on moving', () => {
		const state = run(richState(), { type: 'ADD_SHAPE', payload: stroke('slow', 'ink', slowHand(), 20, 1) });
		const first = written(state);
		let file: unknown = diorOf(state);
		for (let i = 0; i < 10; i++) file = diorOf(load(file));
		expect((file as { shapes: Shape[] }).shapes).toEqual(first);
	});
});

describe('the drawing that is open', () => {
	it('is not touched, and does not come out as changed', () => {
		const state = holding(stroke('a', 'ink', slowHand(), 20), { ...eraser('b'), points: slowHand() }), was = structuredClone(state.shapes), data = dataOf(state);
		diorText(data);
		expect(state.shapes).toEqual(was);
		expect(data.shapes).toBe(state.shapes);
		expect(isStillAsSaved(data, state)).toBe(true);
		expect(appReducer({ ...state, isDirty: true }, { type: 'PROJECT_SAVED', payload: state.projectMeta, saved: data }).isDirty).toBe(false);
	});
});

describe('a stroke opened again takes another thickness', () => {
	const THICK = [6, 12, 20, 45, 70];
	const thicker = (state: AppState, t: number) => byId(run(state, ...setThickness(t)), 'a').points;

	it.each(['ink', 'tapered', 'uniform'] as const)('%s: the one it would have taken without having been saved', mode => {
		const state = holding(stroke('a', mode, slowHand(), 14)), opened = load(diorOf(state));
		for (const t of THICK) expect(maxDiff(thicker(opened, t), thicker(state, t))).toBeLessThan(0.01);
	});

	it('with three decimals on its line it would not: that is why it has six', () => {
		const three = slowHand().map(p => ({ ...p, x: Math.round(p.x * 1000) / 1000, y: Math.round(p.y * 1000) / 1000 }));
		const seed = { inkSeed: inkSeedFor(slowHand()) };
		expect(maxDiff(thicker(holding(stroke('a', 'ink', three, 14, 0, seed)), 20), thicker(holding(stroke('a', 'ink', slowHand(), 14, 0, seed)), 20))).toBeGreaterThan(0.04);
	});

	it('an older Ink stroke, without a seed, keeps its pattern: the file carries the seed of its line before it was rounded', () => {
		// A hair under the half cent: rounded, it falls on the other side and the seed is another one.
		const spine = slowHand().map((p, i) => (i ? p : { ...p, x: 0.0049999999, y: 0 })), old = stroke('a', 'ink', spine, 14);
		const [s] = written(holding(old));
		expect(old).not.toHaveProperty('inkSeed');
		expect(inkSeedFor(s.originalPoints!)).not.toBe(inkSeedFor(spine));
		expect(s.inkSeed).toBe(inkSeedFor(spine));
		for (const t of THICK) expect(maxDiff(thicker(load(diorOf(holding(old))), t), thicker(holding(old), t))).toBeLessThan(0.01);
	});

	it('one that is not Ink gets no seed', () => {
		for (const mode of ['tapered', 'uniform'] as const) expect(written(holding(stroke('a', mode, slowHand(), 14)))[0]).not.toHaveProperty('inkSeed');
	});
});

describe('an imported vector, saved and opened, keeps its nodes', () => {
	const file = readSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="M60,8c28.7,0,52,23.3,52,52s-23.3,52-52,52S8,88.7,8,60,31.3,8,60,8ZM60,40c-11,0-20,9-20,20s9,20,20,20,20-9,20-20-9-20-20-20Z"/><circle cx="50" cy="50" r="40"/></svg>', { side: 600, budget: DRAWING_WEIGHT, most: 10 });
	if (file.kind !== 'ok') throw new Error(file.kind);
	const logo = run(base(), { type: 'ADD_SHAPE_LAYERS', payload: svgShapes(file.layers, 13.37, -4.2) });
	const by = (scale: number, rotation = 0, more = {}): Action => ({ type: 'TRANSFORM_LAYER', payload: { layerIndex: 0, transform: { rotation, scale, dx: 5.4321, dy: -1.2345, centerX: 10, centerY: 20, ...more } } });
	const numbers = (d: string) => d.match(/-?[\d.]+/g)!.map(Number);
	it.each<[string, Action[]]>([
		['as it came', []],
		['moved', [{ type: 'MOVE_LAYER', payload: { layerIndex: 0, deltaX: 12.3456789, deltaY: -98.7654321 } }]],
		['turned', [by(1, 0.7)]],
		['larger', [by(3.7, -0.2)]],
		['stretched', [by(1, -0.4, { scaleX: 1.7, scaleY: 0.35 })]],
		['mirrored', [{ type: 'FLIP_LAYER', payload: { layerIndex: 0, direction: 'horizontal', centerX: 7.7777, centerY: 0 } }]],
		['a tenth of its size', [by(0.1, 0.3)]],
		['a hundredth of its size', [by(0.01, 0.3)]],
	])('%s', (_, actions) => {
		const state = run(logo, ...actions), opened = load(diorOf(load(diorOf(state))));
		expect(opened.shapes.length).toBeGreaterThan(0);
		opened.shapes.forEach((s, i) => {
			const was = nodesPath(state.shapes[i], 1, 0, 0)!, is = nodesPath(s, 1, 0, 0);
			expect(is).not.toBeNull();
			expect(is!.replace(/-?[\d.]+/g, '#')).toBe(was.replace(/-?[\d.]+/g, '#'));
			const a = numbers(is!);
			numbers(was).forEach((v, k) => expect(Math.abs(v - a[k])).toBeLessThan(0.0021));
		});
	});
});

describe('one place', () => {
	const src = join(__dirname, '..', 'src');
	const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).map(f => f.replace(/\\/g, '/')).filter(f => /\.tsx?$/.test(f));
	const having = (what: RegExp) => files.filter(f => what.test(readFileSync(join(src, f), 'utf8'))).sort();
	it('only utils/diorFile.ts turns a project into a .dior', () => {
		expect(having(/\bDIOR_MIME\b/)).toEqual(['utils/diorFile.ts', 'utils/projectMeta.ts']);
		// Whoever puts one together hands it over to be written.
		const makers = having(/\bbuildDiorData\(/).filter(f => f !== 'utils/diorPayload.ts');
		expect(makers).toEqual(['hooks/useSaveLoad.ts', 'hooks/useSuperRisoExport.ts']);
		for (const f of makers) {
			const text = readFileSync(join(src, f), 'utf8');
			expect(text).toMatch(/\bdiorBlob\(/);
			expect(text).not.toMatch(/JSON\.stringify|new Blob/);
		}
	});
	it('and what «Enviar al móvil» packs is written there too', () => {
		const text = readFileSync(join(src, 'utils/sendDior.ts'), 'utf8');
		expect(text).toMatch(/\bdiorText\(/);
		expect(text).not.toMatch(/JSON\.stringify/);
	});
});
