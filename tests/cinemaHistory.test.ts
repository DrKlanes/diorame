// Undo and redo in CINEMA («Espacio», the final placement of the window): there the arrows and Ctrl+Z cross only what
// is seen and made there, a layer placed in depth and CINEMA's own Formato frame, and a step crossed never moves the
// camera. `press` is what the top bar and the keyboard do: ask canUndo / canRedo, then the REAL reducer. In DRAW
// nothing changes: history.characterization.test.ts.
import { describe, it, expect } from 'vitest';
import { richState, run, type Action } from './helpers/fixtures';
import { canUndo, canRedo } from '../src/state/history';
import type { AppState, DrawFormat } from '../src/types/strataTypes';

const move = (layerIndex: number, position: number): Action[] => [{ type: 'SET_LAYER_POSITION', payload: { layerIndex, position } }, { type: 'COMMIT_LAYER_POSITIONS' }];
type Press = 'UNDO' | 'REDO';
const UNDO: Press = 'UNDO', REDO: Press = 'REDO';
const press = (s: AppState, ...keys: Press[]): AppState => keys.reduce((at, k) => ((k === 'UNDO' ? canUndo(at) : canRedo(at)) ? run(at, { type: k }) : at), s);
const mode = (m: AppState['mode']): Action => ({ type: 'SET_MODE', payload: m });
const cinema = (s: AppState): AppState => run(s, mode('cinematic'), { type: 'UPDATE_CAMERA', payload: { x: 0, y: 0, z: 500 } });
const frame = (x: number): DrawFormat => ({ type: '4:3', orientation: 'landscape', rect: { x, y: 0, w: 400, h: 300 } });
const framed = (before: DrawFormat | null, after: DrawFormat): Action[] => [{ type: 'SET_FORMAT', payload: after }, { type: 'COMMIT_FORMAT_EDIT', payload: { before, after } }];

describe('deshacer y rehacer en CINE', () => {
	it('una capa colocada en CINE se deshace y se rehace allí', () => {
		const s = cinema(richState(1));
		const placed = run(s, ...move(2, 6));
		expect(placed.layerPositions).toEqual([0, 1, 6]);
		expect(canUndo(placed)).toBe(true);
		const undone = press(placed, UNDO);
		expect(undone.layerPositions).toBeNull();
		expect(canRedo(undone)).toBe(true);
		expect(press(undone, REDO).layerPositions).toEqual([0, 1, 6]);
	});

	it('una capa colocada en DIBUJAR también se cruza desde CINE: allí se ve', () => {
		const placed = cinema(run(richState(1), ...move(1, 4)));
		expect(canUndo(placed)).toBe(true);
		expect(press(placed, UNDO).layerPositions).toBeNull();
	});

	it('si el paso siguiente es otra cosa (un trazo, una capa borrada), no se cruza y nada cambia', () => {
		const s = cinema(richState(1));
		expect(s.historyIndex).toBeGreaterThan(0);
		expect(canUndo(s)).toBe(false);
		expect(press(s, UNDO)).toBe(s);

		const deleted = cinema(run(richState(1), { type: 'DELETE_CURRENT_LAYER' }));
		expect(canUndo(deleted)).toBe(false);
		expect(press(deleted, UNDO)).toBe(deleted);
	});

	it('tras deshacer las colocaciones, la flecha se apaga en el primer paso que es otra cosa', () => {
		const s = cinema(richState(1));
		const twice = run(s, ...move(2, 6), ...move(1, 3));
		const back = press(twice, UNDO, UNDO);
		expect(back.layerPositions).toBeNull();
		expect(back.historyIndex).toBe(s.historyIndex);
		expect(canUndo(back)).toBe(false);
		expect(press(back, UNDO)).toBe(back);
		expect(canRedo(back)).toBe(true);
	});

	it('rehacer tampoco cruza otra cosa: un trazo deshecho en DIBUJAR no vuelve desde CINE', () => {
		const drawn = richState(1);
		const undoneInDraw = press(drawn, UNDO);
		expect(undoneInDraw.shapes).not.toBe(drawn.shapes);
		const s = cinema(undoneInDraw);
		expect(canRedo(s)).toBe(false);
		expect(press(s, REDO)).toBe(s);
	});

	it('el marco de Formato de CINE se cruza; el de DIBUJAR, que allí no se ve, no', () => {
		const inCinema = run(cinema(richState(1)), ...framed(null, frame(10)));
		expect(canUndo(inCinema)).toBe(true);
		expect(press(inCinema, UNDO).format).toBeNull();

		const inDraw = cinema(run(richState(1), ...framed(null, frame(10))));
		expect(canUndo(inDraw)).toBe(false);
		expect(press(inDraw, UNDO)).toBe(inDraw);
	});

	it('deshacer en CINE no mueve la cámara ni la capa activa', () => {
		const s = cinema(richState(1));
		const placed = run(s, ...move(2, 6));
		const undone = press(placed, UNDO);
		expect(undone.camera).toBe(placed.camera);
		expect(undone.camera).toEqual({ ...s.camera, x: 0, y: 0, z: 500 });
		expect(undone.currentLayerIndex).toBe(placed.currentLayerIndex);
		const redone = press(undone, REDO);
		expect(redone.camera).toBe(placed.camera);
	});

	it('en DIBUJAR todo se cruza, como siempre', () => {
		const s = richState(1);
		expect(canUndo(s)).toBe(true);
		const undone = press(s, UNDO);
		expect(undone.historyIndex).toBe(s.historyIndex - 1);
		expect(canRedo(undone)).toBe(true);
	});

	it('[autocomprobación] el mismo trazo que CINE no cruza, DIBUJAR sí lo cruza', () => {
		const s = richState(1);
		expect(press(cinema(s), UNDO).historyIndex).toBe(s.historyIndex);
		expect(press(s, UNDO).historyIndex).toBe(s.historyIndex - 1);
	});
});

describe('elegir capa en CINE («Espacio»)', () => {
	it('no mueve la cámara: es la del preset, y elegir una capa solo cambia sobre cuál se trabaja', () => {
		const s = cinema(richState(1));
		const chosen = run(s, { type: 'SET_CURRENT_LAYER', payload: 0 });
		expect(chosen.currentLayerIndex).toBe(0);
		expect(chosen.camera).toEqual(s.camera);
	});

	it('en DIBUJAR sigue llevando la cámara a esa capa', () => {
		const s = run(richState(1), { type: 'SET_CURRENT_LAYER', payload: 2 });
		expect(s.camera.z).toBe(-300);
	});
});
