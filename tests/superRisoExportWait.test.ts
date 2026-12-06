// Exports wait for Super Riso without blocking (v3.27.4): canvas/superRiso/exportWait.ts with a stand-in «is it ready?».
// An export that does not involve Super Riso, or whose engine is ready, must run inside the call (nothing changes for it);
// one that is not ready must run later, exactly once, and never after a cancel, a failure or being abandoned.
// Not covered here: the engine's own answer (Engine.ready) and the modal (browser checks, tools/load-timing/srexport.mjs).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	whenSuperRisoExportReady, exportUsesSuperRiso, isSuperRisoExportWaiting, subscribeSuperRisoExportWait, cancelSuperRisoExportWait,
	POLL_MS, GIVE_UP_MS,
} from '../src/components/strata/canvas/superRiso/exportWait';
import { reportSuperRisoFailure, takeSuperRisoFailure, getSuperRisoFailure, watchSuperRisoExport } from '../src/components/strata/canvas/superRiso/failure';

type Fx = Parameters<typeof exportUsesSuperRiso>[0];
const fx = (over: Partial<{ mode: string; fxMasterEnabled: boolean; superRiso: boolean }> = {}): Fx => ({
	mode: over.mode ?? 'cinematic',
	fxMasterEnabled: over.fxMasterEnabled ?? true,
	postProcessingEnabled: { superRiso: over.superRiso ?? true },
	postProcessing: { superRiso: { technique: 'xerox' } },
}) as unknown as Fx;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { vi.useFakeTimers(); warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { cancelSuperRisoExportWait(); takeSuperRisoFailure(); warn.mockRestore(); vi.useRealTimers(); });

describe('super riso export wait', () => {
	it('an export carries Super Riso only in CINEMA, with the FX on and Super Riso on', () => {
		expect(exportUsesSuperRiso(fx())).toBe(true);
		expect(exportUsesSuperRiso(fx({ mode: 'drawing' }))).toBe(false);
		expect(exportUsesSuperRiso(fx({ fxMasterEnabled: false }))).toBe(false);
		expect(exportUsesSuperRiso(fx({ superRiso: false }))).toBe(false);
	});

	it('runs inside the call when Super Riso is not involved (the engine is not even asked) or is ready', () => {
		const ready = vi.fn(() => false);
		const go = vi.fn();
		whenSuperRisoExportReady(fx({ superRiso: false }), go, () => { throw new Error('cancelled'); }, ready);
		expect(go).toHaveBeenCalledTimes(1);
		expect(ready).not.toHaveBeenCalled();
		whenSuperRisoExportReady(fx(), go, () => { throw new Error('cancelled'); }, () => true);
		expect(go).toHaveBeenCalledTimes(2);
		expect(isSuperRisoExportWaiting()).toBe(false);
		vi.advanceTimersByTime(GIVE_UP_MS * 2);
		expect(go).toHaveBeenCalledTimes(2);
	});

	it('not ready: waits asking, says so, and runs once when the engine says yes', () => {
		let ok = false;
		const seen: boolean[] = [];
		const off = subscribeSuperRisoExportWait(() => seen.push(isSuperRisoExportWaiting()));
		const go = vi.fn(), onCancel = vi.fn();
		whenSuperRisoExportReady(fx(), go, onCancel, () => ok);
		expect(go).not.toHaveBeenCalled();
		expect(isSuperRisoExportWaiting()).toBe(true);
		vi.advanceTimersByTime(POLL_MS * 40);
		expect(go).not.toHaveBeenCalled();
		ok = true;
		vi.advanceTimersByTime(POLL_MS);
		expect(go).toHaveBeenCalledTimes(1);
		expect(isSuperRisoExportWaiting()).toBe(false);
		vi.advanceTimersByTime(POLL_MS * 40);
		expect(go).toHaveBeenCalledTimes(1);
		expect(onCancel).not.toHaveBeenCalled();
		expect(seen).toEqual([true, false]);
		off();
	});

	it('Cancel: nothing is exported, not even if the engine becomes ready afterwards', () => {
		let ok = false;
		const go = vi.fn(), onCancel = vi.fn();
		whenSuperRisoExportReady(fx(), go, onCancel, () => ok);
		vi.advanceTimersByTime(POLL_MS * 3);
		cancelSuperRisoExportWait();
		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(isSuperRisoExportWaiting()).toBe(false);
		ok = true;
		vi.advanceTimersByTime(POLL_MS * 10);
		cancelSuperRisoExportWait();
		expect(go).not.toHaveBeenCalled();
		expect(onCancel).toHaveBeenCalledTimes(1);
	});

	it('abandoned (whoever asked is gone): neither runs nor cancels', () => {
		let ok = false;
		const go = vi.fn(), onCancel = vi.fn();
		const abandon = whenSuperRisoExportReady(fx(), go, onCancel, () => ok);
		abandon();
		expect(isSuperRisoExportWaiting()).toBe(false);
		ok = true;
		vi.advanceTimersByTime(POLL_MS * 10);
		expect(go).not.toHaveBeenCalled();
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('Super Riso fails while waiting: the export is cancelled and the pending failure says it was in an export', () => {
		const missed = watchSuperRisoExport();
		const go = vi.fn(), onCancel = vi.fn();
		whenSuperRisoExportReady(fx(), go, onCancel, () => false);
		vi.advanceTimersByTime(POLL_MS * 2);
		reportSuperRisoFailure('shader', 'forced, in the live view');
		vi.advanceTimersByTime(POLL_MS);
		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(go).not.toHaveBeenCalled();
		expect(getSuperRisoFailure()).toEqual({ kind: 'shader', inExport: true });
		expect(missed()).toBe(true);
		expect(isSuperRisoExportWaiting()).toBe(false);
	});

	it('never hangs: after GIVE_UP_MS the export goes ahead (the blocking first use of before)', () => {
		const go = vi.fn(), onCancel = vi.fn();
		whenSuperRisoExportReady(fx(), go, onCancel, () => false);
		vi.advanceTimersByTime(GIVE_UP_MS - POLL_MS * 2);
		expect(go).not.toHaveBeenCalled();
		vi.advanceTimersByTime(POLL_MS * 3);
		expect(go).toHaveBeenCalledTimes(1);
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('a wait left behind by another export is cancelled when a new one starts', () => {
		const go1 = vi.fn(), cancel1 = vi.fn(), go2 = vi.fn(), cancel2 = vi.fn();
		let ok = false;
		whenSuperRisoExportReady(fx(), go1, cancel1, () => ok);
		whenSuperRisoExportReady(fx(), go2, cancel2, () => ok);
		expect(cancel1).toHaveBeenCalledTimes(1);
		expect(isSuperRisoExportWaiting()).toBe(true);
		ok = true;
		vi.advanceTimersByTime(POLL_MS);
		expect(go1).not.toHaveBeenCalled();
		expect(go2).toHaveBeenCalledTimes(1);
		expect(cancel2).not.toHaveBeenCalled();
	});
});
