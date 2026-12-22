// The platform seam (src/platform/types.ts), web side: what the app asked the browser directly before the seam existed
// is asked the same way through it. No behaviour is new here; a difference is a regression of the web.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { platform } from '../src/platform';
import { downloadBlob } from '../src/utils/downloadBlob';
import { canOverwriteFiles, pickOpenFile, pickSaveFile, type ProjectFileHandle } from '../src/utils/projectFile';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

const handle = (name: string) => ({ name }) as unknown as ProjectFileHandle;

describe('platform · the web', () => {
	it('is counted, is not forced to look installed, and its links point at the page itself', () => {
		vi.stubGlobal('window', { location: { origin: 'https://diorame.dumaker.com', pathname: '/' } });
		expect(platform.kind).toBe('web');
		expect(platform.analytics).toBe(true);
		expect(platform.alwaysStandalone).toBe(false);
		expect(platform.files.downloadSaves).toBe(true);
		expect(platform.publicPage()).toEqual({ origin: 'https://diorame.dumaker.com', pathname: '/' });
	});

	it('writes over a file only where the browser has both dialogs', () => {
		vi.stubGlobal('window', {});
		expect(canOverwriteFiles()).toBe(false);
		vi.stubGlobal('window', { showSaveFilePicker: () => {} });
		expect(canOverwriteFiles()).toBe(false);
		vi.stubGlobal('window', { showSaveFilePicker: () => {}, showOpenFilePicker: () => {} });
		expect(canOverwriteFiles()).toBe(true);
	});

	it('asks the save dialog for a .dior, in the folder of the linked file when there is one', async () => {
		const showSaveFilePicker = vi.fn(async () => handle('a.dior'));
		vi.stubGlobal('window', { showSaveFilePicker });
		const types = [{ description: 'Diorame', accept: { 'application/octet-stream': ['.dior'] } }];
		expect(await pickSaveFile('a.dior')).toEqual(handle('a.dior'));
		expect(showSaveFilePicker).toHaveBeenLastCalledWith({ id: 'diorame-projects', suggestedName: 'a.dior', types });
		const linked = handle('b.dior');
		await pickSaveFile('c.dior', linked);
		expect(showSaveFilePicker).toHaveBeenLastCalledWith({ id: 'diorame-projects', suggestedName: 'c.dior', types, startIn: linked });
	});

	it('asks the open dialog for one .dior or .json, and no file is null', async () => {
		const showOpenFilePicker = vi.fn(async () => [handle('a.dior')]);
		vi.stubGlobal('window', { showOpenFilePicker });
		expect(await pickOpenFile()).toEqual(handle('a.dior'));
		expect(showOpenFilePicker).toHaveBeenLastCalledWith({
			id: 'diorame-projects', multiple: false,
			types: [{ description: 'Diorame', accept: { 'application/octet-stream': ['.dior'], 'application/json': ['.json'] } }],
		});
		showOpenFilePicker.mockResolvedValueOnce([]);
		expect(await pickOpenFile()).toBeNull();
	});

	it('picks a folder to read and write, where the browser can', async () => {
		vi.stubGlobal('window', {});
		expect(platform.files.canPickFolder()).toBe(false);
		const showDirectoryPicker = vi.fn(async () => ({ kind: 'directory', name: 'dibujos' }));
		vi.stubGlobal('window', { showDirectoryPicker });
		expect(platform.files.canPickFolder()).toBe(true);
		expect(await platform.files.pickFolder()).toEqual({ kind: 'directory', name: 'dibujos' });
		expect(showDirectoryPicker).toHaveBeenLastCalledWith({ id: 'diorame-galeria', mode: 'readwrite' });
	});

	it('keeps a file between visits as the very object the browser gave', async () => {
		const file = handle('a.dior');
		expect(platform.files.toStored(file)).toBe(file);
		expect(await platform.files.fromStored(file)).toBe(file);
	});

	it('takes the files the system hands over from the window, if it has a queue', () => {
		vi.stubGlobal('window', {});
		expect(platform.files.launchQueue()).toBeUndefined();
		const launchQueue = { setConsumer: () => {} };
		vi.stubGlobal('window', { launchQueue });
		expect(platform.files.launchQueue()).toBe(launchQueue);
	});

	it('downloadBlob: an anchor in the document, clicked, and the address let go only 200 ms later', () => {
		const calls: string[] = [];
		const body = {
			appendChild: () => { calls.push('append'); link.parentNode = body; },
			removeChild: () => { calls.push('remove'); link.parentNode = null; },
		};
		const link = { href: '', download: '', style: { display: '' }, parentNode: null as unknown, click: () => calls.push(`click ${link.download} ${link.href}`) };
		vi.stubGlobal('document', { createElement: (tag: string) => { calls.push(`create ${tag}`); return link; }, body });
		vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:made');
		vi.spyOn(URL, 'revokeObjectURL').mockImplementation(url => { calls.push(`revoke ${url}`); });
		vi.useFakeTimers();

		downloadBlob(new Blob(['x']), 'dibujo.png');
		expect(calls).toEqual(['create a', 'append', 'click dibujo.png blob:made']);
		expect(link.style.display).toBe('none');
		vi.advanceTimersByTime(199);
		expect(calls).toHaveLength(3);
		vi.advanceTimersByTime(1);
		expect(calls.slice(3)).toEqual(['remove', 'revoke blob:made']);
	});
});
