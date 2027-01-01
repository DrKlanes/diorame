// The help of the new interface is tried on the drawing itself: whatever is done in it, and however it ends, the drawing, its history and whether it
// was saved are those of before; and nobody downloads it without asking for it.
import type { Page } from '@playwright/test';
import { test, expect, contentOf, type App } from './app';

const isHelp = (url: string) => /\/assets\/(Help-|help\/)/.test(url);
const card = (page: Page) => page.locator('.nu-help-card');
const heading = (page: Page) => card(page).getByRole('heading');
const file = (page: Page, id: string) => page.locator(`.nu-file [data-key=${id}]`);

async function enter(app: App, page: Page) {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
}
async function openMap(page: Page) {
	await file(page, 'file').click();
	await file(page, 'help').click();
	await expect(heading(page)).toHaveText('Ayuda');
}
async function openRound(page: Page, first = 'Blob') {
	await openMap(page);
	await card(page).getByRole('button', { name: /^Recorrido/ }).click();
	await expect(heading(page)).toHaveText(first);
	// A step takes up what it finds a moment after it is there: no hand is as fast as these.
	await page.waitForTimeout(200);
}
/** Where there is no card. */
const TRIED = [[900, 300], [1080, 320]] as [[number, number], [number, number]];
const ROUND = ['Blob', 'Sus opciones', 'Cambiar una tinta', 'La luz', 'Capas', 'Espacio', 'Y ahora, Cine', 'Cámaras', 'El visor'];
/** What there is to keep, as it can be seen from outside: the file, how much can be undone and redone, and the mark of saved. */
async function kept(page: Page) {
	return { saved: await file(page, 'save').getAttribute('data-saved'), undo: await file(page, 'undo').isEnabled(), redo: await file(page, 'redo').isEnabled() };
}
/** What the autosave holds: how many shapes, 0 with none. */
const autosaved = (page: Page) => page.evaluate(() => new Promise<number>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
		const get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
		get.onsuccess = () => { db.close(); resolve(get.result[0]?.shapes.length ?? 0); };
	};
}));
const same = (dior: { shapes: unknown[]; totalLayers: number; postProcessingEnabled: object }) => JSON.stringify([dior.shapes, dior.totalLayers, dior.postProcessingEnabled]);

for (const unsaved of [false, true]) test(`left halfway in DRAW, all is as it was, ${unsaved ? 'with' : 'without'} changes to save`, async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes');
	if (unsaved) await app.stroke([500, 450], [760, 480]);
	const before = await kept(page);
	expect(before.saved).toBe(unsaved ? 'unsaved' : 'saved');

	await openRound(page);
	await app.stroke(...TRIED);
	await expect(heading(page)).toHaveText('Sus opciones');
	await page.locator('[data-option=symmetry]').click();
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);

	expect(await kept(page)).toEqual(before);
	const after = await app.save();
	expect(after.shapes).toHaveLength(unsaved ? 2 : 1);
	if (!unsaved) expect(same(after)).toBe(same(first));
	// Undoing goes back over what was drawn before the help, and no further.
	for (let i = 0; i < after.shapes.length; i++) await file(page, 'undo').click();
	await expect(file(page, 'undo')).toBeDisabled();
});

for (const stays of [true, false]) test(`the whole round, ${stays ? 'staying in CINEMA' : 'and back to DRAW'}`, async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes'), before = await kept(page);
	await openRound(page);
	await app.stroke(...TRIED);
	for (const name of ROUND.slice(1)) {
		await expect(heading(page)).toHaveText(name);
		await page.keyboard.press('ArrowRight');
	}
	for (let i = ROUND.length + 1; i <= 13; i++) {
		await expect(card(page).getByRole('img', { name: `${i}/13` })).toBeVisible();
		await page.keyboard.press('ArrowRight');
	}
	await expect(heading(page)).toHaveText('Hasta aquí');
	await app.button(stays ? 'Seguir en Cine' : 'Volver a Dibujar').click();
	await expect(card(page)).toHaveCount(0);
	await expect(page.locator(`.nu-modes [data-key=${stays ? 'cinematic' : 'drawing'}]`)).toHaveAttribute('aria-pressed', 'true');
	expect((await kept(page)).saved).toBe(before.saved);
	expect(same(await app.save())).toBe(same(first));
});

test('left halfway in CINEMA, what was turned on goes', async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes');
	await page.locator('.nu-modes [data-key=cinematic]').click();
	await openRound(page, 'Cámaras');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('ArrowRight');
	await page.locator('[data-fx=vignette]').click();
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);
	await expect(file(page, 'save')).toHaveAttribute('data-saved', 'saved');
	expect(same(await app.save())).toBe(same(first));
});

test('reloading in the middle brings back the drawing from before, with what was not saved', async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	await app.stroke([500, 450], [760, 480]);
	await openRound(page);
	await app.stroke(...TRIED);
	await expect(heading(page)).toHaveText('Sus opciones');
	// Written while the stroke of the help is there: the two of before.
	await expect.poll(() => autosaved(page), { timeout: 15_000 }).toBe(2);
	await page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	expect((await app.save('recuperado')).shapes).toHaveLength(2);
});

test('nothing is saved, opened or exported in the middle, and a file from outside closes the help first', async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes');
	await openRound(page);
	await app.stroke(...TRIED);
	const downloads: string[] = [];
	page.on('download', d => downloads.push(d.suggestedFilename()));
	for (const keys of ['Control+s', 'Control+Shift+s', 'Control+o', 'Control+e', 'Control+Shift+e', 'Shift+?']) await page.keyboard.press(keys);
	await page.waitForTimeout(600);
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(card(page)).toBeVisible();
	expect(downloads).toEqual([]);

	const other = { ...first, projectName: 'otro', shapes: [...first.shapes, ...first.shapes, ...first.shapes] };
	await page.evaluate(content => {
		const data = new DataTransfer();
		data.items.add(new File([content], 'otro.dior'));
		for (const kind of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(kind, { dataTransfer: data, bubbles: true, cancelable: true }));
	}, JSON.stringify(other));
	await expect(card(page)).toHaveCount(0);
	await expect(page.locator('.nu-name input')).toHaveValue('otro');
	expect((await app.save()).shapes).toHaveLength(3);
});

test('on an empty sheet the round brings a scene, and takes it away', async ({ app, page }) => {
	await enter(app, page);
	const before = await kept(page), picture = () => app.canvas.evaluate(c => (c as HTMLCanvasElement).toDataURL()), blank = await picture();
	await openRound(page);
	await expect.poll(() => app.colours()).toBeGreaterThan(3);
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);
	await expect.poll(async () => await picture() === blank).toBe(true);
	expect(await kept(page)).toEqual(before);
	await app.stroke([500, 300], [760, 330]);
	const dior = await app.save('mio');
	expect([dior.shapes.length, dior.totalLayers]).toEqual([1, 1]);
});

test('without the scene, it is done on what there is; and with Animation on there is only the map', async ({ app, page }) => {
	await page.route('**/diorame_onboarding.dior', route => route.abort());
	await enter(app, page);
	await openRound(page);
	await page.keyboard.press('Escape');
	await file(page, 'file').click();
	await file(page, 'animation').click();
	await openMap(page);
	await expect(card(page).getByRole('button', { name: /^Recorrido/ })).toHaveCount(0);
});

test('it is offered once, after «Empezar a dibujar», and leaves the sheet to draw on', async ({ app, page }) => {
	await page.addInitScript(() => { if (!sessionStorage.getItem('again')) for (const key of ['diorame-help-offered', 'diorame-onboarding-seen', 'diorame-tour-seen']) localStorage.removeItem(key); sessionStorage.setItem('again', '1'); });
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(heading(page)).toHaveText('Una vuelta por Diorame');
	await expect(page.locator('video')).toHaveCount(0);
	// The welcome takes a moment to fade out, and until then it is what takes the pointer
	await expect.poll(() => page.evaluate(() => document.elementFromPoint(400, 200)?.tagName)).toBe('CANVAS');
	await app.stroke([400, 200], [440, 230]);
	// The first stroke answers for it
	await expect(card(page)).toHaveCount(0);
	const download = page.waitForEvent('download');
	await page.keyboard.press('Control+s');
	await page.getByRole('dialog').getByRole('textbox').fill('primero');
	await page.getByRole('button', { name: 'Guardar', exact: true }).last().click();
	expect(JSON.parse((await contentOf(await download)).toString('utf8')).shapes).toHaveLength(1);
	await page.reload();
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	await page.waitForTimeout(800);
	await expect(card(page)).toHaveCount(0);
});

test('it can also be said no to', async ({ app, page }) => {
	await page.addInitScript(() => { localStorage.setItem('diorame-interfaz', 'nueva'); localStorage.removeItem('diorame-help-offered'); });
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(heading(page)).toHaveText('Una vuelta por Diorame');
	await app.button('Ahora no').click();
	await expect(card(page)).toHaveCount(0);
});

test('the round begins from the offer, on an empty sheet', async ({ app, page }) => {
	await page.addInitScript(() => { localStorage.setItem('diorame-interfaz', 'nueva'); localStorage.removeItem('diorame-help-offered'); });
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(heading(page)).toHaveText('Una vuelta por Diorame');
	await card(page).getByRole('button', { name: 'Empezar', exact: true }).click();
	// The scene it brings is not the first stroke, that would put the offer away and the round with it
	await expect(heading(page)).toHaveText('Blob');
});

test('who does not open it downloads nothing of it, and the effects wait for CINEMA', async ({ app, page }) => {
	const asked: string[] = [];
	page.on('request', r => { if (isHelp(r.url())) asked.push(r.url()); });
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	await page.locator('.nu-modes [data-key=cinematic]').click();
	await page.waitForTimeout(3000);
	expect(asked).toEqual([]);
	await page.locator('.nu-modes [data-key=drawing]').click();
	await openMap(page);
	await page.waitForTimeout(500);
	expect(asked.length).toBeGreaterThan(1);
	expect(asked.filter(url => /vignette|grunge|glow/.test(url))).toEqual([]);
});

test('with the new interface off, all is as today and nothing of the help is asked for', async ({ app, page }) => {
	const asked: string[] = [];
	page.on('request', r => { if (isHelp(r.url()) || /NewInterface/.test(r.url())) asked.push(r.url()); });
	await page.addInitScript(() => { localStorage.removeItem('diorame-tour-seen'); localStorage.removeItem('diorame-help-offered'); });
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(page.locator('video[src*="tour"], [aria-label*="Tour"], [role=dialog]').first()).toBeVisible();
	await page.waitForTimeout(2000);
	expect(asked).toEqual([]);
	await expect(card(page)).toHaveCount(0);
});
