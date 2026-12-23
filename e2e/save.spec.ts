import { test, expect } from './app';

test('work left unsaved is offered on the next visit', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const autosaved = () => app.page.evaluate(() => new Promise<boolean>(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(false); return; }
			const get = db.transaction('keyval').objectStore('keyval').get('diorame-autosave-v1');
			get.onsuccess = () => { db.close(); resolve(!!get.result); };
		};
	}));
	await expect.poll(autosaved, { timeout: 15_000 }).toBe(true);

	await app.page.reload();
	await app.button('Continuar trabajo anterior').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
	expect((await app.save('recuperado')).shapes).toHaveLength(1);
});

// v3.32.12: the file was written with one stroke, the app called itself saved, and the second one was lost on closing.
test('a stroke drawn while the file is being written is not taken as saved', async ({ app }) => {
	// A disk that takes 1.5 s to write. Not a real file handle: with one, the browser of the CI closed itself on the reload.
	await app.page.addInitScript(() => {
		const handle = {
			kind: 'file', name: 'lento.dior',
			queryPermission: async () => 'granted', requestPermission: async () => 'granted', isSameEntry: async () => true,
			getFile: async () => new File([sessionStorage.getItem('lento.dior') ?? ''], 'lento.dior'),
			createWritable: async () => {
				await new Promise(resolve => { setTimeout(resolve, 1500); });
				let text = '';
				return {
					write: async (data: BodyInit) => { text += await new Response(data).text(); },
					close: async () => sessionStorage.setItem('lento.dior', text),
					abort: async () => {},
				};
			},
		};
		Object.assign(window, { showOpenFilePicker: async () => [handle], showSaveFilePicker: async () => handle });
	});
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.page.keyboard.press('Control+s');
	await app.nameIt('lento');
	await app.stroke([500, 500], [800, 470]);

	const strokesInFile = () => app.page.evaluate(() => JSON.parse(sessionStorage.getItem('lento.dior') ?? '{"shapes":[]}').shapes.length);
	await expect.poll(strokesInFile, { timeout: 15_000 }).toBe(1);

	await app.page.waitForTimeout(3000); // past the next autosave
	await app.page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.page.keyboard.press('Control+s');
	await expect.poll(strokesInFile, { timeout: 15_000 }).toBe(2);
});
