// v3.32.9: the last session's unsaved drawing is in this tab's copy, so nothing takes its place before the user
// has answered (utils/pendingWork.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const eraseCopy = vi.fn(async () => {});
let stored: unknown = { projectName: 'last time' };
vi.mock('../src/utils/autosave', () => ({ claimCopy: async () => stored, eraseCopy }));

let p: typeof import('../src/utils/pendingWork');
beforeEach(async () => {
	vi.resetModules();
	eraseCopy.mockClear();
	stored = { projectName: 'last time' };
	p = await import('../src/utils/pendingWork');
});

describe('the drawing of the last session', () => {
	it('with nothing pending, whatever was asked for goes ahead at once', async () => {
		stored = undefined;
		await p.readPendingWork();
		const go = vi.fn();
		p.askAboutPendingWork(go);
		expect(go).toHaveBeenCalledOnce();
		expect(p.getPendingQuestion()).toBeNull();
	});

	it('asked for before it has been read, it waits for the read and then asks', async () => {
		const go = vi.fn();
		const reading = p.readPendingWork();
		p.askAboutPendingWork(go);
		await reading;
		await Promise.resolve();
		expect(go).not.toHaveBeenCalled();
		expect(p.getPendingQuestion()).not.toBeNull();
	});

	it('with it there, asking neither goes ahead nor erases, and cancelling leaves it as it was', async () => {
		await p.readPendingWork();
		const go = vi.fn();
		p.askAboutPendingWork(go);
		expect(p.getPendingQuestion()).not.toBeNull();
		p.cancelPendingQuestion();
		expect(go).not.toHaveBeenCalled();
		expect(eraseCopy).not.toHaveBeenCalled();
		expect(p.getPendingWork()).toEqual(stored);
	});

	it('recovered, the autosave stays until it is saved', async () => {
		await p.readPendingWork();
		p.askAboutPendingWork(() => {});
		expect(p.takePendingWork()).toEqual(stored);
		expect(p.getPendingWork()).toBeNull();
		expect(p.getPendingQuestion()).toBeNull();
		expect(eraseCopy).not.toHaveBeenCalled();
	});

	it('given up, it is erased, and only then', async () => {
		await p.readPendingWork();
		p.discardPendingWork();
		expect(eraseCopy).toHaveBeenCalledOnce();
		expect(p.getPendingWork()).toBeNull();
	});

	it('downloaded, it is offered, but nothing asks about it nor erases it', async () => {
		stored = { projectName: 'last time', downloaded: true };
		await p.readPendingWork();
		expect(p.getPendingWork()).toEqual(stored);
		const go = vi.fn(() => p.discardPendingWork());
		p.askAboutPendingWork(go);
		expect(go).toHaveBeenCalledOnce();
		expect(p.getPendingQuestion()).toBeNull();
		expect(p.getPendingWork()).toBeNull();
		expect(eraseCopy).not.toHaveBeenCalled();
	});

	it('read once: afterwards the autosave is the open drawing, never offered nor erased by the welcome', async () => {
		await p.readPendingWork();
		p.takePendingWork();
		await p.readPendingWork();
		expect(p.getPendingWork()).toBeNull();
		p.discardPendingWork();
		expect(eraseCopy).not.toHaveBeenCalled();
	});
});
