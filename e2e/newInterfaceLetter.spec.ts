// The letter that comes out with the new interface: once on each device, by whatever way one comes in, never on top of anything, and until its day.
// The day is always the one each test says: with today's, they would stop passing the day it ends.
import type { Page } from '@playwright/test';
import { test, expect, onDay, type App } from './app';

const LAST = '2027-02-28T20:00', AFTER = '2027-03-01T00:10';
const card = (page: Page) => page.locator('.nu-help-card');
const letter = (page: Page) => page.locator('.nu-help-card[data-letter]');
const heading = (page: Page) => card(page).getByRole('heading');
const key = (page: Page, id: string) => page.locator(`.nu-file [data-key=${id}]`);
const isSeen = (page: Page) => page.evaluate(() => localStorage.getItem('diorame-letter-seen') === 'true');
const forget = (page: Page) => page.evaluate(() => localStorage.removeItem('diorame-letter-seen'));
const copies = (page: Page) => page.evaluate(() => new Promise<number>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
		const get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
		get.onsuccess = () => { db.close(); resolve(get.result[0]?.shapes.length ?? 0); };
	};
}));
/** What there is to keep, as it is seen from outside. */
const kept = async (page: Page) => ({ saved: await key(page, 'save').getAttribute('data-saved'), undo: await key(page, 'undo').isEnabled(), redo: await key(page, 'redo').isEnabled() });
const start = (app: App) => app.button('Empezar a dibujar').click();
/** Until what was over the sheet there is gone, it is what takes the pointer. */
const inReach = (page: Page, x: number, y: number) => expect.poll(() => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [x, y])).toBe('CANVAS');

/** A drawing of two strokes that nobody has saved, left from the last session; and the letter, still to be seen. */
async function leftUnsaved(app: App, page: Page) {
	await app.open();
	await start(app);
	await app.button('A dibujar').click();
	await app.canvasInReach();
	await app.stroke([500, 300], [760, 330]);
	await app.stroke([500, 450], [760, 480]);
	await expect.poll(() => copies(page), { timeout: 15_000 }).toBe(2);
	await forget(page);
	await page.reload();
}

test.beforeEach(async ({ page }) => {
	await onDay(page, LAST);
	await page.addInitScript(() => {
		localStorage.setItem('diorame-interfaz', 'nueva');
		if (localStorage.getItem('e2e-first-time')) return;
		localStorage.setItem('e2e-first-time', 'true');
		localStorage.removeItem('diorame-letter-seen');
	});
});

const WAYS: Record<string, (app: App, page: Page) => Promise<void>> = {
	'starting to draw': async app => { await app.open(); await start(app); },
	'carrying on': async (app, page) => { await leftUnsaved(app, page); await app.button('Continuar trabajo anterior').click(); },
	'a .dior': async (app, page) => {
		await app.open();
		const scene = await (await page.request.get('/examples/diorame_onboarding.dior')).body(), chooser = page.waitForEvent('filechooser');
		await app.button('Cargar archivo').click();
		await app.button('Abrir archivo…').click();
		await (await chooser).setFiles({ name: 'mio.dior', mimeType: 'application/octet-stream', buffer: scene });
	},
	'the example': async app => { await app.open(); await app.button('Escena de ejemplo').click(); },
};
const OUT: Record<string, (app: App, page: Page) => Promise<void>> = {
	'starting to draw': app => app.button('A dibujar').click(),
	'carrying on': (_, page) => card(page).getByRole('button', { name: 'Cerrar', exact: true }).click(),
	'a .dior': (_, page) => page.keyboard.press('Escape'),
	// Left there, it is seen all the same.
	'the example': async (_, page) => { await expect.poll(() => isSeen(page)).toBe(true); },
};
for (const way in WAYS) test(`it comes once, ${way}, also to who had been offered the help, and nothing comes after it`, async ({ app, page }) => {
	await WAYS[way](app, page);
	await expect(letter(page)).toBeFocused();
	await expect(heading(page)).toHaveText('Le he dado la vuelta a Diorame.');
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await OUT[way](app, page);
	expect(await isSeen(page)).toBe(true);
	if (way !== 'the example') await expect(card(page)).toHaveCount(0);

	await page.evaluate(() => localStorage.removeItem('diorame-help-offered'));
	await page.reload();
	await start(app);
	if (way === 'carrying on') await app.button('Descartarlo').click();
	await app.canvasInReach();
	await page.waitForTimeout(1500);
	await expect(card(page)).toHaveCount(0);
});

test('from the first of March who arrives gets the offer, and who has seen the letter, nothing; nor is there a way to read it again', async ({ app, page }) => {
	await onDay(page, AFTER);
	await page.addInitScript(() => localStorage.removeItem('diorame-help-offered'));
	await app.open();
	await start(app);
	await expect(heading(page)).toHaveText('Una vuelta por Diorame');
	await expect(letter(page)).toHaveCount(0);
	await app.button('Ahora no').click();
	await key(page, 'file').click();
	await key(page, 'help').click();
	await expect(heading(page)).toHaveText('Ayuda');
	await expect(app.button('Qué ha cambiado')).toHaveCount(0);

	await page.evaluate(() => localStorage.setItem('diorame-letter-seen', 'true'));
	await page.reload();
	await start(app);
	await app.canvasInReach();
	await page.waitForTimeout(1000);
	await expect(card(page)).toHaveCount(0);
});

test('the first stroke puts it away and stays in the drawing', async ({ app, page }) => {
	await app.open();
	await start(app);
	await expect(letter(page)).toBeVisible();
	await inReach(page, 300, 300);
	await app.stroke([200, 300], [400, 330]);
	await expect(card(page)).toHaveCount(0);
	expect((await app.save('primero')).shapes).toHaveLength(1);
});

test('«Enséñamelo», with a drawing that is not saved, gives it back as it was', async ({ app, page }) => {
	await leftUnsaved(app, page);
	await app.button('Continuar trabajo anterior').click();
	await expect(letter(page)).toBeVisible();
	const before = await kept(page);
	await app.button('Enséñamelo').click();
	await expect(heading(page)).toHaveText('Blob');
	await page.waitForTimeout(200);
	await app.stroke([900, 300], [1080, 320]);
	await expect(heading(page)).toHaveText('Sus opciones');
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);
	expect(await kept(page)).toEqual(before);
	expect(await copies(page)).toBe(2);
	const after = await app.save('igual');
	expect([after.shapes.length, after.totalLayers]).toEqual([2, 1]);

	// And it is the same one, not one that looks like it.
	await forget(page);
	await page.reload();
	await app.button('Cargar archivo').click();
	const chooser = page.waitForEvent('filechooser');
	await app.button('Abrir archivo…').click();
	await (await chooser).setFiles({ name: 'igual.dior', mimeType: 'application/octet-stream', buffer: Buffer.from(JSON.stringify(after)) });
	await app.button('Enséñamelo').click();
	await expect(heading(page)).toHaveText('Blob');
	await page.waitForTimeout(200);
	await app.stroke([900, 300], [1080, 320]);
	await expect(heading(page)).toHaveText('Sus opciones');
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);
	expect((await app.save()).shapes).toEqual(after.shapes);
});

test('it is read again from the help, and what is drawn on it stays', async ({ app, page }) => {
	await app.open();
	await start(app);
	await app.button('A dibujar').click();
	await app.canvasInReach();
	await app.stroke([500, 300], [760, 330]);
	await key(page, 'file').click();
	await key(page, 'help').click();
	await app.button('Qué ha cambiado').click();
	await expect(letter(page)).toBeFocused();
	await inReach(page, 200, 300);
	await app.stroke([200, 300], [400, 330]);
	await expect(card(page)).toHaveCount(0);
	expect((await app.save('dos')).shapes).toHaveLength(2);
});

test.describe('if it is not a good moment', () => {
	let arrives: () => void;
	test.beforeEach(async ({ app, page }) => {
		const held = new Promise<void>(resolve => { arrives = resolve; });
		await page.route(/\/assets\/Help-.*\.js/, async route => { await held; await route.continue(); });
		await app.open();
		await start(app);
		await app.canvasInReach();
	});
	const notNow = async (page: Page) => { await page.waitForTimeout(1500); await expect(card(page)).toHaveCount(0); expect(await isSeen(page)).toBe(false); };

	test('something is already drawn: it is for the next time', async ({ app, page }) => {
		await app.stroke([500, 300], [760, 330]);
		await expect.poll(() => copies(page), { timeout: 15_000 }).toBe(1);
		arrives();
		await notNow(page);
		await page.reload();
		await start(app);
		await app.button('Descartarlo').click();
		await expect(letter(page)).toBeVisible();
	});

	test('with Animation on it does not come', async ({ page }) => {
		await key(page, 'file').click();
		await key(page, 'animation').click();
		arrives();
		await notNow(page);
	});

	test('with a window open it waits for it to go', async ({ page }) => {
		await page.keyboard.press('Control+s');
		await expect(page.getByRole('alertdialog')).toBeVisible();
		arrives();
		await notNow(page);
		await page.getByRole('button', { name: 'Cancelar' }).click();
		await expect(letter(page)).toBeVisible();
	});

	test('in the middle of a stroke it does not come', async ({ page }) => {
		await page.mouse.move(500, 300);
		await page.mouse.down();
		await page.mouse.move(700, 330, { steps: 8 });
		arrives();
		await notNow(page);
		await page.mouse.up();
		await notNow(page);
	});
});

test('nothing else moves when it comes nor when it goes', async ({ app, page }) => {
	const boxes = () => page.evaluate(() => [...document.querySelectorAll('.nu-piece, .nu-layers, .nu-palette, .nu-tools, .nu-tool, .nu-dial, canvas')].filter(el => !el.closest('.nu-help-card')).map(el => { const b = el.getBoundingClientRect(); return [el.className.toString(), b.x, b.y, b.width, b.height]; }));
	await app.open();
	await start(app);
	await expect(letter(page)).toBeVisible();
	await page.waitForTimeout(900);
	const during = await boxes();
	expect(during.length).toBeGreaterThan(8);
	await app.button('A dibujar').click();
	await page.waitForTimeout(600);
	expect(await boxes()).toEqual(during);
	await page.reload();
	await start(app);
	await app.canvasInReach();
	await page.waitForTimeout(900);
	expect(await boxes()).toEqual(during);
});

for (const language of ['es', 'en']) test(`whole on an iPad, and in a low window its words go up and down and its buttons stay (${language})`, async ({ app, page }) => {
	await page.addInitScript(l => localStorage.setItem('diorame-language', l), language);
	await page.goto('/');
	await page.getByRole('button', { name: language === 'es' ? 'Empezar a dibujar' : 'Start drawing', exact: true }).click();
	await expect(letter(page)).toBeVisible();
	const words = page.locator('.nu-letter'), hidden = () => words.evaluate(el => el.scrollHeight - el.clientHeight);
	for (const [width, height] of [[1180, 820], [820, 1180], [1133, 650], [768, 950]]) {
		await page.setViewportSize({ width, height });
		await expect.poll(async () => { const b = (await card(page).boundingBox())!; return b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height && Math.abs(b.x + b.width / 2 - width / 2) < 1; }).toBe(true);
		expect(await hidden()).toBe(0);
	}
	// The three things and the signature, in one line each; no paragraph ends in a word on its own.
	const ends = await words.evaluate(el => [...el.querySelectorAll('li, p')].map(of => {
		const range = document.createRange(), walk = document.createTreeWalker(of, NodeFilter.SHOW_TEXT), lines: number[] = [];
		let y = -1, last = '';
		for (let n = walk.nextNode(); n; n = walk.nextNode()) for (const word of n.textContent!.matchAll(/[^\s,]+/g)) {
			range.setStart(n, word.index!); range.setEnd(n, word.index! + word[0].length);
			const at = range.getBoundingClientRect().bottom;
			if (Math.abs(at - y) > 8) { lines.push(0); y = at; }
			lines[lines.length - 1]++; last = word[0];
		}
		return { one: of.matches('li, .nu-letter-sign'), lines, last };
	}));
	expect(ends).toHaveLength(7);
	for (const { one, lines, last } of ends) { if (one) expect(lines, last).toHaveLength(1); else expect(lines[lines.length - 1], last).toBeGreaterThan(2); }
	await page.setViewportSize({ width: 1100, height: 420 });
	for (const button of await card(page).getByRole('button').all()) await expect(button).toBeInViewport({ ratio: 1 });
	expect(await hidden()).toBeGreaterThan(50);
	const sign = page.locator('.nu-letter-sign');
	await expect(sign).not.toBeInViewport();
	await words.hover();
	await page.mouse.wheel(0, 600);
	await expect(sign).toBeInViewport({ ratio: 1 });
	expect(app.errors).toEqual([]);
});
