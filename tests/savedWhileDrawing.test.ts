// Saving takes a while (thumbnail, disk): what is drawn meanwhile is not in the file, so the drawing stays unsaved.
import { describe, expect, it } from 'vitest';
import { buildDiorFields, isStillAsSaved } from '../src/utils/diorPayload';
import type { Action } from '../src/types/strataActions';
import { richState, run } from './helpers/fixtures';
import { stroke, straight } from './helpers/fixtures';

const before = richState(1);
const saved = buildDiorFields(before, before.projectName);
const SAVED = { type: 'PROJECT_SAVED', payload: { ...before.projectMeta, version: 7 }, saved } satisfies Action;
const after = (...actions: Action[]) => run(before, ...actions, SAVED);

describe('PROJECT_SAVED con lo que llevaba el archivo', () => {
	it('sin cambios entre medias, queda limpio', () => {
		expect(before.isDirty).toBe(true);
		expect(after()).toMatchObject({ isDirty: false, projectMeta: { version: 7 } });
	});

	it.each<[string, Action]>([
		['un trazo', { type: 'ADD_SHAPE', payload: stroke('nuevo', 'tapered', straight(0), 20) }],
		['deshacer', { type: 'UNDO' }],
		['un efecto', { type: 'TOGGLE_FX', payload: 'grain' } as Action],
		['otro nombre', { type: 'SET_PROJECT_NAME', payload: 'otro' }],
	])('%s mientras se escribe: sigue sin guardar', (_name, action) => {
		expect(after(action)).toMatchObject({ isDirty: true, projectMeta: { version: 7 } });
	});

	it('cambiar de herramienta, de zoom o de modo no cuenta como cambio', () => {
		expect(after({ type: 'SET_TOOL', payload: 'eraser' }, { type: 'SET_DRAWING_ZOOM', payload: { zoom: 2 } } as unknown as Action).isDirty).toBe(false);
		expect(after({ type: 'SET_MODE', payload: 'cinematic' }).isDirty).toBe(false);
	});

	it('una descarga solo iniciada sube la versión y no limpia', () => {
		expect(run(before, { type: 'PROJECT_SAVED', payload: SAVED.payload, isOnlyStarted: true })).toMatchObject({ isDirty: true, projectMeta: { version: 7 } });
	});

	it('si entre medias se empezó otro dibujo, el guardado no le toca', () => {
		const other = run(before, { type: 'CLEAR_CANVAS' }, { type: 'ADD_SHAPE', payload: stroke('b', 'tapered', straight(0), 20) });
		expect(run(other, SAVED)).toBe(other);
		expect(isStillAsSaved(saved, other)).toBe(false);
	});
});
