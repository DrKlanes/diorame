// The buttons over the layers never move (docs/teclas-fijas.md): pressed again and again in the same point, every press counts and
// none of them reaches a sheet or the canvas.
import type { Page } from '@playwright/test';
import { test, expect } from './app';

const KEYS = ['add', 'duplicate', 'merge', 'delete'];
const key = (page: Page, name: string) => page.locator(`.nu-four [data-key=${name}]`);
const middle = async (page: Page, selector: string) => { const b = (await page.locator(selector).boundingBox())!; return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)] as const; };
const places = async (page: Page, names = KEYS) => Object.fromEntries(await Promise.all(['wide', ...names].map(async n => [n, await middle(page, n === 'wide' ? '.nu-layers > [data-key=wide]' : `.nu-four [data-key=${n}]`)] as const)));
const sheets = (page: Page) => page.locator('.nu-sheet');
/** The larger view, without taking the hand off the button. */
const widen = (page: Page) => page.locator('.nu-layers > [data-key=wide]').evaluate((el: HTMLElement) => el.click());
/** Faster than the sheets take to settle. */
const press = async (page: Page, times: number) => { for (let i = 0; i < times; i++) { await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(70); } };

test.beforeEach(async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.canvasInReach();
	await app.stroke([300, 300], [600, 300]);
});

// An empty layer is not joined: the ten of the second one are painted.
for (const make of ['add', 'duplicate']) test(`ten layers with «${make}» in the same point, with the larger view opened half way, and undone one by one`, async ({ app, page }) => {
	const still = await places(page);
	await page.mouse.move(...still[make]);
	await press(page, 4);
	await expect(sheets(page)).toHaveCount(5);
	await widen(page);
	await press(page, 5);
	await expect(sheets(page)).toHaveCount(10);
	await expect(key(page, make)).toBeDisabled();
	// Off, it stays where it was and takes the press.
	await press(page, 3);
	await page.waitForTimeout(500);
	expect(await places(page)).toEqual(still);
	await expect(sheets(page)).toHaveCount(10);
	await expect(sheets(page).last()).toHaveAttribute('aria-pressed', 'true');

	if (make === 'duplicate') {
		await widen(page);
		await page.mouse.move(...still.merge);
		await press(page, 4);
		await expect(sheets(page)).toHaveCount(6);
		await widen(page);
		await press(page, 5);
		await expect(sheets(page)).toHaveCount(1);
		await expect(key(page, 'merge')).toBeDisabled();
		await press(page, 3);
		await page.waitForTimeout(500);
		expect(await places(page)).toEqual(still);
		expect((await app.save('teclas')).shapes).toHaveLength(10);
		for (let n = 2; n <= 10; n++) { await page.keyboard.press('Control+z'); await expect(sheets(page)).toHaveCount(n); }
	}
	for (let n = 9; n >= 1; n--) { await page.keyboard.press('Control+z'); await expect(sheets(page)).toHaveCount(n); }
	expect((await (make === 'add' ? app.save('teclas') : app.save())).shapes).toHaveLength(1);
	expect(app.errors).toEqual([]);
});

test('in the same point with a flat and an upright drawing, and the one of the larger view, also in CINEMA', async ({ app, page }) => {
	const still = await places(page);
	for (const shape of [[260, 420, 900, 430], [580, 180, 590, 640]] as const) {
		await app.stroke([shape[0], shape[1]], [shape[2], shape[3]]);
		await page.waitForTimeout(700);
		expect(await places(page)).toEqual(still);
	}
	for (const format of ['4:5', '16:9']) {
		await page.locator('.nu-look [data-key=format]').click();
		await page.getByRole('button', { name: format, exact: true }).click();
		await page.keyboard.press('Escape');
		await page.waitForTimeout(700);
		expect(await places(page), format).toEqual(still);
	}
	await app.button('Cine').click();
	await page.waitForTimeout(700);
	expect(await places(page, [])).toEqual({ wide: still.wide });
	await widen(page);
	await page.waitForTimeout(700);
	expect(await places(page, [])).toEqual({ wide: still.wide });
});

test('over the sheets, in the options of a layer and in the larger view, each action where it goes; deleting is in the corner opposite to adding, and the line under the first button takes no room', async ({ page }) => {
	const shown = () => page.locator('.nu-layers [data-key]').evaluateAll(all => all.filter(el => !el.closest('.nu-tab:not([data-open])') && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none').map(el => (el as HTMLElement).dataset.key!));
	await key(page, 'add').click();
	await page.waitForTimeout(500);
	await page.locator('.nu-sheet[aria-pressed=true]').click();
	// What makes and deletes is over the sheets and also in the options of the layer, and nothing else is twice.
	expect(await shown()).toEqual(['wide', ...KEYS, 'delete', 'merge', 'duplicate', 'up', 'down', 'pin', 'solo']);
	await page.keyboard.press('Escape');
	await widen(page);
	await page.waitForTimeout(700);
	expect(await shown()).toEqual(['wide', ...KEYS, 'up', 'down', 'pin']);
	const { wide, add, duplicate, merge, delete: bin } = await places(page), [x, y] = await middle(page, '.nu-divide');
	expect([duplicate[0] - add[0], duplicate[1] - add[1], merge[0] - add[0], merge[1] - add[1], bin[0] - add[0], bin[1] - add[1]]).toEqual([38, 0, 0, 38, 38, 38]);
	expect(add[1] - wide[1]).toBe(38);
	expect([Math.abs(x - wide[0]) <= 1, Math.abs(y - (wide[1] + 19)) <= 1]).toEqual([true, true]);
});

for (const [width, height] of [[1180, 820], [820, 1180]]) test(`the options of a layer delete, join and duplicate, at ${width} × ${height}: farthest from the eye, without moving under the hand`, async ({ app, page }) => {
	await page.setViewportSize({ width, height });
	const option = (name: string) => page.locator(`.nu-tab [data-key=${name}]`), chosen = page.locator('.nu-sheet[aria-pressed=true]');
	const spots = async () => Promise.all(['delete', 'merge', 'duplicate', 'up', 'down', 'pin', 'solo'].map(async n => { const b = (await option(n).boundingBox())!; return [Math.round(b.x), Math.round(b.y)]; }));
	// An only layer: neither joined nor deleted.
	await chosen.click();
	await expect(option('delete')).toBeDisabled();
	await expect(option('merge')).toBeDisabled();
	await page.waitForTimeout(500);
	const still = await spots(), xs = still.map(([x]) => x);
	expect(xs).toEqual([...xs].sort((a, b) => a - b));
	expect(xs[0]).toBeGreaterThan(0);

	for (const n of [2, 3, 4]) { await option('duplicate').click(); await expect(sheets(page)).toHaveCount(n); }
	await page.waitForTimeout(500);
	// As the strip is wider with a larger sheet, all of them go with its edge, and none past another.
	const moved = (now: number[][]) => now.map(([x, y], i) => [x - now[0][0] - (still[i][0] - still[0][0]), y - still[i][1]]);
	expect(moved(await spots())).toEqual(still.map(() => [0, 0]));
	for (const n of [3, 2]) { await option('merge').click(); await expect(sheets(page)).toHaveCount(n); }
	expect(moved(await spots())).toEqual(still.map(() => [0, 0]));
	await option('delete').click();
	await expect(sheets(page)).toHaveCount(1);
	await expect(page.locator('.nu-tab')).toHaveAttribute('data-open');
	await expect(option('delete')).toBeDisabled();
	expect(moved(await spots())).toEqual(still.map(() => [0, 0]));
	await page.keyboard.press('Control+z');
	await expect(sheets(page)).toHaveCount(2);

	// With the keyboard: never first on the one that deletes, and after it, on it while there is another to delete.
	await sheets(page).first().click();
	await page.keyboard.press('Escape');
	await chosen.focus();
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(page.locator('.nu-tab')).toHaveAttribute('data-open');
	const at = () => page.evaluate(() => (document.activeElement as HTMLElement).dataset.key ?? (document.activeElement!.matches('.nu-sheet[aria-pressed=true]') ? 'sheet' : 'nowhere'));
	expect(await at()).toBe('up');
	await option('duplicate').focus();
	await page.keyboard.press('Enter');
	await expect(sheets(page)).toHaveCount(3);
	await option('merge').focus();
	await page.keyboard.press('Enter');
	await expect(sheets(page)).toHaveCount(2);
	// The one at the bottom is not joined any more.
	expect(await at()).toBe('up');
	await option('duplicate').focus();
	await page.keyboard.press('Enter');
	await expect(sheets(page)).toHaveCount(3);
	await option('delete').focus();
	// Held down, it deletes one.
	for (let i = 0; i < 12; i++) { await page.keyboard.down('Enter'); await page.waitForTimeout(50); }
	await page.keyboard.up('Enter');
	await expect(sheets(page)).toHaveCount(2);
	expect(await at()).toBe('delete');
	await page.keyboard.press('Enter');
	await expect(sheets(page)).toHaveCount(1);
	expect(await at()).toBe('pin');
	await page.keyboard.press('Escape');
	await expect(page.locator('.nu-tab')).not.toHaveAttribute('data-open');
	expect(await at()).toBe('sheet');
	expect(app.errors).toEqual([]);
});

// Ten layers, so that the name gets shorter; of every proportion, so that the strip would be another width; and a picture, that has one more button.
for (const [from, at, names] of [['the one on top', 9, ['Capa 9', 'Capa 8', 'Capa 7']], ['one in the middle', 4, ['Capa 5', 'Capa 5', 'Capa 5']], ['one near the bottom', 1, ['Capa 2', 'Capa 2', 'Capa 2']]] as const) test(`three layers deleted in a row without moving the pointer, from ${from}: nothing of the options moves, and each one is undone by itself`, async ({ app, page }) => {
	const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
	for (let i = 1; i < 10; i++) {
		if (i === 3) {
			await page.locator('.nu-file [data-key=file]').click();
			const chooser = page.waitForEvent('filechooser');
			await app.button('Importar imagen o SVG').click();
			await (await chooser).setFiles({ name: 'foto.png', mimeType: 'image/png', buffer: PNG });
			await expect(sheets(page)).toHaveCount(4);
			await app.button('Pincel').click();
			continue;
		}
		await key(page, 'add').click();
		await app.canvasInReach();
		await app.stroke([400, 250 + i * 20], i % 2 ? [410, 620] : [950, 300 + i * 20]);
	}
	const tab = page.locator('.nu-tab'), bin = tab.locator('[data-key=delete]'), name = tab.locator('> span');
	const shapes = async () => (await app.save()).shapes.map(s => JSON.stringify(s)).sort();
	const spots = () => tab.evaluate(el => [el, ...el.querySelectorAll('.nu-key')].map(k => { const { x, y, width } = k.getBoundingClientRect(); return [(k as HTMLElement).dataset.key, x, y, width].join(' '); }));
	await app.save('diez');
	const chosen = sheets(page).nth(at);
	if (at < 9) await chosen.click();
	await page.waitForTimeout(400);
	await chosen.click();
	await expect(tab).toHaveAttribute('data-open');
	const [x, y] = await middle(page, '.nu-tab [data-key=delete]'), hand = await page.context().newCDPSession(page);
	await page.mouse.move(x, y);
	await page.waitForTimeout(500);
	const still = await spots(), states = [await shapes()];
	for (const [i, next] of names.entries()) {
		// Twice, as a hand that shakes, and with the page busy: one layer.
		await page.evaluate(() => window.addEventListener('pointerup', () => { const until = performance.now() + 500; while (performance.now() < until); }, { once: true }));
		const now = Date.now() / 1000;
		await Promise.all([0, 0.05, 0.12, 0.17].map((after, n) => hand.send('Input.dispatchMouseEvent', { type: n % 2 ? 'mouseReleased' : 'mousePressed', x, y, button: 'left', clickCount: 1, timestamp: now + after })));
		expect(await spots()).toEqual(still);
		await expect(name).toHaveText(next);
		await expect(page.locator('.nu-sheet[aria-pressed=true]')).toHaveAttribute('data-sheet', String(Number(next.slice(5)) - 1));
		await page.waitForTimeout(400);
		expect(await spots()).toEqual(still);
		await expect(sheets(page)).toHaveCount(9 - i);
		states.push(await shapes());
	}
	await expect(bin).toBeEnabled();
	states.pop();
	for (const was of states.reverse()) { await page.keyboard.press('Control+z'); expect(await shapes()).toEqual(was); }
	await expect(sheets(page)).toHaveCount(10);
	await expect(tab).toHaveAttribute('data-open');
	// Only outside, or with Escape.
	await page.mouse.click(300, 620);
	await expect(tab).not.toHaveAttribute('data-open');
	expect(app.errors).toEqual([]);
});
