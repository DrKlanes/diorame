import { test, expect, type App } from './app';

test('work left unsaved is offered on the next visit', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const autosaved = () => app.page.evaluate(() => new Promise<boolean>(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(false); return; }
			const get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
			get.onsuccess = () => { db.close(); resolve(get.result.length > 0); };
		};
	}));
	await expect.poll(autosaved, { timeout: 15_000 }).toBe(true);

	await app.page.reload();
	await app.button('Continuar trabajo anterior').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
	expect((await app.save('recuperado')).shapes).toHaveLength(1);
});

/** A disk that takes `delays[n]` ms for its write number n. Not a real file handle: with one, the browser of the CI closed itself on the reload. */
async function slowDisk(app: App, delays: number[]) {
	await app.page.addInitScript(delays => {
		let writes = 0;
		const handle = {
			kind: 'file', name: 'lento.dior',
			queryPermission: async () => 'granted', requestPermission: async () => 'granted', isSameEntry: async () => true,
			getFile: async () => new File([sessionStorage.getItem('lento.dior') ?? ''], 'lento.dior'),
			createWritable: async () => {
				const delay = delays[Math.min(writes++, delays.length - 1)];
				await new Promise(resolve => { setTimeout(resolve, delay); });
				let text = '';
				return {
					write: async (data: BodyInit) => { text += await new Response(data).text(); },
					close: async () => sessionStorage.setItem('lento.dior', text),
					abort: async () => {},
				};
			},
		};
		Object.assign(window, { showOpenFilePicker: async () => [handle], showSaveFilePicker: async () => handle });
	}, delays);
	return () => app.page.evaluate(() => JSON.parse(sessionStorage.getItem('lento.dior') ?? '{"shapes":[]}').shapes.length as number);
}

// The file was written with one stroke, the app called itself saved, and the second one was lost on closing.
test('a stroke drawn while the file is being written is not taken as saved', async ({ app }) => {
	const strokesInFile = await slowDisk(app, [1500]);
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.page.keyboard.press('Control+s');
	await app.nameIt('lento');
	await app.stroke([500, 500], [800, 470]);
	await expect.poll(strokesInFile, { timeout: 15_000 }).toBe(1);

	await app.page.waitForTimeout(3000); // past the next autosave
	await app.page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.page.keyboard.press('Control+s');
	await expect.poll(strokesInFile, { timeout: 15_000 }).toBe(2);
});

// Both were written at once, and the older one, slower, landed on top of the newer.
test('saving again while a slow save is under way leaves the last drawing in the file', async ({ app }) => {
	const strokesInFile = await slowDisk(app, [0, 2500, 0]);
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.page.keyboard.press('Control+s');
	await app.nameIt('lento');
	await expect.poll(strokesInFile).toBe(1);

	await app.stroke([500, 500], [800, 470]);
	await app.page.keyboard.press('Control+s');
	await app.page.waitForTimeout(500);
	await app.stroke([500, 600], [800, 570]);
	await app.page.keyboard.press('Control+s');
	await app.page.waitForTimeout(4000); // both writes over
	expect(await strokesInFile()).toBe(3);
});
