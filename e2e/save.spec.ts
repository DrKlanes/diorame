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
	await app.page.addInitScript(() => {
		const slow = FileSystemFileHandle.prototype.createWritable;
		FileSystemFileHandle.prototype.createWritable = async function (...args) {
			await new Promise(resolve => { setTimeout(resolve, 1500); });
			return slow.apply(this, args);
		};
		Object.assign(window, {
			showOpenFilePicker: async () => [],
			showSaveFilePicker: async () => (await navigator.storage.getDirectory()).getFileHandle('lento.dior', { create: true }),
		});
	});
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.page.keyboard.press('Control+s');
	await app.nameIt('lento');
	await app.stroke([500, 500], [800, 470]);

	const strokesInFile = () => app.page.evaluate(async () => {
		const file = await (await (await navigator.storage.getDirectory()).getFileHandle('lento.dior')).getFile();
		return file.size ? JSON.parse(await file.text()).shapes.length : 0;
	});
	await expect.poll(strokesInFile, { timeout: 15_000 }).toBe(1);

	await app.page.waitForTimeout(3000); // past the next autosave
	await app.page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.page.keyboard.press('Control+s');
	await expect.poll(strokesInFile, { timeout: 15_000 }).toBe(2);
});
