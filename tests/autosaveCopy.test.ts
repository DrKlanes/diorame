// The safe copy of the autosave (src/utils/autosaveCopy.ts) against a place made of memory: when it is written, that a
// delete always wins over a copy still on its way, and that a platform without a place (the web) does nothing at all.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { platform } from '../src/platform';
import { clearAutosaveCopy, flushAutosaveCopy, noteAutosave, readAutosaveCopy } from '../src/utils/autosaveCopy';

const MINUTE = 60_000;

function place() {
	let kept: Blob | null = null;
	const log: string[] = [];
	let hold: Promise<void> | null = null;
	return {
		log,
		text: async () => (kept ? await kept.text() : null),
		set: (text: string | null) => { kept = text === null ? null : new Blob([text]); },
		/** The next write waits until the returned function is called. */
		slowNextWrite() { let go = () => {}; hold = new Promise(done => { go = done; }); return go; },
		copy: {
			async write(blob: Blob) { log.push('write'); const wait = hold; hold = null; await wait; kept = blob; },
			async read() { log.push('read'); return kept; },
			async clear() { log.push('clear'); kept = null; },
		},
	};
}

let at: ReturnType<typeof place>;
beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date'] });
	at = place();
	platform.autosaveCopy = at.copy;
	// The module remembers when it last copied: start every test from a clean, just-copied state.
	noteAutosave({ start: true });
	await flushAutosaveCopy();
	await clearAutosaveCopy();
	at.log.length = 0;
});
afterEach(() => { platform.autosaveCopy = null; vi.useRealTimers(); });

describe('the safe copy of the autosave', () => {
	it('on the web there is no place: nothing is written, read or deleted', async () => {
		platform.autosaveCopy = null;
		vi.setSystemTime(Date.now() + 10 * MINUTE);
		noteAutosave({ a: 1 });
		await flushAutosaveCopy();
		await clearAutosaveCopy();
		expect(await readAutosaveCopy()).toBeNull();
		expect(at.log).toEqual([]);
	});

	it('is written at most every five minutes while the app stays on screen, always with the newest autosave', async () => {
		vi.setSystemTime(Date.now() + 4 * MINUTE);
		noteAutosave({ n: 1 });
		noteAutosave({ n: 2 });
		await Promise.resolve();
		expect(at.log).toEqual([]); // four minutes after the last copy: both wait
		await flushAutosaveCopy(); // «leaving the screen»
		expect(at.log).toEqual(['write']);
		expect(await at.text()).toBe('{"n":2}');

		at.log.length = 0;
		vi.setSystemTime(Date.now() + 4 * MINUTE);
		noteAutosave({ n: 3 });
		await Promise.resolve();
		expect(at.log).toEqual([]); // four minutes after the last copy: it waits
		vi.setSystemTime(Date.now() + MINUTE);
		noteAutosave({ n: 4 });
		await clearlySettled();
		expect(at.log).toEqual(['write']);
		expect(await at.text()).toBe('{"n":4}');
	});

	it('leaving the screen copies what is waiting, once, and nothing if nothing changed', async () => {
		noteAutosave({ n: 1 });
		await flushAutosaveCopy();
		await flushAutosaveCopy();
		expect(at.log).toEqual(['write']);
	});

	it('a delete wins over a copy still being written, and over one that was waiting', async () => {
		const go = at.slowNextWrite();
		noteAutosave({ n: 1 });
		const writing = flushAutosaveCopy();
		noteAutosave({ n: 2 });
		const cleared = clearAutosaveCopy();
		go();
		await Promise.all([writing, cleared]);
		expect(at.log).toEqual(['write', 'clear']);
		expect(await at.text()).toBeNull();
		await flushAutosaveCopy();
		expect(at.log).toEqual(['write', 'clear']); // {n: 2} was dropped with the autosave
	});

	it('is read back as the autosave was written; anything unreadable is no copy', async () => {
		noteAutosave({ meta: { projectId: 'p' }, shapes: [1, 2], images: { i: { src: 'data:x', w: 1, h: 2 } } });
		await flushAutosaveCopy();
		expect(await readAutosaveCopy()).toEqual({ meta: { projectId: 'p' }, shapes: [1, 2], images: { i: { src: 'data:x', w: 1, h: 2 } } });
		for (const broken of ['{"shapes":', '', '7', 'null']) {
			at.set(broken);
			expect(await readAutosaveCopy()).toBeNull();
		}
		at.set(null);
		expect(await readAutosaveCopy()).toBeNull();
	});

	it('a place that fails does not break the autosave: the failure is said and the next copy goes through', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		at.copy.write = async () => { throw new Error('disk full'); };
		noteAutosave({ n: 1 });
		await expect(flushAutosaveCopy()).resolves.toBeUndefined();
		expect(warn).toHaveBeenCalled();
		at.copy.write = async blob => { at.set(await blob.text()); };
		noteAutosave({ n: 2 });
		await flushAutosaveCopy();
		expect(await at.text()).toBe('{"n":2}');
		warn.mockRestore();
	});
});

/** Lets the module's own queue (a copy started by noteAutosave) run to its end. */
async function clearlySettled(): Promise<void> {
	for (let i = 0; i < 10; i++) await Promise.resolve();
}
