// The ways a drawing used to be lost without a word (docs/guardado-seguro.md): each one, done as a person would.
import { test, expect, contentOf, type App } from './app';

/** What the autosave holds: how many shapes, 0 with none. */
const autosaved = (app: App) => app.page.evaluate(() => new Promise<number>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
		const get = db.transaction('keyval').objectStore('keyval').get('diorame-autosave-v1');
		get.onsuccess = () => { db.close(); resolve(get.result?.shapes.length ?? 0); };
	};
}));

/** What is on the canvas after recovering the last session's drawing, which has a name already or gets this one. */
async function recovered(app: App, name?: string) {
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	return app.save(name);
}

// The write was asked for, and the page went before the database had closed it.
test('leaving right after a stroke keeps the stroke', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await expect.poll(() => autosaved(app), { timeout: 15_000 }).toBe(1);
	await app.stroke([500, 500], [800, 470]);
	await page.reload();
	expect((await recovered(app, 'recuperado')).shapes).toHaveLength(2);
});

// With a heavy drawing in the autosave, reading it takes a while: until then the app went on as if there were none.
for (const way of ['the example scene', 'a picture dropped on the window']) {
	test(`${way}, chosen before the last session's drawing has been read, asks about it first`, async ({ app, page }) => {
		await app.startDrawing();
		await app.stroke([500, 350], [800, 380]);
		await expect.poll(() => autosaved(app), { timeout: 15_000 }).toBe(1);
		await page.addInitScript(() => {
			const get = IDBObjectStore.prototype.get;
			IDBObjectStore.prototype.get = function (this: IDBObjectStore, key: IDBValidKey) {
				if (key !== 'diorame-autosave-v1' || performance.now() > 2500) return get.call(this, key);
				const { name, transaction: { db } } = this;
				const late = {} as IDBRequest;
				setTimeout(() => {
					const request = get.call(db.transaction(name).objectStore(name), key);
					request.onsuccess = event => { Object.assign(late, { result: request.result }); late.onsuccess?.(event); };
				}, 2500);
				return late;
			} as typeof get;
		});
		await page.reload();
		await expect(app.button('Empezar a dibujar')).toBeVisible();
		if (way === 'the example scene') await app.button('Cargar escena de ejemplo').click();
		else await page.evaluate(async () => {
			const canvas = new OffscreenCanvas(40, 40);
			canvas.getContext('2d')!.fillRect(5, 5, 30, 30);
			const dataTransfer = new DataTransfer();
			dataTransfer.items.add(new File([await canvas.convertToBlob()], 'foto.png', { type: 'image/png' }));
			window.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
		});
		await page.getByRole('button', { name: 'Recuperarlo' }).click();
		await app.canvasInReach();
		expect((await app.save('recuperado')).shapes).toHaveLength(1);
	});
}

const texts = (dior: { shapes: { type: string }[] }) => dior.shapes.flatMap(s => (s.type === 'text' ? [(s as unknown as { text: string }).text] : []));

/** The Text tool, a click on the canvas, and the words, without «Listo». */
async function type(app: App, at: [number, number], words: string) {
	await app.page.keyboard.press('t');
	await app.page.mouse.click(...at);
	await app.page.keyboard.type(words);
}

// Until «Listo» the words were in neither the file nor the autosave, and the app said «Proyecto guardado».
test('a text still being typed is in the file and in the autosave', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await type(app, [600, 500], 'Uno');
	const download = page.waitForEvent('download');
	await app.button('Guardar una copia').or(page.getByRole('button', { name: /^Guardar/ })).first().click();
	await app.nameIt('texto');
	expect(texts(JSON.parse((await contentOf(await download)).toString('utf8')))).toEqual(['Uno']);

	await type(app, [600, 600], 'Dos');
	await expect.poll(() => autosaved(app), { timeout: 15_000 }).toBe(3);
	await page.reload();
	expect(texts(await recovered(app))).toEqual(['Uno', 'Dos']);
});

test('a text left open does not follow into a new drawing', async ({ app, page }) => {
	await app.startDrawing();
	await type(app, [600, 500], 'Uno');
	await app.button('Nuevo').click();
	await app.button('Borrar').click();
	await expect(page.locator('textarea')).toHaveCount(0);
});

// It opened an empty text in the new spot, and the words in the first one were gone.
test('clicking elsewhere while typing leaves the text where it was', async ({ app, page }) => {
	await app.startDrawing();
	await type(app, [600, 500], 'Uno');
	await page.mouse.click(600, 650);
	await page.keyboard.type('Dos');
	await app.button('Listo').click();
	expect(texts(await app.save('textos'))).toEqual(['Uno', 'Dos']);
});

/** The reading of a .dior takes `ms`, as with a heavy one. */
const slowToRead = (app: App, ms: number) => app.page.route(/diorLoad\.worker/, async route => {
	await new Promise(resolve => { setTimeout(resolve, ms); });
	await route.continue();
});
const unsavedChanges = (app: App) => app.page.getByText('Cambios sin guardar');

// The welcome steps aside for a slow file, and the card pressed in it remembered the drawing as it was then.
test('a change made while a recent file opens is asked about', async ({ app, page }) => {
	await page.addInitScript(() => {
		const file = async (name: string) => (await navigator.storage.getDirectory()).getFileHandle(name, { create: true });
		Object.assign(window, { showSaveFilePicker: (o: { suggestedName: string }) => file(o.suggestedName), showOpenFilePicker: async () => [] });
	});
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await page.keyboard.press('Control+s');
	await app.nameIt('uno');
	await expect(page.getByText('Proyecto guardado')).toBeVisible();

	await slowToRead(app, 3000);
	await page.keyboard.press('Shift+?');
	await page.getByRole('dialog').getByRole('button', { name: /^uno/ }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await page.keyboard.press(']'); // a new layer
	await expect(unsavedChanges(app)).toBeVisible({ timeout: 10_000 });
});
