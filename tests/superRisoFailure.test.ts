// Super Riso failures said out loud (v3.27.4): the store the engine reports to and the UI takes from
// (canvas/superRiso/failure.ts), and the REAL engine (createEngine) on a stand-in WebGL2 context whose programs are made
// not to link: the failure must surface as a SuperRisoShaderError at the first use, never as a half-drawn frame.
// Not covered here: the glue inside applySuperRiso / exportEngine and the toast (browser checks, REFERENCE.md §14).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	reportSuperRisoFailure, takeSuperRisoFailure, getSuperRisoFailure, subscribeSuperRisoFailure, failureEpoch, failureKind,
	watchSuperRisoExport, superRisoContextLost, superRisoContextRestored, CONTEXT_GRACE_MS, SuperRisoShaderError, SuperRisoLoadError,
} from '../src/components/strata/canvas/superRiso/failure';
import { isSuperRisoPreparing, techReady } from '../src/components/strata/canvas/superRiso/preparing';
import { createEngine, type EngineAssets, type GLCanvas } from '../src/components/strata/canvas/superRiso/engine';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { takeSuperRisoFailure(); superRisoContextRestored(); warn.mockRestore(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('super riso failure store', () => {
	it('the first failure stands until the UI takes it; taking it clears it and the engine may start afresh', () => {
		const seen: (string | null)[] = [];
		const off = subscribeSuperRisoFailure(() => seen.push(getSuperRisoFailure()?.kind ?? null));
		const epoch = failureEpoch();
		reportSuperRisoFailure('shader', 'forced');
		reportSuperRisoFailure('context', 'a second one, while the first is pending');
		expect(getSuperRisoFailure()).toEqual({ kind: 'shader', inExport: false });
		expect(failureEpoch()).toBe(epoch + 1);
		expect(takeSuperRisoFailure()).toEqual({ kind: 'shader', inExport: false });
		expect(getSuperRisoFailure()).toBeNull();
		expect(takeSuperRisoFailure()).toBeNull();
		reportSuperRisoFailure('load', 'after the retry');
		expect(failureEpoch()).toBe(epoch + 2);
		expect(seen).toEqual(['shader', null, 'load']);
		expect(warn).toHaveBeenCalledTimes(2);
		off();
	});

	it('tells the kinds apart', () => {
		expect(failureKind(new SuperRisoShaderError('ERROR: 0:12'))).toBe('shader');
		expect(failureKind(new SuperRisoLoadError('texture ink_lut failed to load'))).toBe('load');
		expect(failureKind(new Error('anything else'))).toBe('error');
		expect(failureKind(new SuperRisoShaderError('x'), true)).toBe('context');
	});

	it('an export knows that a frame went out without the effect, and the pending failure says it was in an export', () => {
		const before = watchSuperRisoExport();
		reportSuperRisoFailure('shader', 'in the live view');
		expect(before()).toBe(false);
		reportSuperRisoFailure('shader', 'export frame after a failure', undefined, true);
		expect(before()).toBe(true);
		expect(getSuperRisoFailure()).toEqual({ kind: 'shader', inExport: true });
		// a later export starts clean
		expect(watchSuperRisoExport()()).toBe(false);
	});

	it('a failure ends «preparing»: the canvas wait cannot stay up for an effect that will not come', () => {
		techReady({ ready: () => false } as never, { technique: 'xerox' } as never);
		expect(isSuperRisoPreparing()).toBe(true);
		reportSuperRisoFailure('shader', 'forced');
		expect(isSuperRisoPreparing()).toBe(false);
	});

	it('a lost context is a failure only if it stays lost, with the page on screen', () => {
		vi.useFakeTimers();
		// comes back in time: nothing
		superRisoContextLost(() => false);
		vi.advanceTimersByTime(CONTEXT_GRACE_MS - 1);
		superRisoContextRestored();
		vi.advanceTimersByTime(CONTEXT_GRACE_MS * 3);
		expect(getSuperRisoFailure()).toBeNull();
		// stays lost
		superRisoContextLost(() => false);
		vi.advanceTimersByTime(CONTEXT_GRACE_MS);
		expect(takeSuperRisoFailure()).toEqual({ kind: 'context', inExport: false });
		// lost in the background: the count only runs out with the page on screen
		let hidden = true;
		superRisoContextLost(() => hidden);
		vi.advanceTimersByTime(CONTEXT_GRACE_MS * 5);
		expect(getSuperRisoFailure()).toBeNull();
		hidden = false;
		vi.advanceTimersByTime(CONTEXT_GRACE_MS);
		expect(getSuperRisoFailure()).toEqual({ kind: 'context', inExport: false });
	});
});

// ── the real engine on a WebGL2 stand-in ───────────────────────────────────────
/** Every constant is a number, every call answers something harmless; `link` decides what LINK_STATUS / COMPILE_STATUS say. */
function fakeGL(link: boolean) {
	const consts = new Map<string, number>();
	const calls = { draw: 0 };
	const gl = new Proxy({} as Record<string, unknown>, {
		get(_, k) {
			if (typeof k !== 'string') return undefined;
			if (/^[A-Z][A-Z0-9_]*$/.test(k)) { if (!consts.has(k)) consts.set(k, 1000 + consts.size); return consts.get(k); }
			if (k === 'getExtension') return () => null;
			if (k === 'getParameter') return () => 4096;
			if (k === 'getProgramParameter') return (_p: unknown, what: number) => (what === consts.get('LINK_STATUS') ? link : 0);
			if (k === 'getShaderParameter') return () => link;
			if (k === 'getShaderInfoLog') return () => 'ERROR: 0:1: forced by the test';
			if (k === 'isContextLost') return () => false;
			if (k === 'drawArrays') return () => { calls.draw++; };
			return () => ({});
		},
	});
	return { gl, calls };
}

function stubPage() {
	const ctx2d = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4), addColorStop() {} }), set: () => true });
	const canvas = () => ({ width: 1, height: 1, getContext: () => ctx2d });
	vi.stubGlobal('document', { createElement: canvas });
}

const img = { width: 8, height: 8 } as unknown as EngineAssets['exBlack'];
const assets: EngineAssets = { green: img, exBlack: img, exRed: img, exLut: img };
const glCanvas = (gl: unknown) => ({ width: 1, height: 1, getContext: () => gl }) as unknown as GLCanvas;

describe('super riso engine with programs that do not link', () => {
	it('throws a SuperRisoShaderError at the first use, before drawing anything', () => {
		stubPage();
		const { gl, calls } = fakeGL(false);
		const eng = createEngine(glCanvas(gl), assets);
		eng.setSource({ width: 64, height: 64 } as unknown as HTMLCanvasElement);
		let thrown: unknown = null;
		try { eng.render({}); } catch (e) { thrown = e; }
		expect(thrown).toBeInstanceOf(SuperRisoShaderError);
		expect((thrown as Error).message).toContain('forced by the test');
		expect(calls.draw).toBe(0);
		// what applySuperRiso and exportEngine do with it
		reportSuperRisoFailure(failureKind(thrown), 'exception in applySuperRiso', thrown);
		expect(getSuperRisoFailure()).toEqual({ kind: 'shader', inExport: false });
	});

	it('the same stand-in with programs that link draws: the test above fails for the reason it says', () => {
		stubPage();
		const { gl, calls } = fakeGL(true);
		const eng = createEngine(glCanvas(gl), assets);
		eng.setSource({ width: 64, height: 64 } as unknown as HTMLCanvasElement);
		eng.render({});
		expect(calls.draw).toBeGreaterThan(0);
		expect(getSuperRisoFailure()).toBeNull();
	});
});
