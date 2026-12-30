// Saving on an iPad, where Safari asks about a download after the app has gone on (docs/guardado-seguro.md, 11): the system's sheet is played
// here, and answers what each test tells it.
import { test, expect, type App } from './app';

test.use({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });

type Sheet = { names: string[]; shapes: number[]; end: ((error?: string) => void) | null; late: number };
/** `late`: how many times it is asked for too late after the press. */
async function sheet(app: App, { late = 0, takes = true } = {}) {
	await app.page.addInitScript(({ late, takes }) => {
		const w = window as unknown as { sheet: Sheet };
		w.sheet = { names: [], shapes: [], end: null, late };
		Object.assign(navigator, {
			canShare: () => takes,
			share: async ({ files }: { files: File[] }) => {
				if (w.sheet.end) throw new DOMException('one at a time', 'InvalidStateError');
				if (w.sheet.late-- > 0) throw new DOMException('no recent press', 'NotAllowedError');
				await new Promise<void>((resolve, reject) => {
					w.sheet.end = error => { w.sheet.end = null; if (error) reject(new DOMException('', error)); else resolve(); };
					void files[0].text().then(text => { w.sheet.names.push(files[0].name); w.sheet.shapes.push(JSON.parse(text).shapes.length); });
				});
			},
		});
	}, { late, takes });
	return {
		opened: (times: number) => expect.poll(() => app.page.evaluate(() => (window as unknown as { sheet: Sheet }).sheet.names.length)).toBe(times),
		shapes: () => app.page.evaluate(() => (window as unknown as { sheet: Sheet }).sheet.shapes),
		/** Safari closed it and never said so: another one can open. What it returns answers at last. */
		forget: async () => {
			const answer = await app.page.evaluateHandle(() => { const { sheet } = window as unknown as { sheet: Sheet }, { end } = sheet; sheet.end = null; return end!; });
			return () => answer.evaluate(end => { const { sheet } = window as unknown as { sheet: Sheet }, now = sheet.end; end(); sheet.end = now; });
		},
		end: (error?: string) => app.page.evaluate(error => (window as unknown as { sheet: Sheet }).sheet.end!(error), error),
	};
}
const says = (app: App, words: string) => app.page.getByText(words, { exact: true });
const newInterface = (app: App) => app.page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
const keySays = (app: App) => app.page.locator('.nu-file [data-key="save"]').getAttribute('data-saved');

async function drawAndSave(app: App) {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.page.keyboard.press('Control+s');
	await app.nameIt('mío');
}
/** Another file, with this drawing still unsaved. */
async function openAnother(app: App) {
	await app.page.keyboard.press('Control+o');
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Abrir archivo…').click();
	const shapes = Array.from({ length: 5 }, (_, i) => ({ id: `s${i}`, color: '#1a1a1a', zIndex: 0, points: [{ x: -200, y: i * 40 }, { x: 200, y: i * 40 }, { x: 200, y: i * 40 + 20 }] }));
	await (await chooser).setFiles({ name: 'otro.dior', mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify({ totalLayers: 1, projectName: 'otro', shapes })) });
}

test('it is saved when the sheet says so, not before, and the safety copy stays', async ({ app, page }) => {
	await newInterface(app);
	const system = await sheet(app);
	await drawAndSave(app);
	await system.opened(1);
	await page.waitForTimeout(500);
	await expect(says(app, 'Proyecto guardado')).toHaveCount(0);
	expect(await keySays(app)).toBe('unsaved');
	await system.end();
	await expect(says(app, 'Proyecto guardado')).toBeVisible();
	await expect.poll(() => keySays(app)).toBe('saved');
	await page.waitForTimeout(1000);
	await page.reload();
	await app.button('Continuar trabajo anterior').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
});

test('given up, nothing is said and it is still unsaved', async ({ app, page }) => {
	await newInterface(app);
	const system = await sheet(app);
	await drawAndSave(app);
	await system.opened(1);
	await system.end('AbortError');
	await page.waitForTimeout(500);
	await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
	expect(await keySays(app)).toBe('unsaved');
	// And it can be asked for again.
	await page.keyboard.press('Control+s');
	await system.opened(2);
	await system.end();
	await expect(says(app, 'Proyecto guardado')).toBeVisible();
});

test('given up in the middle of «Guardar antes», the other drawing does not open', async ({ app, page }) => {
	const system = await sheet(app);
	await drawAndSave(app);
	await system.opened(1);
	await system.end('AbortError');
	await openAnother(app);
	await app.button('Guardar antes').click();
	await system.opened(2);
	await system.end('AbortError');
	await page.waitForTimeout(500);
	await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
	// Nor later, with a save that has nothing to do with it.
	await page.keyboard.press('Control+s');
	await system.opened(3);
	await system.end();
	await expect(says(app, 'Proyecto guardado')).toBeVisible();
	await page.waitForTimeout(500);
	await expect(says(app, '5 formas')).toHaveCount(0);
	expect(await system.shapes()).toEqual([1, 1, 1]);
});

test('with the press too old, the file waits for another one, and «Guardar antes» with it', async ({ app, page }) => {
	const system = await sheet(app, { late: 2 });
	await drawAndSave(app);
	const ready = page.locator('[data-sonner-toast]').filter({ hasText: 'Listo para guardar' });
	await expect(ready).toBeVisible();
	// It would stay on top of the gallery: it gives way to it, and to the save that comes next.
	await openAnother(app);
	await expect(ready).toHaveCount(0);
	await app.button('Guardar antes').click();
	await expect(ready).toHaveCount(1);
	await app.canvasInReach();
	await page.waitForTimeout(3000); // it does not leave by itself
	await ready.getByRole('button', { name: 'Guardar', exact: true }).click();
	await system.opened(1);
	await expect(says(app, '5 formas')).toHaveCount(0);
	await system.end();
	await expect(says(app, 'Proyecto guardado')).toBeVisible();
	await expect(says(app, '5 formas')).toBeVisible();
	await expect(ready).toHaveCount(0);
});

test('the notice of a file that waits, closed, gives up the «Guardar antes» too', async ({ app, page }) => {
	const system = await sheet(app, { late: 1 });
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await openAnother(app);
	await app.button('Guardar antes').click();
	await app.nameIt('mío');
	await page.locator('[data-sonner-toast]').filter({ hasText: 'Listo para guardar' }).locator('[data-close-button]').click();
	await page.keyboard.press('Control+s');
	await system.opened(1);
	await system.end();
	await expect(says(app, 'Proyecto guardado')).toBeVisible();
	await page.waitForTimeout(500);
	await expect(says(app, '5 formas')).toHaveCount(0);
});

test('what is drawn with the sheet open is unsaved, and there are never two sheets', async ({ app, page }) => {
	await newInterface(app);
	const system = await sheet(app);
	await drawAndSave(app);
	await system.opened(1);
	await app.stroke([500, 500], [800, 470]);
	await page.keyboard.press('Control+s');
	await page.waitForTimeout(800);
	await system.end();
	await expect(says(app, 'Proyecto guardado')).toBeVisible();
	await page.waitForTimeout(500);
	expect(await keySays(app)).toBe('unsaved');
	expect(await system.shapes()).toEqual([1]);
	await page.keyboard.press('Control+s');
	await system.opened(2);
	await system.end();
	await expect.poll(() => keySays(app)).toBe('saved');
	expect(await system.shapes()).toEqual([1, 2]);
});

test('without a sheet for the file it is downloaded, and it does not say that it is saved', async ({ app, page }) => {
	await newInterface(app);
	await sheet(app, { takes: false });
	const download = page.waitForEvent('download');
	await drawAndSave(app);
	expect((await download).suggestedFilename()).toMatch(/^mío \(.*\)\.dior$/);
	await expect(says(app, 'Descarga iniciada')).toBeVisible();
	await expect(says(app, 'Proyecto guardado')).toHaveCount(0);
	expect(await keySays(app)).toBe('unsaved');
	// «Guardar antes» does not take it for saved either: it asks again.
	await openAnother(app);
	await app.button('Guardar antes').click();
	await expect(page.getByText('Cambios sin guardar')).toBeVisible();
	await expect(says(app, '5 formas')).toHaveCount(0);
});

/** How many shapes each safety copy has, and whether it is of a downloaded drawing. */
const copies = (app: App) => app.page.evaluate(() => new Promise<string[]>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result, get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
		get.onsuccess = () => { db.close(); resolve(get.result.map(c => `${c.shapes.length}${c.downloaded ? ' downloaded' : ''}`).sort()); };
	};
}));

test('a download that was only started keeps its safety copy when another drawing is opened over it', async ({ app, page }) => {
	await sheet(app, { takes: false });
	const download = page.waitForEvent('download');
	await drawAndSave(app);
	await download;
	await expect(says(app, 'Descarga iniciada')).toBeVisible();
	await page.waitForTimeout(2500); // past the autosave of the stroke
	expect(await copies(app)).toEqual(['1 downloaded']);
	await openAnother(app);
	await app.button('Abrir igualmente').click();
	await expect(says(app, '5 formas')).toBeVisible();
	await app.canvasInReach();
	await app.stroke([500, 550], [800, 580]);
	await expect.poll(() => copies(app), { timeout: 15_000 }).toEqual(['1 downloaded', '6']);
});

test('gone on with, it is unsaved work again, in the same copy', async ({ app, page }) => {
	await sheet(app, { takes: false });
	const download = page.waitForEvent('download');
	await drawAndSave(app);
	await download;
	await expect.poll(() => copies(app), { timeout: 15_000 }).toEqual(['1 downloaded']);
	await app.stroke([500, 550], [800, 580]);
	await expect.poll(() => copies(app), { timeout: 15_000 }).toEqual(['2']);
});

test('a sheet that never answers gives way to the next «Guardar», and is not heard any more', async ({ app, page }) => {
	await newInterface(app);
	const system = await sheet(app);
	await drawAndSave(app);
	await system.opened(1);
	const late = await system.forget();
	await app.stroke([500, 500], [800, 470]);
	await page.waitForTimeout(2100);
	await page.keyboard.press('Control+s');
	await system.opened(2);
	await late();
	await page.waitForTimeout(500);
	await expect(says(app, 'Proyecto guardado')).toHaveCount(0);
	expect(await keySays(app)).toBe('unsaved');
	await system.end();
	await expect(says(app, 'Proyecto guardado')).toBeVisible();
	await expect.poll(() => keySays(app)).toBe('saved');
	expect(await system.shapes()).toEqual([1, 2]);
});

test('if the browser takes that sheet for still open, the file is downloaded, and nothing is said to be saved', async ({ app, page }) => {
	await newInterface(app);
	const system = await sheet(app);
	await drawAndSave(app);
	await system.opened(1);
	await page.waitForTimeout(2100);
	const download = page.waitForEvent('download');
	await page.keyboard.press('Control+s');
	await download;
	await expect(says(app, 'Descarga iniciada')).toBeVisible();
	await system.end();
	await page.waitForTimeout(500);
	await expect(says(app, 'Proyecto guardado')).toHaveCount(0);
	expect(await keySays(app)).toBe('unsaved');
});

test.describe('on a computer that downloads', () => {
	test.use({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36' });
	test('it says «Descargado», and it is saved as always, without a sheet', async ({ app }) => {
		await newInterface(app);
		await sheet(app);
		await app.startDrawing();
		await app.stroke([500, 350], [800, 380]);
		await app.save('mío');
		await expect(says(app, 'Descargado')).toBeVisible();
		await expect.poll(() => keySays(app)).toBe('saved');
	});
});
