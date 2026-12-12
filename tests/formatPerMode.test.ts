// DRAW and CINEMA have a Formato frame each (v3.30.7): `format` is the frame of the mode on screen, `otherFormat` the
// other one; SET_MODE swaps them. A .dior keeps DRAW's in `format` and CINEMA's in `cinemaFormat`; a file from before
// (no `cinemaFormat`) opens with its one frame in both modes.
import { describe, it, expect } from 'vitest';
import { base, run, diorOf } from './helpers/fixtures';
import type { DrawFormat } from '../src/types/strataTypes';

const A: DrawFormat = { type: 'A', orientation: 'landscape', rect: { x: -200, y: -100, w: 400, h: 400 / Math.SQRT2 } };
const B: DrawFormat = { type: 'custom', orientation: 'portrait', rect: { x: -50, y: -80, w: 100, h: 160 } };
const B2: DrawFormat = { ...B, rect: { x: -60, y: -90, w: 120, h: 180 } };
const toCinema = { type: 'SET_MODE', payload: 'cinematic' } as const;
const toDraw = { type: 'SET_MODE', payload: 'drawing' } as const;

describe('Formato por modo', () => {
	it('un marco puesto en Dibujar no aparece en Cine, y al volver sigue ahí', () => {
		const s = run(base(), { type: 'SET_FORMAT', payload: A }, toCinema);
		expect(s.format).toBeNull();
		expect(run(s, toDraw).format).toEqual(A);
	});
	it('cada modo guarda el suyo: Cine con marco y Dibujar sin él', () => {
		const s = run(base(), toCinema, { type: 'SET_FORMAT', payload: B }, toDraw);
		expect(s.format).toBeNull();
		expect(run(s, toCinema).format).toEqual(B);
	});
	it('el .dior lleva los dos, sea cual sea el modo en pantalla', () => {
		const s = run(base(), { type: 'SET_FORMAT', payload: A }, toCinema, { type: 'SET_FORMAT', payload: B });
		expect(diorOf(s)).toMatchObject({ format: A, cinemaFormat: B });
		expect(diorOf(run(s, toDraw))).toMatchObject({ format: A, cinemaFormat: B });
	});
	it('cargar: Dibujar recibe `format` y Cine `cinemaFormat`', () => {
		const file = diorOf(run(base(), { type: 'SET_FORMAT', payload: A }, toCinema, { type: 'SET_FORMAT', payload: B }));
		const s = run(base(), { type: 'LOAD_PROJECT', payload: file } as never);
		expect(s.mode).toBe('drawing');
		expect(s.format).toEqual(A);
		expect(run(s, toCinema).format).toEqual(B);
	});
	it('un archivo de antes (sin `cinemaFormat`) abre con su marco en los dos modos', () => {
		const file = { ...diorOf(run(base(), { type: 'SET_FORMAT', payload: A })) };
		delete file.cinemaFormat;
		const s = run(base(), { type: 'LOAD_PROJECT', payload: file } as never);
		expect(s.format).toEqual(A);
		expect(run(s, toCinema).format).toEqual(A);
	});
	it('`cinemaFormat: null` en el archivo = Cine sin marco (no copia el de Dibujar)', () => {
		const file = diorOf(run(base(), { type: 'SET_FORMAT', payload: A }));
		expect(file.cinemaFormat).toBeNull();
		const s = run(base(), { type: 'LOAD_PROJECT', payload: file } as never, toCinema);
		expect(s.format).toBeNull();
	});
	it('deshacer un arrastre de tiradores de Cine desde Dibujar mueve el marco de Cine, no el de Dibujar', () => {
		const s = run(base(), { type: 'SET_FORMAT', payload: A }, toCinema, { type: 'SET_FORMAT', payload: B },
			{ type: 'COMMIT_FORMAT_EDIT', payload: { before: B, after: B2 } }, toDraw, { type: 'UNDO' });
		expect(s.format).toEqual(A);
		expect(run(s, toCinema).format).toEqual(B);
		const r = run(s, { type: 'REDO' });
		expect(r.format).toEqual(A);
		expect(run(r, toCinema).format).toEqual(B2);
	});
	it('cambiar de modo no ensucia el proyecto', () => {
		const s = run(base(), { type: 'SET_FORMAT', payload: A });
		expect(run({ ...s, isDirty: false }, toCinema).isDirty).toBe(false);
	});
});
