// DoF «Barrido» (v3.30, canvas/dofSweep.ts): rest on each layer, eased pull to the next, front → back → front.
// Pixels are not covered here: the render only lerps the focus distance between the two layers it returns.
import { describe, it, expect } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { dofSweepAt } from '../src/components/strata/canvas/dofSweep';
import { base, diorOf, run } from './helpers/fixtures';

describe('dofSweepAt', () => {
	it('no layers → null (the render keeps the free plane or the lock); one layer → always that one', () => {
		expect(dofSweepAt(5, [], 3)).toBeNull();
		expect(dofSweepAt(123.4, [2], 3)).toEqual({ from: 2, to: 2, k: 0 });
	});

	it('rests, then pulls with an ease-in-out that starts and ends still', () => {
		const L = [0, 2, 5];
		expect(dofSweepAt(0, L, 3)).toEqual({ from: 0, to: 2, k: 0 });
		expect(dofSweepAt(1.79, L, 3)!.k).toBe(0);              // pull = min(1.4, 0.4 × 3) = 1.2 s
		expect(dofSweepAt(2.4, L, 3)!.k).toBeCloseTo(0.5, 6);   // half the pull
		const a = dofSweepAt(1.81, L, 3)!.k, b = dofSweepAt(2.99, L, 3)!.k;
		expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(0.001);
		expect(b).toBeGreaterThan(0.999);
		expect(dofSweepAt(3, L, 3)).toEqual({ from: 2, to: 5, k: 0 });
	});

	it('ping-pong: the pull is always between neighbours, and the cycle loops', () => {
		const L = [0, 2, 5];
		const legs = [0, 1, 2, 3].map(i => dofSweepAt(i * 3 + 0.1, L, 3)!);
		expect(legs.map(l => [l.from, l.to])).toEqual([[0, 2], [2, 5], [5, 2], [2, 0]]);
		expect(dofSweepAt(12.1, L, 3)).toEqual(dofSweepAt(0.1, L, 3));
	});

	it('the time per layer is clamped to 1.5–8 s; a long hold keeps a 1.4 s pull', () => {
		expect(dofSweepAt(1.5, [0, 1], 0.2)).toEqual({ from: 1, to: 0, k: 0 });
		expect(dofSweepAt(8 - 1.41, [0, 1], 20)!.k).toBe(0);
		expect(dofSweepAt(8 - 0.7, [0, 1], 20)!.k).toBeCloseTo(0.5, 6);
	});
});

describe('«Barrido» in the state and the .dior', () => {
	it('off by default, 3 s per layer; a file from before opens with those defaults', () => {
		expect(initialState.postProcessing.focusSweep).toBe(0);
		expect(initialState.postProcessing.focusSweepHold).toBe(3);
		const dior = diorOf(base()) as { postProcessing: Record<string, unknown> };
		delete dior.postProcessing.focusSweep;
		delete dior.postProcessing.focusSweepHold;
		const s = run(initialState, { type: 'LOAD_PROJECT', payload: dior as never });
		expect(s.postProcessing.focusSweep).toBe(0);
		expect(s.postProcessing.focusSweepHold).toBe(3);
	});

	it('is saved and dirties the project', () => {
		const s = run(base(), { type: 'SET_FX_INTENSITY', payload: { fx: 'focusSweep', value: 1 } }, { type: 'SET_FX_INTENSITY', payload: { fx: 'focusSweepHold', value: 5 } });
		expect(s.isDirty).toBe(true);
		const back = run(initialState, { type: 'LOAD_PROJECT', payload: diorOf(s) as never });
		expect(back.postProcessing.focusSweep).toBe(1);
		expect(back.postProcessing.focusSweepHold).toBe(5);
	});
});
