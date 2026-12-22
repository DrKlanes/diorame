// Self-test (bridge.ts): the user's files in the app, through the same objects and the same functions the app uses
// (src/platform/, utils/projectFile.ts, utils/galleryFolder.ts) and the real Swift plugin. What stands in for the user is
// the folder: the system's dialogs cannot be pressed from a test, so the app makes a folder of its own and hands its
// bookmark over as the dialog would. Not covered here, and said so in docs/ipad-app.md: the dialogs themselves, a folder
// outside the app (iCloud Drive, another provider) and «Open with» from the Files app.
import { createStore, get, set } from 'idb-keyval';
import { platform } from '../../../src/platform';
import { writeProjectFile, type ProjectFileHandle } from '../../../src/utils/projectFile';
import { discardEntry, renameEntry, walkFolder, GalleryOpError, type DirHandle } from '../../../src/utils/galleryFolder';
import { dismiss, openFile, sandbox, shot, sleep, step, Warn } from './bridge';
import { dialogs, hasText, label, waitFor } from './dom';
import { realDeliver } from './video';

const store = createStore('diorame-selftest-files', 'kv');
const EXAMPLE = '/examples/diorame_onboarding.dior';
/** The drawing written in run 1, read again in run 2 and handed to the app as «Open with»: the project takes this name. */
const OPENED = 'selftest-open';
const KEPT = 'kept for the listing';

async function hash(blob: Blob): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
	return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function folder(fresh: boolean): Promise<DirHandle> {
	const { bookmark, name } = await sandbox(fresh);
	const dir = await platform.files.fromStored<DirHandle>({ diorame: 'ipad-place', kind: 'directory', name, bookmark, rel: [] });
	if (!dir) throw new Error('the folder made for the test cannot be reached through its bookmark');
	return dir;
}

const names = async (dir: DirHandle) => (await walkFolder(dir)).map(e => e.name).sort().join(', ');
const entry = async (dir: DirHandle, name: string) => {
	const found = (await walkFolder(dir)).find(e => e.name === name);
	if (!found) throw new Error(`the folder does not list ${name}`);
	return found;
};

export async function filesFirst(): Promise<void> {
	let dir!: DirHandle;
	if (!await step('files-folder', async () => { dir = await folder(true); return `«${dir.name}» · lists: ${await names(dir) || 'nothing'}`; })) return;

	await step('files-write', async () => {
		const example = await (await fetch(EXAMPLE)).blob();
		const handle = await dir.getFileHandle(`${OPENED}.dior`, { create: true });
		const from = performance.now();
		await writeProjectFile(handle, example);
		const wrote = performance.now() - from;
		const back = await handle.getFile();
		const read = performance.now() - from - wrote;
		const sum = await hash(example);
		if (back.size !== example.size || await hash(back) !== sum) throw new Error(`wrote ${example.size} bytes, read back ${back.size}: not the same file`);
		await set('file', platform.files.toStored(handle), store);
		await set('folder', platform.files.toStored(dir), store);
		await set('hash', sum, store);
		return `${example.size} bytes written in ${wrote.toFixed(0)} ms, read back identical in ${read.toFixed(0)} ms`;
	}, 90_000);

	await step('files-save-over', async () => {
		const handle = await dir.getFileHandle('over.dior', { create: true });
		const sizes: number[] = [];
		for (const text of ['first, the long version of this file', 'second', '', KEPT]) {
			await writeProjectFile(handle, new Blob([text]));
			const now = await (await handle.getFile()).text();
			if (now !== text) throw new Error(`wrote «${text}», the file says «${now}»`);
			sizes.push(text.length);
		}
		return `longer, shorter, empty and again over the same file: ${sizes.join(' → ')} bytes`;
	});

	await step('files-rename', async () => {
		const over = await entry(dir, 'over.dior');
		const refused = await renameEntry(over, OPENED).then(() => false, err => err instanceof GalleryOpError);
		if (!refused) throw new Error('a rename onto a name already taken was not refused');
		const renamed = await renameEntry(over, 'renamed');
		const listed = await names(dir);
		if (listed !== `renamed.dior, ${OPENED}.dior`) throw new Error(`after the rename the folder lists: ${listed}`);
		if (await (await renamed.getFile()).text() !== KEPT) throw new Error('the renamed file lost its content');
		return `${listed} · a name already taken is refused`;
	});

	await step('files-discard', async () => {
		const discards = label('gallery.discardFolder');
		await discardEntry(await entry(dir, 'renamed.dior'), discards);
		const listed = await names(dir);
		if (listed !== `${OPENED}.dior`) throw new Error(`after the discard the folder lists: ${listed}`);
		const moved = await (await dir.getDirectoryHandle(discards)).getFileHandle('renamed.dior');
		if (await (await moved.getFile()).text() !== KEPT) throw new Error('the discarded file lost its content');
		return `moved into «${discards}», whole; the folder lists: ${listed}`;
	});

	await step('share-sheet', async () => {
		if (!realDeliver) throw new Warn('the platform had no way out to try');
		realDeliver(new Blob(['Diorame self-test']), 'diorame-selftest.txt');
		await sleep(2500);
		await shot('share-sheet');
		const shown = await dismiss();
		if (!shown) throw new Error('the share sheet did not come up');
		return `the system showed ${shown}`;
	});
}

/** After the restart: what IndexedDB kept is enough to reach the same file and the same folder, and to write there. */
export const filesAfterRestart = () => step('files-after-restart', async () => {
	const file = await platform.files.fromStored<ProjectFileHandle>(await get('file', store));
	const dir = await platform.files.fromStored<DirHandle>(await get('folder', store));
	if (!file || !dir) throw new Error(`back from IndexedDB: the file ${file ? 'yes' : 'NO'}, the folder ${dir ? 'yes' : 'NO'}`);
	const back = await file.getFile();
	if (await hash(back) !== await get('hash', store)) throw new Error('the file reached through the kept bookmark is not the one written');
	const listed = await names(dir);
	if (listed !== `${OPENED}.dior`) throw new Error(`the folder reached through the kept bookmark lists: ${listed}`);
	const fresh = await dir.getFileHandle('after-restart.dior', { create: true });
	await writeProjectFile(fresh, new Blob([KEPT]));
	if (await (await fresh.getFile()).text() !== KEPT) throw new Error('a file written after the restart does not read back');
	return `${back.name} · ${back.size} bytes, identical · the folder lists it and takes a new file`;
}, 90_000);

/** The drawing written in run 1 handed to the app as the system hands a file: it must open, under the file's name. */
export async function openWith(): Promise<string> {
	const { taken } = await openFile(`${OPENED}.dior`);
	if (!taken) throw new Error('the app did not take the file');
	const from = performance.now();
	const named = () => hasText(OPENED) || [...document.querySelectorAll('input')].some(i => i.value === OPENED);
	await waitFor(`the drawing open under the name «${OPENED}»`, () => dialogs().length === 0 && named(), 90_000, 250);
	return `open in ${((performance.now() - from) / 1000).toFixed(1)} s, named after its file`;
}
