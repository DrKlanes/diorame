// The welcome and the gallery of the new interface: they open and carry on with a drawing, as today's, and never write in it.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

// Without the owl of its logo floating (newInterfaceOwl.spec.ts).
test.use({ contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

const files = (drawings: Record<string, object>) => Object.entries(drawings)
	.map(([name, content]) => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) }));

async function pick(page: Page, act: () => Promise<void>, drawings: Record<string, object>) {
	const chooser = page.waitForEvent('filechooser');
	await act();
	await (await chooser).setFiles(files(drawings));
}

/** Two drawings of one and two strokes. */
async function twoDrawings(app: App) {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const one = await app.save('uno');
	await app.stroke([500, 450], [800, 480]);
	const two = await app.save();
	expect([one.shapes.length, two.shapes.length]).toEqual([1, 2]);
	return { one, two };
}

test('the welcome offers to carry on first, and does', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const autosaved = () => page.evaluate(() => new Promise<number>(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
			const get = db.transaction('keyval').objectStore('keyval').getAllKeys(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
			get.onsuccess = () => { db.close(); resolve(get.result.length); };
		};
	}));
	await expect.poll(autosaved, { timeout: 15_000 }).toBeGreaterThan(0);

	await page.reload();
	const home = page.getByRole('dialog');
	await expect(home.locator('.nu-first')).toHaveText('Continuar trabajo anterior');
	await expect(home.getByRole('button', { name: 'Empezar a dibujar', exact: true })).toBeVisible();
	await app.button('Continuar trabajo anterior').click();
	await expect(home).toHaveCount(0);
	expect((await app.save('seguido')).shapes).toHaveLength(1);
});

test('the gallery shows the drawings chosen, finds one by its name and opens it; opening another loses nothing of the first', async ({ app, page }) => {
	const { one, two } = await twoDrawings(app);
	await page.reload();
	await app.button('Cargar archivo').click();
	const gallery = page.getByRole('dialog');
	await pick(page, () => app.button('Elegir varios .dior').click(), { 'uno.dior': one, 'dos.dior': two });
	await expect(gallery.locator('.nu-sheet-key')).toHaveCount(2);

	await gallery.getByRole('searchbox').fill('dos');
	await expect(gallery.locator('.nu-sheet-key')).toHaveCount(1);
	await app.button('dos').click();
	await expect(gallery).toHaveCount(0);
	await app.canvasInReach();
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
	const again = await app.save();
	expect(again.shapes).toEqual(two.shapes);

	// the other one, from the same gallery
	await page.keyboard.press('Control+o');
	await expect(gallery.locator('.nu-sheet-key')).toHaveCount(2);
	await app.button('uno').click();
	await expect(gallery).toHaveCount(0);
	await app.canvasInReach();
	expect((await app.save()).shapes).toEqual(one.shapes);
});

test('Escape closes the gallery and leaves the welcome; Más goes and comes back', async ({ app, page }) => {
	await app.open();
	await app.button('Más').click();
	await app.button('Créditos de sonido').click();
	await expect(page.getByText('Pixabay')).toBeVisible();
	await app.button('Volver').click();
	await app.button('Cargar archivo').click();
	await expect(page.getByRole('searchbox')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('searchbox')).toHaveCount(0);
	await expect(app.button('Empezar a dibujar')).toBeVisible();
	await app.button('English').click();
	await expect(app.button('Start drawing')).toBeVisible();
});
