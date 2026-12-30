// The windows of the new interface (?interfaz=nueva): the ones that decide over a drawing, «Llevar a…» and the frames of an animation.
// They look different and do the same: nothing is lost by pressing outside or with Escape, and the frames are undone one by one.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

const key = (page: Page, name: string) => page.locator(`.nu-piece [data-key="${name}"]`);
const question = (page: Page) => page.getByRole('alertdialog');
const autosaved = (page: Page) => page.evaluate(() => new Promise<number>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
		const get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
		get.onsuccess = () => { db.close(); resolve(get.result[0]?.shapes.length ?? 0); };
	};
}));
/** Escape and a press on what is behind answer nothing: the question stays, until «Cancelar». */
async function leaveIt(page: Page, ask: () => Promise<void>) {
	await ask();
	await expect(question(page)).toBeVisible();
	await page.keyboard.press('Escape');
	await page.mouse.click(60, 700);
	await page.waitForTimeout(400);
	await question(page).getByRole('button', { name: 'Cancelar' }).click();
	await expect(question(page)).toHaveCount(0);
}

test('the drawing that was not saved: left alone, recovered, or given up only with its button', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await expect.poll(() => autosaved(page), { timeout: 15_000 }).toBe(1);
	await page.reload();
	const ask = () => app.button('Empezar a dibujar').click();
	await leaveIt(page, ask);
	expect(await autosaved(page)).toBe(1);
	await ask();
	await question(page).getByRole('button', { name: 'Recuperarlo' }).click();
	await app.canvasInReach();
	expect((await app.save('recuperado')).shapes).toHaveLength(1);

	await app.stroke([500, 450], [800, 480]);
	await expect.poll(() => autosaved(page), { timeout: 15_000 }).toBe(2);
	await page.reload();
	await ask();
	await question(page).getByRole('button', { name: 'Descartarlo' }).click();
	await app.canvasInReach();
	await app.stroke([400, 250], [600, 260]);
	expect((await app.save('otro')).shapes).toHaveLength(1);
});

test('a new drawing over one that was not saved', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await leaveIt(page, async () => { await key(page, 'file').click(); await key(page, 'new').click(); });
	await app.canvasInReach();
	expect((await app.save('sigue')).shapes).toHaveLength(1);
	await page.waitForTimeout(700);
	await key(page, 'file').click();
	await key(page, 'new').click();
	// The one in ink is the one that keeps the drawing.
	const paint = (name: string) => question(page).getByRole('button', { name }).evaluate(b => getComputedStyle(b).backgroundColor);
	expect(await paint('Cancelar')).toBe('rgb(27, 27, 26)');
	expect(await paint('Borrar')).toBe('rgba(0, 0, 0, 0)');
	await question(page).getByRole('button', { name: 'Borrar' }).click();
	await app.canvasInReach();
	await expect(key(page, 'undo')).toBeDisabled();
});

test('«Llevar a…» writes the picture and the SVG, and a video is left half way', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const to = async (place: string) => { await key(page, 'export').click(); await page.locator(`[data-to=${place}]`).click(); };
	const written = async (place: string) => {
		const file = page.waitForEvent('download');
		await to(place);
		await page.locator('.nu-do').click();
		return (await file).suggestedFilename();
	};
	expect(await written('capture')).toMatch(/\.png$/);
	expect(await written('svg')).toMatch(/\.svg$/);
	await expect(page.locator('.nu-do')).toBeHidden();

	await key(page, 'cinematic').click();
	await app.canvasInReach();
	let files = 0;
	page.on('download', () => { files++; });
	await to('video');
	await page.locator('.nu-do').click();
	await question(page).getByRole('button', { name: 'Cancelar' }).click();
	await expect(page.getByText('Vídeo cancelado')).toBeVisible({ timeout: 15_000 });
	await expect(page.getByRole('dialog')).toHaveCount(0);
	expect(files).toBe(0);
	await key(page, 'drawing').click();
	expect((await app.save('entero')).shapes).toHaveLength(1);
});

/** Where the stroke of each layer is, from the first frame on: the row it was drawn in. */
const order = async (app: App, name?: string) => (await app.save(name)).shapes.sort((a, b) => b.zIndex - a.zIndex).map(s => Math.round((s.points[0] as { y: number }).y / 100));

test('frames are made, put in order by hand, deleted and undone, and nothing is touched while they play', async ({ app, page }) => {
	await app.startDrawing();
	await key(page, 'file').click();
	await page.locator('.nu-file [data-key=animation]').click();
	await page.keyboard.press('Escape');
	await app.stroke([400, 210], [700, 215]);
	await expect(key(page, 'play')).toBeDisabled();
	const button = (await key(page, 'blank').boundingBox())!;
	for (const y of [310, 410]) { await key(page, 'blank').click(); await app.stroke([400, y], [700, y + 5]); await page.waitForTimeout(700); }
	expect(await key(page, 'blank').boundingBox()).toEqual(button);
	await expect(page.locator('.nu-count')).toHaveText('3 / 3');
	const first = await order(app, 'fotogramas');
	expect(new Set(first).size).toBe(3);

	// The last one, at the top, down to the first place.
	const sheet = page.locator('.nu-sheet'), middle = async (i: number) => { const b = (await sheet.nth(i).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
	await page.mouse.move(...await middle(1));
	await page.waitForTimeout(600);
	await page.mouse.move(...await middle(2));
	await page.mouse.down();
	const [x, y] = await middle(0);
	await page.mouse.move(x, y + 12, { steps: 12 });
	await page.mouse.up();
	await expect(page.locator('.nu-count')).toHaveText('1 / 3');
	expect(await order(app)).toEqual([first[2], first[0], first[1]]);
	await page.keyboard.press('Control+z');
	expect(await order(app)).toEqual(first);

	await sheet.nth(1).click();
	await sheet.nth(1).click();
	await page.locator('.nu-four [data-key=delete]').click();
	await expect(sheet).toHaveCount(2);
	expect(await order(app)).toEqual([first[0], first[2]]);
	await page.keyboard.press('Control+z');
	expect(await order(app)).toEqual(first);

	await key(page, 'play').click();
	await expect(page.locator('.nu-layers')).toHaveAttribute('data-locked', 'true');
	await expect(key(page, 'blank')).toBeDisabled();
	await page.mouse.click(...await middle(0));
	await key(page, 'play').click();
	await expect(page.locator('.nu-layers')).not.toHaveAttribute('data-locked');
	expect(await order(app)).toEqual(first);
});

test('saving several times in a row leaves one notice, the last', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([400, 300], [700, 320]);
	await app.save('uno');
	for (let i = 0; i < 3; i++) await app.save();
	await expect(page.locator('[data-sonner-toast]:not([data-removed=true])')).toHaveCount(1);
});
