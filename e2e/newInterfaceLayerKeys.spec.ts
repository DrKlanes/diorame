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
	const shown = () => page.locator('.nu-layers [data-key]').evaluateAll(all => all.filter(el => !el.closest('.nu-tab:not([data-open])') && getComputedStyle(el).visibility !== 'hidden').map(el => (el as HTMLElement).dataset.key!));
	await key(page, 'add').click();
	await page.waitForTimeout(500);
	await page.locator('.nu-sheet[aria-pressed=true]').click();
	// What makes and deletes is over the sheets and also in the options of the layer, and nothing else is twice.
	expect(await shown()).toEqual(['wide', ...KEYS, 'delete', 'merge', 'duplicate', 'up', 'down', 'pin']);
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
	const spots = async () => Promise.all(['delete', 'merge', 'duplicate', 'up', 'down', 'pin'].map(async n => { const b = (await option(n).boundingBox())!; return [Math.round(b.x), Math.round(b.y)]; }));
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
	await expect(page.locator('.nu-tab')).not.toHaveAttribute('data-open');
	await page.keyboard.press('Control+z');
	await expect(sheets(page)).toHaveCount(2);

	// With the keyboard: never first on the one that deletes, and after it, in the strip.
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
	await option('delete').focus();
	await page.keyboard.press('Enter');
	await expect(sheets(page)).toHaveCount(1);
	expect(await at()).toBe('sheet');
	expect(app.errors).toEqual([]);
});
