/// <reference types="node" />
// Smoke test: every one of the reducer's actions runs on a state with real content without
// throwing, and leaves a state that still looks like one. It asserts no behaviour: that is
// what the characterization files are for.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CATALOGUE } from './helpers/actions';
import { richState, run } from './helpers/fixtures';
import type { AppState } from '../src/types/strataTypes';

/** The action names the reducer handles, read from wherever `appReducer` lives (it will move in the refactor). */
const reducerCases = (): string[] => {
	const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
		e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);
	const src = walk(join(__dirname, '..', 'src')).map(f => readFileSync(f, 'utf8')).find(t => /export function appReducer\(/.test(t));
	if (!src) throw new Error('appReducer not found under src/');
	return [...new Set([...src.matchAll(/^\s*case '([A-Z][A-Z0-9_]*)'/gm)].map(m => m[1]))].sort();
};

const looksLikeAState = (s: AppState) => {
	expect(Array.isArray(s.shapes)).toBe(true);
	expect(s.totalLayers).toBeGreaterThanOrEqual(1);
	expect(s.currentLayerIndex).toBeGreaterThanOrEqual(0);
	expect(s.currentLayerIndex).toBeLessThan(s.totalLayers);
	expect(s.history.length).toBeGreaterThanOrEqual(1);
	expect(s.historyIndex).toBeGreaterThanOrEqual(0);
	expect(s.historyIndex).toBeLessThan(s.history.length);
	expect(Number.isFinite(s.currentBrushThickness)).toBe(true);
	for (const shape of s.shapes) for (const p of shape.points) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
};

describe('reducer · humo', () => {
	beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-15T12:00:00.000Z')); });
	afterEach(() => { vi.useRealTimers(); });

	it('el catálogo cubre exactamente las acciones del reducer (126 con SET_LAYER_SOLO, «Solo esta capa»; 125 con ARRANGE_LAYERS, varias capas a la vez en Espacio; 124 con TOGGLE_DRAW_UNDER, «Bajo la línea»; 123 con TAKE_ELEMENTS, COMMIT_TAKEN_ELEMENTS y GIVE_BACK_ELEMENTS, el Borrador por elementos; 120 con LOAD_COLOR, el color que coge el cuentagotas; 119 con SET_ERASER, cómo borra el Borrador de la interfaz nueva; 118 con HELP_RESTORE, el dibujo de antes de la ayuda; 117 con SET_PALETTE_GRADIENT_LIGHT y SET_PALETTE_GRADIENT_SPREAD, la luz del degradado; 115 con SET_SYMMETRY_AXIS, el eje que se mueve en la interfaz nueva; 114 con CHANGE_INK, el color arrastrado de la interfaz nueva; 113 desde el Suavizado del Pincel: TOGGLE_BRUSH_SMOOTHING; 112 desde v3.39.0: PASTE_LAYER, que desde v3.40.0 es PASTE_LAYERS; 111 desde v3.38.0: ADD_SHAPE_LAYERS; 110 desde v3.33.1: SET_GATE_VIEW; 109 desde «Espacio»: las cuatro de la posición de una capa; 105 desde v3.31.72)', () => {
		const cases = reducerCases();
		const covered = [...new Set(CATALOGUE.map(e => e.action.type))].sort();
		expect(covered).toEqual(cases);
		expect(cases).toHaveLength(126);
	});

	it.each(CATALOGUE.map(e => [e.label, e] as const))('%s corre sobre un estado con contenido', (_label, entry) => {
		const before = run(richState(1), ...(entry.setup ?? []));
		const after = run(before, entry.action);
		looksLikeAState(after);
	});

	it('las 89 encadenadas, una tras otra, no lanzan', () => {
		let s = richState(1);
		for (const entry of CATALOGUE) s = run(s, ...(entry.setup ?? []), entry.action);
		looksLikeAState(s);
	});

	it('una acción desconocida devuelve el mismo estado', () => {
		const s = richState(1);
		expect(run(s, { type: 'NO_EXISTE' } as never)).toBe(s);
	});
});
