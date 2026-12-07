// The lifetime of the export engine of Super Riso (v3.28.3): a NEW WebGL engine for every export, never one reused between
// exports. A reused engine changes its own output on native Direct3D 11 with NVIDIA (REFERENCE.md §14, «The persistent export
// engine drifts»): the same export repeated must run the same commands on a context of its own, so it gives the same file.
// Stand-in engines here: what is fixed is WHICH engine renders each frame and when it is destroyed.
// Not covered here: the pixels (browser check on native D3D11: the same export 10 times, 10 identical fingerprints —
// docs/informes/2026-12-07-exportacion.md).
import { describe, it, expect, beforeEach, vi } from 'vitest';

type Fake = { renders: number; readyAsked: number; destroyed: boolean };
const h = vi.hoisted(() => ({ made: [] as Fake[] }));

vi.mock('../src/components/strata/canvas/superRiso/engine', () => ({
	createEngine: () => {
		const f: Fake = { renders: 0, readyAsked: 0, destroyed: false };
		h.made.push(f);
		return {
			canvas: {}, gl: { isContextLost: () => f.destroyed }, width: 4, height: 3, lastVariants: '',
			setSource() {},
			render() { if (f.destroyed) throw new Error('rendered on a destroyed engine'); f.renders++; },
			ready() { f.readyAsked++; return true; },
			destroy() { f.destroyed = true; },
			trim() {},
		};
	},
}));
vi.mock('../src/components/strata/canvas/superRiso/frame', () => ({
	fullMode: () => ({}), prepare: () => ({ fw: 4, fh: 3, base: '#fff', style: {} }), engineParams: () => ({}),
	seedOf: (t: number) => t, seedTickFor: () => 0, opts: () => ({}),
}));
vi.mock('../src/components/strata/canvas/superRiso/bridge', () => ({ flatten: () => ({}), exportFlat: {}, drawBack() {} }));
vi.mock('../src/components/strata/canvas/superRiso/runtimeConfig', () => ({ DEBUG: false }));

import { renderExportFrame, prewarmExport, exportReady } from '../src/components/strata/canvas/superRiso/exportEngine';
import { takeSuperRisoFailure } from '../src/components/strata/canvas/superRiso/failure';

type Args = Parameters<typeof renderExportFrame>;
const offCtx = { canvas: {} } as unknown as Args[0];
const assets = {} as unknown as NonNullable<Args[4]>;
const settings = { technique: 'riso' } as unknown as Args[3]['settings'];
const frame = (index?: number, count = 1) => renderExportFrame(offCtx, 100, 80,
	{ settings, exportFrame: index == null ? undefined : { index, count, fps: 12 } } as unknown as Args[3], assets);
const rendered = (from: number) => h.made.slice(from).filter(f => f.renders > 0);

beforeEach(() => { vi.stubGlobal('document', { createElement: () => ({}) }); takeSuperRisoFailure(); });

describe('super riso export engine: one engine per export', () => {
	it('the same PNG exported 10 times renders on 10 engines, each new and destroyed after its frame', () => {
		const from = h.made.length;
		for (let i = 0; i < 10; i++) expect(frame()).toBe(true);
		const used = rendered(from);
		expect(used).toHaveLength(10);
		expect(used.map(f => f.renders)).toEqual(Array(10).fill(1));
		expect(used.every(f => f.destroyed)).toBe(true);
	});

	it('the frames of a GIF / PNG-sequence share one engine, destroyed after the last frame', () => {
		const from = h.made.length;
		expect(frame(0, 3)).toBe(true);
		expect(frame(1, 3)).toBe(true);
		expect(rendered(from)).toHaveLength(1);
		expect(rendered(from)[0].destroyed).toBe(false);
		expect(frame(2, 3)).toBe(true);
		expect(rendered(from)).toHaveLength(1);
		expect(rendered(from)[0]).toMatchObject({ renders: 3, destroyed: true });
	});

	it('an export left half-way does not lend its engine to the next one', () => {
		const from = h.made.length;
		frame(0, 5); frame(1, 5);                     // cancelled here
		frame(0, 5);                                  // the same export again
		const used = rendered(from);
		expect(used).toHaveLength(2);
		expect(used[0]).toMatchObject({ renders: 2, destroyed: true });
		expect(used[1]).toMatchObject({ renders: 1, destroyed: false });
		frame();                                      // and a PNG right after: its own engine too
		expect(rendered(from)).toHaveLength(3);
		expect(rendered(from).every(f => f.destroyed)).toBe(true);
	});

	it('the engine that prepares the programs never renders and outlives the exports', () => {
		prewarmExport(settings, assets);
		expect(exportReady(settings, assets)).toBe(true);
		const warm = h.made.filter(f => f.readyAsked > 0);
		expect(warm).toHaveLength(1);
		frame(); frame(0, 2); frame(1, 2);
		expect(exportReady(settings, assets)).toBe(true);
		expect(h.made.filter(f => f.readyAsked > 0)).toEqual(warm);
		expect(warm[0]).toMatchObject({ renders: 0, destroyed: false });
	});
});
