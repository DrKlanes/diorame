// The ways a drawing used to be lost without a word (docs/guardado-seguro.md): each one, done as a person would.
import { test, expect, contentOf, type App } from './app';

/** What the autosave holds: how many shapes, 0 with none. */
const autosaved = (app: App) => app.page.evaluate(() => new Promise<number>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
		const get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
		get.onsuccess = () => { db.close(); resolve(get.result[0]?.shapes.length ?? 0); };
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
				if (!String(key).startsWith('diorame-copy:') || performance.now() > 2500) return get.call(this, key);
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
		if (way === 'the example scene') await app.button('Escena de ejemplo').click();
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

/** The Text tool, a click on the canvas, and the words, without «Listo». The field is waited for, as a person does: the first
 *  time it comes in a file of its own, and words typed a few milliseconds after the click go nowhere. */
async function type(app: App, at: [number, number], words: string) {
	await app.page.keyboard.press('t');
	await app.page.mouse.click(...at);
	await expect(app.page.locator('textarea')).toBeFocused();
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
	await app.startNew();
	await app.button('Borrar').click();
	await expect(page.locator('textarea')).toHaveCount(0);
});

// It opened an empty text in the new spot, and the words in the first one were gone.
test('clicking elsewhere while typing leaves the text where it was', async ({ app, page }) => {
	await app.startDrawing();
	await type(app, [600, 500], 'Uno');
	await page.mouse.click(600, 300);
	await page.keyboard.type('Dos');
	await app.button('Listo').click();
	expect(texts(await app.save('textos'))).toEqual(['Uno', 'Dos']);
});

/** The reading of a .dior takes `ms`, as with a heavy one. */
const slowToRead = (app: App, ms: number) => app.page.route(/diorLoad\.worker/, async route => {
	await new Promise(resolve => { setTimeout(resolve, ms); });
	await route.continue();
});
/** A blank sheet with `n` strokes, as a file. */
const drawing = (n: number, meta?: object) => ({
	totalLayers: 1, projectName: 'fabricado', ...(meta ? { meta } : {}),
	shapes: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, color: '#1a1a1a', zIndex: 0, points: [{ x: -200, y: i * 40 }, { x: 200, y: i * 40 }, { x: 200, y: i * 40 + 20 }] })),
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

// It ended up in the drawing that had just opened.
test('a stroke under way when a file finishes opening stays in its own drawing', async ({ app, page }) => {
	await slowToRead(app, 500);
	await app.startDrawing();
	// Dropped on the window: from the gallery, the sheet is out of reach until the file is in.
	await page.evaluate(text => {
		const dataTransfer = new DataTransfer();
		dataTransfer.items.add(new File([text], 'otro.dior'));
		document.body.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
	}, JSON.stringify(drawing(5)));
	await page.mouse.move(500, 350);
	await page.mouse.down();
	await page.mouse.move(600, 360, { steps: 5 });
	await page.waitForTimeout(1500);
	await page.mouse.move(800, 380, { steps: 5 });
	await page.mouse.up();
	await expect(unsavedChanges(app)).toBeVisible();
	await app.button('Cancelar').click();
	await app.canvasInReach();
	expect((await app.save('mío')).shapes).toHaveLength(1);
});

/** Files whose first write takes `ms` from the moment `slow()` is called. `open` is the one the open dialog gives; the save
 *  dialog gives the one it suggests, or the one last given to `pick`. */
async function disk(app: App, files: Record<string, object>, ms: number) {
	await app.page.addInitScript(({ files, ms }) => {
		const w = window as unknown as { content: Record<string, string>; open: string; pick: string; wait: number };
		Object.assign(w, { content: files, open: '', pick: '', wait: 0 });
		const handle = (name: string) => ({
			kind: 'file', name, queryPermission: async () => 'granted', requestPermission: async () => 'granted', isSameEntry: async () => false,
			getFile: async () => new File([w.content[name] ?? ''], name),
			createWritable: async () => {
				const wait = w.wait;
				w.wait = 0;
				await new Promise(resolve => { setTimeout(resolve, wait ? ms : 0); });
				let text = '';
				return { write: async (data: BodyInit) => { text += await new Response(data).text(); }, close: async () => { w.content[name] = text; }, abort: async () => {} };
			},
		});
		Object.assign(window, { showOpenFilePicker: async () => [handle(w.open)], showSaveFilePicker: async (o: { suggestedName: string }) => handle(w.pick || o.suggestedName) });
	}, { files: Object.fromEntries(Object.entries(files).map(([name, content]) => [name, JSON.stringify(content)])), ms });
	return {
		open: async (name: string) => {
			await app.page.evaluate(name => { (window as unknown as { open: string }).open = name; }, name);
			await app.page.keyboard.press('Control+o');
			await app.button('Abrir archivo…').dispatchEvent('click');
		},
		pick: (name: string) => app.page.evaluate(name => { (window as unknown as { pick: string }).pick = name; }, name),
		text: (name: string) => app.page.evaluate(name => (window as unknown as { content: Record<string, string> }).content[name] ?? '', name),
		slow: () => app.page.evaluate(() => { (window as unknown as { wait: number }).wait = 1; }),
		shapes: (name: string) => app.page.evaluate(name => JSON.parse((window as unknown as { content: Record<string, string> }).content[name] ?? '{"shapes":[]}').shapes.length as number, name),
	};
}

test('nor does it with «Guardar antes», when the save ends in the middle of the stroke', async ({ app, page }) => {
	const files = await disk(app, { 'otro.dior': drawing(5) }, 2000);
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await page.keyboard.press('Control+s');
	await app.nameIt('mío');
	await expect.poll(() => files.shapes('mío.dior')).toBe(1);
	await app.stroke([500, 500], [800, 470]);
	await files.slow();
	await files.open('otro.dior');
	await app.button('Guardar antes').click();
	await app.canvasInReach();
	await page.mouse.move(500, 600);
	await page.mouse.down();
	await page.mouse.move(600, 610, { steps: 5 });
	await expect.poll(() => files.shapes('mío.dior'), { timeout: 10_000 }).toBe(2);
	await page.waitForTimeout(500);
	await page.mouse.move(800, 620, { steps: 5 });
	await page.mouse.up();
	await expect(unsavedChanges(app)).toBeVisible();
});

// Copies of a drawing share its identity: the save took the one just opened for its own, and wrote it over the newer file.
test('a save still waiting never writes another copy of the drawing over the file', async ({ app, page }) => {
	const meta = { projectId: 'the-same-drawing', version: 3, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: null, derivedFrom: null };
	const files = await disk(app, { 'nuevo.dior': drawing(5, meta), 'viejo.dior': drawing(2, meta) }, 3000);
	await app.startDrawing();
	await files.open('nuevo.dior');
	await expect(page.getByText('5 formas')).toBeVisible();
	await app.canvasInReach();
	await app.stroke([500, 350], [800, 380]);
	await files.slow();
	await page.keyboard.press('Control+s');
	await page.waitForTimeout(200);
	await page.keyboard.press('Control+s');
	await files.open('viejo.dior');
	await app.button('Abrir igualmente').click();
	await page.waitForTimeout(4500); // both writes over
	expect([await files.shapes('nuevo.dior'), await files.shapes('viejo.dior')]).toEqual([6, 2]);
	// And «Guardar» goes on writing the open one to its own file.
	await page.keyboard.press('Control+s');
	await page.waitForTimeout(500);
	expect([await files.shapes('nuevo.dior'), await files.shapes('viejo.dior')]).toEqual([6, 2]);
});

// Below 768 px the phone screen takes the place of the editor, and the autosave went with it (Split View on an iPad).
test('narrowing the window right after a stroke keeps the stroke', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await page.setViewportSize({ width: 600, height: 900 });
	await expect.poll(() => autosaved(app), { timeout: 5000 }).toBe(1);
});

// It dropped what this version does not know, in the original and without a word.
test('a file from a newer version is not written over: «Guardar» asks where', async ({ app, page }) => {
	const newer = { ...drawing(3), nuevoCampo: { algo: 1 } };
	const files = await disk(app, { 'futuro.dior': newer }, 0);
	await app.startDrawing();
	await files.open('futuro.dior');
	await expect(page.getByText('3 formas')).toBeVisible();
	await app.canvasInReach();
	await app.stroke([500, 350], [800, 380]);
	await files.pick('elegido.dior');
	await page.keyboard.press('Control+s');
	await expect.poll(() => files.shapes('elegido.dior')).toBe(4);
	expect(JSON.parse(await files.text('futuro.dior'))).toEqual(newer);
	// From then on that is its file, and nothing is asked again.
	await files.pick('otro.dior');
	await app.stroke([500, 500], [800, 520]);
	await page.keyboard.press('Control+s');
	await expect.poll(() => files.shapes('elegido.dior')).toBe(5);
	expect(await files.shapes('otro.dior')).toBe(0);
});

/** Every .dior weighs `mb` more than it does: the real thing takes ten pictures of noise. */
const heavier = (app: App, mb: number) => app.page.addInitScript(mb => {
	const { get } = Object.getOwnPropertyDescriptor(Blob.prototype, 'size')!;
	Object.defineProperty(Blob.prototype, 'size', { get(this: Blob) {
		return get!.call(this) + (this.type === 'application/octet-stream' || /\.dior$/.test((this as File).name ?? '') ? mb * 1024 * 1024 : 0);
	} });
}, mb);

test('a file of 200 MB opens on a computer', async ({ app, page }) => {
	await heavier(app, 200);
	const files = await disk(app, { 'pesado.dior': drawing(3) }, 0);
	await app.startDrawing();
	await files.open('pesado.dior');
	await expect(page.getByText('3 formas')).toBeVisible();
});

// It said «Proyecto guardado», erased the safety copy and then refused to open the file.
test('saved in a file too big to open, the drawing keeps its safety copy', async ({ app, page }) => {
	await heavier(app, 401);
	const files = await disk(app, {}, 0);
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await page.keyboard.press('Control+s');
	await app.nameIt('enorme');
	await expect(page.getByText('Proyecto guardado')).toBeVisible();
	expect(await files.shapes('enorme.dior')).toBe(1);
	await page.waitForTimeout(500);
	await page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
});

test.describe('on an iPad', () => {
	test.use({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
	test('a file of 200 MB is still refused, and the notice says how much it can weigh', async ({ app, page }) => {
		await heavier(app, 200);
		const files = await disk(app, { 'pesado.dior': drawing(3) }, 0);
		await app.startDrawing();
		await files.open('pesado.dior');
		await expect(page.getByText('El tamaño máximo es 150 MB')).toBeVisible();
	});
});
