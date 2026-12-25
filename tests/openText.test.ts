// A text open on the canvas is part of the drawing before «Listo»: it is saved, and it does not go into another drawing.
import { describe, expect, it } from 'vitest';
import { base, diorOf, run, type Action } from './helpers/fixtures';
import type { AppState } from '../src/types/strataTypes';

const open = (x: number, content: string): Action[] => [
	{ type: 'START_TEXT_SESSION', payload: { x, y: 0 } },
	{ type: 'UPDATE_TEXT_SESSION', payload: { content } },
];
const texts = (shapes: { type?: string; text?: string; points: { x: number }[] }[]) => shapes.filter(s => s.type === 'text').map(s => [s.text, s.points[0].x]);
const saved = (s: AppState) => texts((diorOf(s) as unknown as AppState).shapes);

describe('un texto a medio escribir', () => {
	it('va en lo que se guarda, y el lienzo no cambia por ello', () => {
		const s = run(base(), ...open(10, 'Uno'));
		expect(saved(s)).toEqual([['Uno', 10]]);
		expect(s.shapes).toEqual([]);
		expect(s.textSession.isActive).toBe(true);
	});

	it('vacío o cancelado, no deja nada', () => {
		expect(saved(run(base(), ...open(10, '  ')))).toEqual([]);
		expect(run(base(), ...open(10, '  ')).isDirty).toBe(false);
		expect(saved(run(base(), ...open(10, 'Uno'), { type: 'CANCEL_TEXT_SESSION' }))).toEqual([]);
	});

	it('empezar otro lo deja donde estaba, en un paso de deshacer', () => {
		const s = run(base(), ...open(10, 'Uno'), ...open(500, 'Dos'));
		expect(texts(s.shapes)).toEqual([['Uno', 10]]);
		expect(saved(s)).toEqual([['Uno', 10], ['Dos', 500]]);
		expect(s.history).toHaveLength(base().history.length + 1);
		expect(run(base(), ...open(10, ''), ...open(500, 'Dos')).shapes).toEqual([]);
	});

	it('no pasa a un dibujo nuevo ni al que se abre', () => {
		const s = run(base(), ...open(10, 'Uno'));
		for (const after of [run(s, { type: 'CLEAR_CANVAS' }), run(s, { type: 'LOAD_PROJECT', payload: diorOf(base()) as never })]) {
			expect(after.textSession).toMatchObject({ isActive: false, content: '' });
			expect(saved(after)).toEqual([]);
		}
	});
});
