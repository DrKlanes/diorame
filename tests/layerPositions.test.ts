// «Espacio»: the depth position of each layer, through the REAL reducer (docs/espacio.md, contract 3 and 4).
// The pure rules are in layerDepth.test.ts; here: undo, «unsaved», what the layer operations do with and without a
// moved layer, and the file.
import { describe, it, expect } from 'vitest';
import { richState, run, diorOf, layerOf, byId, type Action } from './helpers/fixtures';
import { appReducer, initialState } from '../src/components/strata/StrataContext';
import { buildAutosaveData, isStillAsSaved, buildDiorFields } from '../src/utils/diorPayload';
import { depthPositions } from '../src/utils/layerDepth';
import type { AppState } from '../src/types/strataTypes';

const move = (layerIndex: number, position: number): Action => ({ type: 'SET_LAYER_POSITION', payload: { layerIndex, position } });
const COMMIT: Action = { type: 'COMMIT_LAYER_POSITIONS' };
/** A whole drag: the pointer passes through `via` and lets go on `to`. */
const drag = (layerIndex: number, to: number, via: number[] = []): Action[] => [...via.map(p => move(layerIndex, p)), move(layerIndex, to), COMMIT];
const saved = (s: AppState): AppState => ({ ...s, isDirty: false });
const load = (file: Record<string, unknown>): AppState => appReducer(initialState, { type: 'LOAD_PROJECT', payload: file } as Action);
/** The layer each shape id is on. */
const where = (s: AppState): Record<string, number> => Object.fromEntries(s.shapes.map(x => [x.id, layerOf(x)]));

describe('«Espacio» · colocar una capa', () => {
	it('nadie ha movido nada: no hay posiciones, ni en el estado ni en el historial', () => {
		const s = richState(1);
		expect(s.layerPositions).toBeNull();
		expect(s.history.every(h => !('layerPositions' in h))).toBe(true);
	});

	it('un arrastre es UN paso de deshacer, pase por donde pase', () => {
		const s = saved(richState(1));
		const after = run(s, ...drag(2, 6.5, [3, 4.2, 7, 8.8]));
		expect(after.layerPositions).toEqual([0, 1, 6.5]);
		expect(after.history.length).toBe(s.history.length + 1);
		expect(after.historyIndex).toBe(s.historyIndex + 1);
	});

	it('mientras dura el arrastre no hay paso, y ya está «sin guardar»', () => {
		const s = saved(richState(1));
		const during = run(s, move(2, 3), move(2, 4.2));
		expect(during.layerPositions).toEqual([0, 1, 4.2]);
		expect(during.history.length).toBe(s.history.length);
		expect(during.isDirty).toBe(true);
	});

	it('un arrastre que acaba donde empezó no deja paso', () => {
		const s = richState(1);
		const after = run(s, move(2, 5), move(2, 2), COMMIT);
		expect(after.layerPositions).toBeNull();
		expect(after.history.length).toBe(s.history.length);
	});

	it('deshacer y rehacer devuelven las posiciones', () => {
		const s = richState(1);
		const a = run(s, ...drag(2, 6.5));
		const b = run(a, ...drag(1, 3.25));
		expect(b.layerPositions).toEqual([0, 3.25, 6.5]);
		const u1 = run(b, { type: 'UNDO' });
		expect(u1.layerPositions).toEqual([0, 1, 6.5]);
		const u2 = run(u1, { type: 'UNDO' });
		expect(u2.layerPositions).toBeNull();
		const r = run(u2, { type: 'REDO' }, { type: 'REDO' });
		expect(r.layerPositions).toEqual([0, 3.25, 6.5]);
	});

	it('deshacer un trazo posterior no toca las posiciones', () => {
		const a = run(richState(1), ...drag(2, 6.5));
		const withStroke = run(a, { type: 'ADD_SHAPE', payload: { ...byId(a, 'l1-a'), id: 'nuevo' } });
		expect(run(withStroke, { type: 'UNDO' }).layerPositions).toEqual([0, 1, 6.5]);
	});

	it('las capas no se cruzan: una vecina la para a 0,1', () => {
		const s = run(richState(1), ...drag(2, 6.5));
		expect(run(s, ...drag(1, 9)).layerPositions).toEqual([0, 6.4, 6.5]);
		expect(run(s, ...drag(1, -4)).layerPositions).toEqual([0, 0.1, 6.5]);
		expect(run(s, ...drag(2, 0)).layerPositions).toEqual([0, 1, 1.1]);
		expect(run(s, ...drag(2, 40)).layerPositions).toEqual([0, 1, 9]);
	});

	it('el doble toque la devuelve a su sitio, o lo más cerca que dejen las vecinas, en un paso', () => {
		const s = run(richState(1), ...drag(2, 6.5), ...drag(1, 5));
		const back = run(s, { type: 'RESET_LAYER_POSITION', payload: 1 });
		expect(back.layerPositions).toEqual([0, 1, 6.5]);
		expect(back.history.length).toBe(s.history.length + 1);
		// La 2 quiere volver al 2, pero la 1 está en el 5: se queda a 0,1 de ella.
		expect(run(s, { type: 'RESET_LAYER_POSITION', payload: 2 }).layerPositions).toEqual([0, 5, 5.1]);
		// Una capa que ya está en su sitio: nada cambia, ningún paso.
		const still = run(back, { type: 'RESET_LAYER_POSITION', payload: 1 });
		expect(still.history.length).toBe(back.history.length);
	});

	it('«Repartir» las devuelve todas en un paso, y se deshace', () => {
		const s = run(richState(1), ...drag(2, 6.5), ...drag(1, 5));
		const all = run(s, { type: 'RESET_LAYER_POSITIONS' });
		expect(all.layerPositions).toBeNull();
		expect(all.history.length).toBe(s.history.length + 1);
		expect(run(all, { type: 'UNDO' }).layerPositions).toEqual([0, 5, 6.5]);
		// Sin ninguna movida no hay nada que repartir: ningún paso.
		expect(run(all, { type: 'RESET_LAYER_POSITIONS' }).history.length).toBe(all.history.length);
	});

	it('colocar marca el dibujo como «sin guardar», y deja de estar como se guardó', () => {
		const s = saved(richState(1));
		const fields = buildDiorFields(s, s.projectName);
		const after = run(s, ...drag(2, 6.5));
		expect(after.isDirty).toBe(true);
		expect(isStillAsSaved(fields, s)).toBe(true);
		expect(isStillAsSaved(fields, after)).toBe(false);
		expect(run(saved(after), { type: 'RESET_LAYER_POSITIONS' }).isDirty).toBe(true);
		expect(run(saved(after), { type: 'RESET_LAYER_POSITION', payload: 2 }).isDirty).toBe(true);
	});

	it('con la animación puesta los fotogramas conservan su posición; en plano, el 3D no la lee', () => {
		const s = { ...run(richState(1), ...drag(2, 6.5), { type: 'TOGGLE_ANIMATION_MODE' }), mode: 'cinematic' as const, cinematicType: 'arc' as const };
		expect(depthPositions(s)).toEqual([0, 1, 6.5]);
		const flat = run(s, { type: 'TOGGLE_ANIMATION_FLAT_Z' });
		expect(depthPositions(flat)).toBeNull();
		expect(flat.layerPositions).toEqual([0, 1, 6.5]);
		// Reproducir no mueve ninguna, y colocar un fotograma mientras se reproduce es un paso de deshacer.
		const playing = run(s, { type: 'SET_ANIMATION_PLAYING', payload: true }, { type: 'ADVANCE_ANIMATION_FRAME' }, ...drag(2, 8), { type: 'ADVANCE_ANIMATION_FRAME' });
		expect(playing.layerPositions).toEqual([0, 1, 8]);
		expect(playing.historyIndex).toBe(s.historyIndex + 1);
		expect(run(playing, { type: 'UNDO' }).layerPositions).toEqual([0, 1, 6.5]);
	});

	it('en Cine, pasar de fotograma o elegirlo no mueve la cámara del preset; en Dibujar sí', () => {
		const s = { ...run(richState(1), { type: 'TOGGLE_ANIMATION_MODE' }), mode: 'cinematic' as const, camera: { x: 0, y: 0, z: 500, rotation: 0 } };
		const next = run(s, { type: 'STEP_ANIMATION_FRAME', payload: 1 });
		expect(next.currentLayerIndex).not.toBe(s.currentLayerIndex);
		expect(next.camera).toEqual(s.camera);
		expect(run({ ...s, mode: 'drawing' as const }, { type: 'STEP_ANIMATION_FRAME', payload: 1 }).camera.z).toBe(next.currentLayerIndex * -150);
	});

	it('limpiar el lienzo las quita', () => {
		const s = run(richState(1), ...drag(2, 6.5));
		expect(run(s, { type: 'CLEAR_CANVAS' }).layerPositions).toBeNull();
	});
});

describe('«Espacio» · sin ninguna capa movida, las operaciones de capas hacen lo de siempre', () => {
	const ops: [string, Action[]][] = [
		['añadir', [{ type: 'ADD_LAYER' }]],
		['siguiente capa desde la última', [{ type: 'SET_CURRENT_LAYER', payload: 2 }, { type: 'NEXT_LAYER' }]],
		['duplicar', [{ type: 'DUPLICATE_LAYER', payload: 1 }]],
		['borrar', [{ type: 'DELETE_CURRENT_LAYER' }]],
		['reordenar', [{ type: 'REORDER_LAYERS', payload: { fromIndex: 0, toIndex: 2 } }]],
		['mover a', [{ type: 'MOVE_LAYER_TO', payload: { fromIndex: 2, toIndex: 0 } }]],
		['acoplar abajo', [{ type: 'MERGE_LAYER_DOWN' }]],
	];
	it.each(ops)('%s: ni posiciones en el estado, ni en el paso de deshacer, ni en el archivo', (_name, actions) => {
		const after = run(richState(1), ...actions);
		expect(after.layerPositions).toBeNull();
		expect(after.history.every(h => !('layerPositions' in h))).toBe(true);
		expect('layerPositions' in diorOf(after)).toBe(false);
	});
});

describe('«Espacio» · con alguna capa movida', () => {
	// Capas 0, 1 y 2 en 0, 3 y 7.
	const placed = (layer = 1): AppState => run(richState(layer), ...drag(2, 7), ...drag(1, 3));

	it('añadir: la nueva va entre la activa y la siguiente', () => {
		const after = run(placed(1), { type: 'ADD_LAYER' });
		expect(after.totalLayers).toBe(4);
		expect(after.currentLayerIndex).toBe(2);
		expect(after.layerPositions).toEqual([0, 3, 5, 7]);
	});

	it('añadir desde la última: un paso por delante', () => {
		expect(run(placed(2), { type: 'ADD_LAYER' }).layerPositions).toEqual([0, 3, 7, 8]);
		expect(run(placed(2), { type: 'NEXT_LAYER' }).layerPositions).toEqual([0, 3, 7, 8]);
	});

	it('añadir desde la última sin sitio delante: va al frente y las de detrás se apartan lo justo', () => {
		const front = run(richState(2), ...drag(2, 9), ...drag(1, 8.95));
		expect(front.layerPositions).toEqual([0, 8.9, 9]);
		expect(run(front, { type: 'ADD_LAYER' }).layerPositions).toEqual([0, 8.8, 8.9, 9]);
	});

	it('añadir entre dos capas pegadas: se abre el hueco mínimo hacia delante', () => {
		const tight = run(richState(1), ...drag(2, 1.1));
		expect(run(tight, { type: 'ADD_LAYER' }).layerPositions).toEqual([0, 1, 1.1, 1.2]);
	});

	it('duplicar: la copia va entre su original y la siguiente, o un paso por delante si es la última', () => {
		expect(run(placed(1), { type: 'DUPLICATE_LAYER', payload: 0 }).layerPositions).toEqual([0, 1.5, 3, 7]);
		expect(run(placed(1), { type: 'DUPLICATE_LAYER', payload: 2 }).layerPositions).toEqual([0, 3, 7, 8]);
	});

	it('borrar: las demás no se mueven', () => {
		const after = run(placed(1), { type: 'DELETE_CURRENT_LAYER' });
		expect(after.totalLayers).toBe(2);
		expect(after.layerPositions).toEqual([0, 7]);
		expect(where(after)['l2-a']).toBe(1);
	});

	it('borrar la única movida: vuelve a no haber posiciones', () => {
		const one = run(richState(2), ...drag(2, 7));
		expect(run(one, { type: 'DELETE_CURRENT_LAYER' }).layerPositions).toBeNull();
	});

	it('reordenar: el contenido cambia de puesto y las posiciones se quedan', () => {
		const s = placed(1);
		const after = run(s, { type: 'REORDER_LAYERS', payload: { fromIndex: 0, toIndex: 2 } });
		expect(after.layerPositions).toEqual([0, 3, 7]);
		expect(where(after)).not.toEqual(where(s));
		const moved = run(s, { type: 'MOVE_LAYER_TO', payload: { fromIndex: 2, toIndex: 0 } });
		expect(moved.layerPositions).toEqual([0, 3, 7]);
		expect(where(moved)['l2-a']).toBe(0);
	});

	it('acoplar abajo: lo acoplado queda en la posición de la de abajo', () => {
		const after = run(placed(2), { type: 'MERGE_LAYER_DOWN' });
		expect(after.totalLayers).toBe(2);
		expect(after.layerPositions).toEqual([0, 3]);
		expect(where(after)['l2-a']).toBe(1);
		// La 1 sobre la 0: queda en el 0, y la 2 sigue en el 7.
		expect(run(placed(1), { type: 'MERGE_LAYER_DOWN' }).layerPositions).toEqual([0, 7]);
	});

	it('cada operación se deshace con sus posiciones', () => {
		const s = placed(1);
		for (const action of [{ type: 'ADD_LAYER' }, { type: 'DUPLICATE_LAYER', payload: 0 }, { type: 'DELETE_CURRENT_LAYER' }, { type: 'MERGE_LAYER_DOWN' }] as Action[]) {
			const after = run(s, action);
			expect(after.layerPositions).not.toEqual([0, 3, 7]);
			expect(run(after, { type: 'UNDO' }).layerPositions).toEqual([0, 3, 7]);
			expect(run(after, { type: 'UNDO' }, { type: 'REDO' }).layerPositions).toEqual(after.layerPositions);
		}
	});

	it('nunca quedan dos capas a menos de 0,1, ni fuera de 0 a 9, hagas lo que hagas', () => {
		let s = run(richState(2), ...drag(2, 9), ...drag(1, 8.95), ...drag(0, 8.9));
		for (let i = 0; i < 9; i++) s = run(s, i % 2 ? { type: 'ADD_LAYER' } : { type: 'DUPLICATE_LAYER', payload: s.totalLayers - 1 });
		expect(s.totalLayers).toBe(10);
		const p = s.layerPositions!;
		expect(p).toHaveLength(10);
		expect(p[0]).toBeGreaterThanOrEqual(0);
		expect(p[9]).toBeLessThanOrEqual(9);
		for (let i = 1; i < p.length; i++) expect(p[i] - p[i - 1]).toBeGreaterThanOrEqual(0.1 - 1e-9);
	});
});

describe('«Espacio» · archivo', () => {
	const placed = (): AppState => run(richState(1), ...drag(2, 7), ...drag(1, 3.25));

	it('el campo solo existe con alguna capa movida', () => {
		expect('layerPositions' in diorOf(richState(1))).toBe(false);
		expect(diorOf(placed()).layerPositions).toEqual([0, 3.25, 7]);
		expect('layerPositions' in diorOf(run(placed(), { type: 'RESET_LAYER_POSITIONS' }))).toBe(false);
	});

	it('guardar y abrir conserva las posiciones', () => {
		const opened = load(diorOf(placed()));
		expect(opened.layerPositions).toEqual([0, 3.25, 7]);
		expect(diorOf(opened).layerPositions).toEqual([0, 3.25, 7]);
		// Recién abierto: deshacer no las pierde (están en el primer paso del historial).
		expect(opened.history[0].layerPositions).toEqual([0, 3.25, 7]);
		const drawn = run(opened, ...drag(1, 5), { type: 'UNDO' });
		expect(drawn.layerPositions).toEqual([0, 3.25, 7]);
	});

	it('el autoguardado lleva lo mismo (y con él, el visor de dioramas y el envío al móvil)', () => {
		const auto = JSON.parse(JSON.stringify(buildAutosaveData(placed())));
		expect(auto.layerPositions).toEqual([0, 3.25, 7]);
		expect(load(auto).layerPositions).toEqual([0, 3.25, 7]);
		expect('layerPositions' in JSON.parse(JSON.stringify(buildAutosaveData(richState(1))))).toBe(false);
	});

	it('un archivo sin el campo abre como siempre, también sobre un proyecto que las tenía', () => {
		const file = diorOf(richState(1));
		expect(load(file).layerPositions).toBeNull();
		expect(appReducer(placed(), { type: 'LOAD_PROJECT', payload: file } as Action).layerPositions).toBeNull();
	});

	it.each([
		['fuera de rango', [-3, 4, 22], [0, 4, 9]],
		['desordenadas', [5, 2, 1], [5, 5.1, 5.2]],
		['pegadas', [1, 1, 1], [1, 1.1, 1.2]],
		['no numéricas', ['a', null, 6], [0, 1, 6]],
		['de capas que no existen', [0, 1, 6, 7, 8, 9], [0, 1, 6]],
		['faltan', [0, 4], [0, 4, 4.1]],
		['empujadas contra el frente', [8.95, 9, 9], [8.8, 8.9, 9]],
	] as [string, unknown[], number[]][])('valores raros se corrigen al abrir: %s', (_name, raw, expected) => {
		expect(load({ ...diorOf(richState(1)), layerPositions: raw }).layerPositions).toEqual(expected);
	});

	it.each([
		['un texto', 'hola'], ['un número', 4], ['un objeto', { 0: 5 }], ['null', null], ['una lista vacía', []], ['las de siempre', [0, 1, 2]],
	] as [string, unknown][])('lo que no dice nada se abre sin posiciones: %s', (_name, raw) => {
		expect(load({ ...diorOf(richState(1)), layerPositions: raw }).layerPositions).toBeNull();
	});
});
