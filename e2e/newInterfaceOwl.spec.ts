// The owl of the logo floats in the welcome of the new interface (newui/home/Logo.tsx), and the logo is the still one whenever it cannot.
import type { Page } from '@playwright/test';
import { test, expect, onDay } from './app';

type Counting = { owlPaints: number };
const logo = (page: Page) => page.locator('.nu-home-logo');
const owl = (page: Page) => logo(page).locator('canvas');
const paints = (page: Page) => page.evaluate(() => (window as unknown as Counting).owlPaints);
const isStill = async (page: Page) => {
	await expect(owl(page)).toHaveCount(0);
	await expect(logo(page).getByRole('img')).toHaveCSS('clip-path', 'none');
};

test.beforeEach(({ page }) => page.addInitScript(() => {
	localStorage.setItem('diorame-interfaz', 'nueva');
	const counting = window as unknown as Counting, put = CanvasRenderingContext2D.prototype.putImageData as (...a: unknown[]) => void;
	counting.owlPaints = 0;
	CanvasRenderingContext2D.prototype.putImageData = function (this: CanvasRenderingContext2D, ...a: unknown[]) { if (this.canvas.ariaHidden) counting.owlPaints++; put.apply(this, a); };
}));

test('it floats on both papers, over the name alone, and nothing of it is left painting once the welcome is closed', async ({ app, page }) => {
	await app.open();
	for (const width of [156, 140]) {
		if (width === 140) await page.keyboard.press('Shift+D');
		await expect.poll(() => logo(page).getByRole('img').evaluate(el => el.clientWidth)).toBe(width);
		await expect(owl(page)).toHaveCount(1);
		await expect(owl(page)).toHaveAttribute('aria-hidden', 'true');
		await expect(owl(page)).toHaveCSS('pointer-events', 'none');
		await expect.poll(() => owl(page).evaluate(el => parseFloat((el as HTMLCanvasElement).style.width) / 206 * 584.12)).toBeGreaterThan(width - 2);
		await expect(logo(page).getByRole('img')).toHaveCSS('clip-path', 'inset(0px 0px 0px 32%)');
		const seen = () => owl(page).evaluate(el => (el as HTMLCanvasElement).toDataURL());
		const before = await seen();
		await expect.poll(async () => await seen() !== before).toBe(true);
	}
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	await expect(logo(page)).toHaveCount(0);
	const last = await paints(page);
	await page.waitForTimeout(700);
	expect(await paints(page)).toBe(last);
	expect(app.errors).toEqual([]);
});

test('in «Más» it floats whole, and it is the only one', async ({ app, page }) => {
	await app.open();
	await app.button('Más').click();
	const small = page.locator('.nu-more .nu-owl canvas');
	await expect(small).toHaveCSS('opacity', '1');
	await expect(page.locator('.nu-owl')).toHaveCount(1);
	expect(await small.evaluate(el => el.getBoundingClientRect().left - el.closest('.nu-more')!.getBoundingClientRect().left)).toBeGreaterThanOrEqual(0);
});

test('on its own it has a blot of paper in the dark, and its room in both: what is around it does not move', async ({ app, page }) => {
	await onDay(page, '2027-03-01T10:00');
	await page.addInitScript(() => { localStorage.removeItem('diorame-help-offered'); localStorage.removeItem('diorame-letter-seen'); });
	const size = async (what: string) => { const b = (await page.locator(what).boundingBox())!; return [b.width, b.height].map(Math.round); };
	const seen: { row: number; card: number[] }[] = [];
	for (const paper of ['light', 'dark']) {
		await app.open();
		if (paper === 'dark') await page.keyboard.press('Shift+D');
		const blot = page.locator('.nu-owl svg'), shown = paper === 'dark' ? '1' : '0';
		await app.button('Más').click();
		await expect(blot).toHaveCSS('opacity', shown);
		// How wide it is depends on the video beside it, and that is a different one each time.
		const [, row] = await size('.nu-by');
		await app.button('Volver').click();
		await app.button('Empezar a dibujar').click();
		await expect(blot).toHaveCSS('opacity', shown);
		await expect(page.locator('.nu-help-card .nu-owl canvas')).toHaveCSS('opacity', '1');
		seen.push({ row, card: await size('.nu-help-card') });
	}
	expect(seen[1]).toEqual(seen[0]);
});

test('with less motion nothing is loaded, and asked for with the welcome open the whole logo is back', async ({ app, page }) => {
	const asked: string[] = [];
	page.on('request', r => { if (/\/owl(?!-wait)/.test(r.url())) asked.push(r.url()); });
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await app.open();
	await page.waitForTimeout(500);
	await isStill(page);
	expect(asked).toEqual([]);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await expect(owl(page)).toHaveCount(1);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await isStill(page);
});

for (const [what, file] of [['engine', '**/owlFloat-*.js'], ['shadow', '**/owl-shadow-*.png']]) test(`without its ${what}, the still logo and not a word`, async ({ app, page }) => {
	let refused = 0;
	await page.route(file, r => { refused++; return r.abort(); });
	await app.open();
	await expect.poll(() => refused).toBeGreaterThan(0);
	await page.waitForTimeout(400);
	await isStill(page);
	await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
	expect(app.errors).toEqual([]);
});
