// QuickShape with the eraser: a closed outline held still cuts a clean window. What the eraser reads apart from Blob
// (rubbing round and round is not a shape), and what its shapes carry. The gestures themselves are scripted in
// helpers/handlerScenarios.ts («quickshape/eraser/…»).
import { describe, it, expect } from 'vitest';
import { recognizeQuickShape, perfectQuickShape, type RecognizeOptions } from '../src/utils/quickShape';
import { quickShapeStroke } from '../src/components/strata/canvas/quickShapeGesture';
import { buildStrokeShapes } from '../src/components/strata/canvas/commitStroke';
import { initialState } from '../src/constants/initialState';
import { sample, rotate, rectPath, ellipsePath, kind, type P } from './helpers/quickShapeStrokes';
import { base, run } from './helpers/fixtures';
import type { AppState } from '../src/types/strataTypes';

const load = (payload: object) => run(initialState, { type: 'LOAD_PROJECT', payload: payload as never });
const BLOB = { pxPerWorld: 1, closedOnly: true };
const ERASER: RecognizeOptions = { ...BLOB, singleLoop: true };
const SEEDS = [1, 2, 3, 5, 7, 11, 13, 17];
const kinds = (path: P[], o = ERASER, noise = 1.5) => [...new Set(SEEDS.map(seed => kind(recognizeQuickShape(sample(path, { noise, seed }), o))))];

describe('QuickShape · goma: qué se lee como forma', () => {
	it.each([1, 1.1, 1.2, 1.3])('una elipse de %s vueltas se recorta igual que con Blob', turns => {
		expect(kinds(ellipsePath(110, 70, 0, 0, turns))).toEqual(['ellipse']);
		expect(kinds(ellipsePath(110, 70, 0, 0, turns), BLOB)).toEqual(['ellipse']);
	});
	it.each([0, 20, 45])('un rectángulo girado %s°, también pasándose del principio', turn => {
		for (const overshoot of [0, 40, 100]) expect(kinds(rotate(rectPath(240, 140, 0, 0, overshoot), turn))).toEqual(['rect']);
	});
	it.each([1.6, 2, 3, 5.5])('dar %s vueltas en el mismo sitio es frotar: se queda como se borró', turns => {
		expect(kinds(ellipsePath(90, 80, 0, 0, turns))).toEqual([null]);
		expect(kinds(ellipsePath(140, 40, 0, 0, turns))).toEqual([null]);
	});
	it('frotar de lado a lado, en zigzag o sobre la misma línea, tampoco', () => {
		const zigzag = (step: number) => Array.from({ length: 9 }, (_, i) => ({ x: i % 2 ? 180 : 0, y: i * step }));
		for (const step of [0.5, 4, 12, 30]) expect(kinds(zigzag(step))).toEqual([null]);
	});
});

describe('QuickShape · goma: la forma que se guarda', () => {
	const state: AppState = { ...base('ink', 20), tool: 'eraser' };
	const hand = sample(ellipsePath(110, 60), { noise: 1 });
	const snapped = recognizeQuickShape(hand, ERASER)!;
	const shapes = (perfect: boolean, s: AppState = state) => {
		const { shapeOriginal, shapeMirrored } = buildStrokeShapes(quickShapeStroke(perfect ? perfectQuickShape(snapped) : snapped, hand, s, 0), s, 0);
		return shapeMirrored ? [shapeOriginal, shapeMirrored] : [shapeOriginal];
	};
	const width = (points: P[]) => Math.max(...points.map(q => q.x)) - Math.min(...points.map(q => q.x));

	it('es una pasada de goma normal: contorno limpio, sin línea que regenerar', () => {
		const [s] = shapes(false);
		expect(s.isEraser).toBe(true);
		expect(s.originalPoints).toBeUndefined();
		const off = s.points.map(q => Math.abs(Math.hypot(q.x / 110, q.y / 60) - 1));
		expect(Math.max(...off)).toBeLessThan(0.05);
	});
	it('el toque que la hace perfecta cambia el contorno y el polígono que usa el SVG, y deshacer devuelve los dos', () => {
		const symmetric = { ...state, isSymmetryEnabled: true };
		const free = shapes(false, symmetric);
		const perfect = shapes(true, symmetric).map((s, i) => ({ ...s, id: free[i].id }));
		const cut = run(symmetric, { type: 'ADD_QUICKSHAPE', payload: { hand: free.map(s => ({ ...s, id: `${s.id}-hand` })), shape: free } });
		const round = run(cut, { type: 'PERFECT_QUICKSHAPE', payload: perfect });
		round.shapes.forEach((s, i) => {
			expect(s.eraserPolygon).toEqual(perfect[i].eraserPolygon);
			expect(width(s.points)).toBeCloseTo(170, -1);
		});
		expect(run(round, { type: 'UNDO' }).shapes.map(s => s.eraserPolygon)).toEqual(free.map(s => s.eraserPolygon));
	});
});

describe('Ink, el modo de línea de un dibujo nuevo', () => {
	it('un dibujo nuevo abre en Ink', () => expect(initialState.brushMode).toBe('ink'));
	it('un archivo sin modo guardado sigue abriendo en Fluido, y su capa también', () => {
		const old = load({ shapes: [], totalLayers: 2 });
		expect(old.brushMode).toBe('tapered');
		expect(run(old, { type: 'SET_CURRENT_LAYER', payload: 1 }).brushMode).toBe('tapered');
	});
	it.each(['tapered', 'uniform', 'ink'] as const)('un archivo guardado en %s abre en %s', mode => {
		expect(load({ shapes: [], brushMode: mode, currentBrushThickness: 25 }).brushMode).toBe(mode);
	});
});
