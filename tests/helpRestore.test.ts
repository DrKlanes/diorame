// The help is tried on the drawing itself (utils/heldDrawing.ts, state/helpRestore.ts): when it is over, all of it is again as it was.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeHelp, drawingToKeep, helpOpened, holdDrawing, isDrawingHeld, letGo } from '../src/utils/heldDrawing';
import type { AppState } from '../src/types/strataTypes';
import { blob, diorOf, richState, run, type Action } from './helpers/fixtures';

const TRIED: Action[] = [
	{ type: 'ADD_SHAPE', payload: blob('tried', 1, 90) },
	{ type: 'UNDO' },
	{ type: 'ADD_SHAPE', payload: blob('tried-2', 1, 95) },
	{ type: 'TOGGLE_SYMMETRY' },
	{ type: 'SET_PALETTE_MODE', payload: 'grad' },
];
const CINE: Action[] = [{ type: 'SET_MODE', payload: 'cinematic' }, { type: 'SET_CINEMATIC_TYPE', payload: 'truck' }, { type: 'TOGGLE_FX', payload: 'glow' }];
const back = (state: AppState, before: AppState, mode?: AppState['mode']) => run(state, { type: 'HELP_RESTORE', payload: { before, mode } });

describe('after the help', () => {
	for (const saved of [true, false]) it(`the drawing, its history and its mark come back, ${saved ? 'saved' : 'with changes to save'}`, () => {
		const before = saved ? run(richState(1), { type: 'MARK_CLEAN' }) : richState(1);
		const after = back(run(before, ...TRIED), before);
		expect(after).toEqual({ ...before, isDrawing: false });
		expect(after.isDirty).toBe(!saved);
	});

	it('from CINEMA, staying in it or going back to DRAW, the file is the same', () => {
		const before = run(richState(1), { type: 'MARK_CLEAN' }), tried = run(before, ...TRIED, ...CINE);
		for (const mode of ['cinematic', 'drawing'] as const) {
			const after = back(tried, before, mode);
			expect(after.mode).toBe(mode);
			expect(after.isDirty).toBe(false);
			expect([after.history, after.historyIndex]).toEqual([before.history, before.historyIndex]);
			expect(diorOf(after).shapes).toEqual(diorOf(before).shapes);
			expect(after.postProcessingEnabled).toEqual(before.postProcessingEnabled);
		}
		expect(back(tried, before).mode).toBe('cinematic');
	});
});

describe('what is written meanwhile', () => {
	afterEach(letGo);
	it('is the drawing from before, the first one that was put aside', () => {
		const before = richState(1), tried = run(before, ...TRIED);
		expect(drawingToKeep(tried)).toBe(tried);
		holdDrawing(before);
		holdDrawing(tried);
		expect(isDrawingHeld()).toBe(true);
		expect(drawingToKeep(tried)).toBe(before);
		letGo();
		expect(drawingToKeep(tried)).toBe(tried);
	});

	it('something from outside closes the help, and only if there is one', () => {
		const leave = vi.fn(letGo);
		closeHelp();
		helpOpened(leave);
		closeHelp();
		closeHelp();
		expect(leave).toHaveBeenCalledTimes(1);
	});
});
