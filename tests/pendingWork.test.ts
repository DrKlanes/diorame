// v3.32.9: the last session's unsaved drawing is in the one autosave there is, so nothing takes its place before the user
// has answered (utils/pendingWork.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const del = vi.fn(async () => {});
let stored: unknown = { projectName: 'last time' };
vi.mock('idb-keyval', () => ({ del }));
vi.mock('../src/utils/autosaveImages', () => ({ readAutosave: async () => stored }));

let p: typeof import('../src/utils/pendingWork');
beforeEach(async () => {
	vi.resetModules();
	del.mockClear();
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
		expect(del).not.toHaveBeenCalled();
		expect(p.getPendingWork()).toEqual(stored);
	});

	it('recovered, the autosave stays until it is saved', async () => {
		await p.readPendingWork();
		p.askAboutPendingWork(() => {});
		expect(p.takePendingWork()).toEqual(stored);
		expect(p.getPendingWork()).toBeNull();
		expect(p.getPendingQuestion()).toBeNull();
		expect(del).not.toHaveBeenCalled();
	});

	it('given up, it is erased, and only then', async () => {
		await p.readPendingWork();
		p.discardPendingWork();
		expect(del).toHaveBeenCalledOnce();
		expect(p.getPendingWork()).toBeNull();
	});

	it('read once: afterwards the autosave is the open drawing, never offered nor erased by the welcome', async () => {
		await p.readPendingWork();
		p.takePendingWork();
		await p.readPendingWork();
		expect(p.getPendingWork()).toBeNull();
		p.discardPendingWork();
		expect(del).not.toHaveBeenCalled();
	});
});
