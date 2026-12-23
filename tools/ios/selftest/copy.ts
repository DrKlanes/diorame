// Self-test (bridge.ts): the safe copy of the autosave (src/utils/autosaveCopy.ts), a file of the app's own. Run 1 brings
// it up to date as leaving the screen would; run 2 finds it after the restart, and finds it still there once the autosave
// has been restored: that work is unsaved until the user saves it (v3.32.6). That it is read only when IndexedDB is empty is fixed in tests/autosaveCopy.test.ts and in one line of
// src/utils/pendingWork.ts: emptying the web view's storage from here would also empty what the rest of this test relies on.
import { get } from 'idb-keyval';
import { AUTOSAVE_KEY } from '../../../src/utils/pendingWork';
import { platform } from '../../../src/platform';
import { flushAutosaveCopy, readAutosaveCopy } from '../../../src/utils/autosaveCopy';
import { sleep, step } from './bridge';

const shapesOf = (data: unknown): number => {
	const shapes = (data as { shapes?: unknown } | null)?.shapes;
	return Array.isArray(shapes) ? shapes.length : -1;
};

export const copyWritten = () => step('autosave-copy', async () => {
	if (!platform.autosaveCopy) throw new Error('this build has no place for the copy');
	const from = performance.now();
	await flushAutosaveCopy();
	const ms = performance.now() - from;
	const blob = await platform.autosaveCopy.read();
	if (!blob) throw new Error('no copy after bringing it up to date');
	const shapes = shapesOf(JSON.parse(await blob.text()));
	if (shapes < 1) throw new Error('the copy holds no drawing');
	return `${blob.size} bytes, ${shapes} shapes${ms > 5 ? `, written in ${ms.toFixed(0)} ms` : ' (already up to date)'}`;
}, 60_000);

export const copyAfterRestart = () => step('autosave-copy-after-restart', async () => {
	const shapes = shapesOf(await readAutosaveCopy());
	if (shapes < 1) throw new Error('the copy did not survive the restart');
	return `${shapes} shapes`;
});

export const keptAfterRestore = () => step('autosave-kept', async () => {
	await sleep(500);
	if (shapesOf(await get(AUTOSAVE_KEY)) < 1) throw new Error('the work was recovered, not saved, and the autosave is gone');
	if (!await platform.autosaveCopy?.read()) throw new Error('the work was recovered, not saved, and the safe copy is gone');
	return 'recovered work stays in the autosave and in its copy until it is saved';
});
