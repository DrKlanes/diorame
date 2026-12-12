// Exports wait for Super Riso without blocking (v3.27.4): canvas/superRiso/exportWait.ts with a stand-in «is it ready?».
// An export that does not involve Super Riso, or whose engine is ready, must run inside the call (nothing changes for it);
// one that is not ready must run later, exactly once, and never after a cancel, a failure or being abandoned.
// Not covered here: the engine's own answer (Engine.ready) and the modal (browser checks, tools/load-timing/srexport.mjs).
// v3.27.8: the video (MP4) records the live canvas; while it records, a failure of Super Riso must cancel it (no file).
// Not covered here: the MediaRecorder side of exportAsMP4 (browser check).
// v3.28.4: the frames of an export render with the FX of the click on «Exportar», whatever the panel says after the wait.
// Not covered here: the MP4 (it records the live canvas) and the pixels of the file.
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	whenSuperRisoExportReady, exportUsesSuperRiso, isSuperRisoExportWaiting, subscribeSuperRisoExportWait, cancelSuperRisoExportWait,
	watchSuperRisoRecording, fxAtClick,
	POLL_MS, GIVE_UP_MS,
} from '../src/components/strata/canvas/superRiso/exportWait';
import { reportSuperRisoFailure, takeSuperRisoFailure, getSuperRisoFailure, watchSuperRisoExport, setSuperRisoSessionOff } from '../src/components/strata/canvas/superRiso/failure';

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

	it('a recording of the live canvas (MP4): Super Riso failing while it lasts cancels it, once, and the failure says it was in an export', () => {
		const missed = watchSuperRisoExport();
		const notInvolved = vi.fn(), ended = vi.fn(), onFail = vi.fn();
		watchSuperRisoRecording(fx({ superRiso: false }), notInvolved);   // Super Riso off: nobody watches
		watchSuperRisoRecording(fx(), ended)();                           // the recording ended before the failure
		watchSuperRisoRecording(fx(), onFail);
		// other news of the failure store are not a failure
		setSuperRisoSessionOff(true);
		setSuperRisoSessionOff(false);
		expect(onFail).not.toHaveBeenCalled();
		expect(missed()).toBe(false);

		reportSuperRisoFailure('context', 'forced, in the live view');
		expect(onFail).toHaveBeenCalledTimes(1);
		expect(getSuperRisoFailure()).toEqual({ kind: 'context', inExport: true });
		expect(missed()).toBe(true);
		// once: neither the UI taking it nor a later failure calls again
		takeSuperRisoFailure();
		reportSuperRisoFailure('shader', 'forced, later');
		expect(onFail).toHaveBeenCalledTimes(1);
		expect(notInvolved).not.toHaveBeenCalled();
		expect(ended).not.toHaveBeenCalled();
	});

	it('the panel changed during the wait: the frames render with the FX of the click, the rest of the state is the live one (v3.28.4)', () => {
		type Live = Fx & { projectName: string };
		const atClick = { ...fx(), projectName: 'a' } as Live;
		let live = atClick, ok = false;
		const exported: Live[] = [];
		whenSuperRisoExportReady(atClick, () => exported.push(fxAtClick(live, atClick)), () => { throw new Error('cancelled'); }, () => ok);
		vi.advanceTimersByTime(POLL_MS * 5);
		// while «Preparando Super Riso…» is on screen: another technique, Super Riso off, the FX off, and something that is not FX
		live = {
			...atClick, projectName: 'b', fxMasterEnabled: false,
			postProcessingEnabled: { superRiso: false }, postProcessing: { superRiso: { technique: 'riso' } },
		} as unknown as Live;
		ok = true;
		vi.advanceTimersByTime(POLL_MS);
		expect(exported).toHaveLength(1);
		expect(exported[0].postProcessing).toBe(atClick.postProcessing);
		expect(exported[0].postProcessing.superRiso.technique).toBe('xerox');
		expect(exported[0].postProcessingEnabled).toBe(atClick.postProcessingEnabled);
		expect(exported[0].fxMasterEnabled).toBe(true);
		expect(exported[0].projectName).toBe('b');
		expect(live.postProcessing.superRiso.technique).toBe('riso');   // the live state is not touched
		// nothing changed meanwhile: the live state itself
		expect(fxAtClick(atClick, atClick)).toBe(atClick);
		const sameFx = { ...atClick, projectName: 'c' };
		expect(fxAtClick(sameFx, atClick)).toBe(sameFx);
	});

	it('the export effect of the canvas takes the FX of the click for PNG, PNG sequence, GIF and the CINEMA video', () => {
		const src = readFileSync(new URL('../src/components/strata/StrataCanvas.tsx', import.meta.url), 'utf8');
		const effect = src.slice(src.indexOf('// --- Export Handling ---'), src.indexOf('// Thumbnail of the .dior'));
		// v3.29.22: Plana with its own camera hands the exports what the camera shows in the frame (flatExportState).
		expect(effect).toContain('const exportState = () => flatExportState(fxAtClick(stateRef.current, state));');
		expect(effect.match(/state: exportState\(\),/g)).toHaveLength(4);
		expect(effect.match(/state: stateRef\.current,/g)).toHaveLength(1);   // the timelapse: DRAW, no FX, runs at once
	});

	it('a recording that starts with a failure the UI has not taken yet is cancelled at once', () => {
		reportSuperRisoFailure('shader', 'forced, the frame before');
		const onFail = vi.fn();
		watchSuperRisoRecording(fx(), onFail);
		expect(onFail).toHaveBeenCalledTimes(1);
		expect(getSuperRisoFailure()).toEqual({ kind: 'shader', inExport: true });
	});
});
