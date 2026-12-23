// The last session's drawing where the platform keeps a safe copy (the iPad app): found there when IndexedDB lost its
// own, and given up in both places at once, or the next start would offer again what the user threw away.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let stored: unknown = undefined;
let broken = false;
vi.mock('idb-keyval', () => ({ del: vi.fn(async () => { stored = undefined; }) }));
vi.mock('../src/utils/autosaveImages', () => ({ readAutosave: async () => { if (broken) throw new Error('lost'); return stored; } }));

const IN_COPY = { projectName: 'in the copy' };
let kept: Blob | null;
let platform: typeof import('../src/platform')['platform'];
let p: typeof import('../src/utils/pendingWork');
beforeEach(async () => {
	vi.resetModules();
	stored = undefined;
	broken = false;
	kept = new Blob([JSON.stringify(IN_COPY)]);
	({ platform } = await import('../src/platform'));
	platform.autosaveCopy = { write: async blob => { kept = blob; }, read: async () => kept, clear: async () => { kept = null; } };
	p = await import('../src/utils/pendingWork');
});
afterEach(() => { platform.autosaveCopy = null; });

describe('the drawing of the last session and its safe copy', () => {
	it('is the autosave when there is one', async () => {
		stored = { projectName: 'in the autosave' };
		await p.readPendingWork();
		expect(p.getPendingWork()).toEqual(stored);
	});

	it.each([['empty', false], ['unreadable', true]])('comes from the copy when IndexedDB is %s', async (_, fails) => {
		broken = fails;
		await p.readPendingWork();
		expect(p.getPendingWork()).toEqual(IN_COPY);
	});

	it('recovered, the copy stays; given up, it goes too', async () => {
		await p.readPendingWork();
		p.takePendingWork();
		await new Promise(done => setTimeout(done));
		expect(kept).not.toBeNull();

		vi.resetModules();
		({ platform } = await import('../src/platform'));
		platform.autosaveCopy = { write: async blob => { kept = blob; }, read: async () => kept, clear: async () => { kept = null; } };
		p = await import('../src/utils/pendingWork');
		await p.readPendingWork();
		p.discardPendingWork();
		await new Promise(done => setTimeout(done));
		expect(kept).toBeNull();
	});
});
