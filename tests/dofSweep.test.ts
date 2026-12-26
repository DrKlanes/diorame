// DoF «Barrido» (v3.30.3, canvas/dofSweep.ts): continuous travel through the layers, slower at each one, front → back → front.
// Pixels are not covered here: the render only lerps the focus distance between the two layers it returns.
import { describe, it, expect } from 'vitest';
import { initialState } from '../src/components/strata/StrataContext';
import { dofSweepAt, dofSweepHold, dofSweepLivePhase, DOF_SWEEP_LINGER } from '../src/components/strata/canvas/dofSweep';
import { base, diorOf, run } from './helpers/fixtures';

describe('dofSweepAt', () => {
	it('no layers → null (the render keeps the free plane or the lock); one layer → always that one', () => {
		expect(dofSweepAt(5 / dofSweepHold(3), [])).toBeNull();
		expect(dofSweepAt(123.4 / dofSweepHold(3), [2])).toEqual({ from: 2, to: 2, k: 0 });
	});

	it('one continuous motion that slows down at each layer without stopping', () => {
		const L = [0, 2, 5];
		expect(dofSweepAt(0 / dofSweepHold(3), L)).toEqual({ from: 0, to: 2, k: 0 });
		expect(dofSweepAt(1.5 / dofSweepHold(3), L)!.k).toBeCloseTo(0.5, 9);        // halfway in time = halfway in depth
		let prev = -1;
		for (let i = 0; i < 300; i++) { const k = dofSweepAt(i * 0.01 / dofSweepHold(3), L)!.k; expect(k).toBeGreaterThan(prev); prev = k; }
		const slope = (t: number) => (dofSweepAt((t + 1e-4) / dofSweepHold(3), L)!.k - dofSweepAt(t / dofSweepHold(3), L)!.k) / 1e-4 * 3;
		expect(slope(0)).toBeCloseTo(1 - DOF_SWEEP_LINGER, 3);       // slow, never 0, on a layer
		expect(slope(1.5)).toBeCloseTo(1 + DOF_SWEEP_LINGER, 3);     // fastest between two layers
		expect(dofSweepAt(3 / dofSweepHold(3), L)).toEqual({ from: 2, to: 5, k: 0 });
	});

	it('ping-pong: the pull is always between neighbours, and the cycle loops', () => {
		const L = [0, 2, 5];
		const legs = [0, 1, 2, 3].map(i => dofSweepAt((i * 3 + 0.1) / dofSweepHold(3), L)!);
		expect(legs.map(l => [l.from, l.to])).toEqual([[0, 2], [2, 5], [5, 2], [2, 0]]);
		expect(dofSweepAt(12.1 / dofSweepHold(3), L)).toEqual(dofSweepAt(0.1 / dofSweepHold(3), L));
	});

	it('live: changing the time per layer keeps the focus where it is (dragging the slider used to run through every layer)', () => {
		const a = dofSweepLivePhase(40, 3);
		expect(dofSweepLivePhase(40, 5)).toBeCloseTo(a, 9);
		expect(dofSweepLivePhase(40, 2)).toBeCloseTo(a, 9);
		expect(dofSweepLivePhase(42, 2) - dofSweepLivePhase(40, 2)).toBeCloseTo(1, 9);
	});

	it('the time per layer is clamped to 1–8 s (the slider starts at 1.5; only «Recorrido» goes under it)', () => {
		expect(dofSweepAt(1 / dofSweepHold(0.2), [0, 1])).toEqual({ from: 1, to: 0, k: 0 });
		expect(dofSweepAt(4 / dofSweepHold(20), [0, 1])!.k).toBeCloseTo(0.5, 9);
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
