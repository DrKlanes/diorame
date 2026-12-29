// The gradient under the pen, in the new interface: what is seen while drawing is what stays.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

const picture = (app: App) => app.canvas.evaluate((c: HTMLCanvasElement) => { const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; s.getContext('2d')!.drawImage(c, 0, 0); return s.toDataURL(); });
/** Pixels that differ between two pictures, by more than what the two ways of adding up a gradient round to. */
const apart = (page: Page, a: string, b: string) => page.evaluate(async urls => {
	const [p, q] = await Promise.all(urls.map(async url => {
		const image = await createImageBitmap(await (await fetch(url)).blob()), s = new OffscreenCanvas(image.width, image.height), g = s.getContext('2d')!;
		g.drawImage(image, 0, 0);
		return g.getImageData(0, 0, s.width, s.height).data;
	}));
	let n = 0;
	for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 10) n++;
	return n;
}, [a, b]);
const still = (page: Page) => page.waitForTimeout(400);

async function begin(app: App, page: Page) {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.button('Rojo').click();
}
const finish = (page: Page, name: string) => page.locator(`[data-station=${name}]`).evaluate(g => (g as unknown as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));

/** Round and round from (300, 300), and what was seen just before letting go. */
async function loop(app: App, page: Page, samples: number, hold: number) {
	await page.mouse.move(300, 300);
	await page.mouse.down();
	for (let i = 1; i <= samples; i++) await page.mouse.move(300 + (70 + i / 12) * Math.sin(i / 6), 300 + (70 + i / 9) * (1 - Math.cos(i / 6)));
	await page.waitForTimeout(hold);
	const live = await picture(app);
	await page.mouse.up();
	await still(page);
	return live;
}

for (const tool of ['Pincel', 'Blob']) for (const look of ['gradient', 'fade']) for (const symmetry of [false, true]) test(`${tool}, ${look}${symmetry ? ', with symmetry' : ''}: short, held into a shape and long, it is painted as it stays`, async ({ app, page }) => {
	await begin(app, page);
	await app.button(tool).click();
	await finish(page, look);
	await expect(page.locator(`[data-station=${look}]`)).toHaveAttribute('aria-pressed', 'true');
	if (symmetry) await page.getByRole('button', { name: /^Simetría/ }).evaluate(b => (b as HTMLElement).click());
	for (const [samples, hold] of [[38, 100], [38, 1000], [420, 100]]) {
		await page.mouse.move(300, 300);
		await app.canvasInReach();
		await still(page);
		const before = await picture(app), live = await loop(app, page, samples, hold), left = await picture(app);
		expect(await apart(page, before, left), `${samples} ${hold}`).toBeGreaterThan(1500);
		// A long one is painted by stretches: here and there, a soft px of its edge where two of them meet. On each side.
		expect(await apart(page, live, left), `${samples} ${hold}`).toBeLessThan(symmetry ? 80 : 40);
		await page.keyboard.press('Control+z');
		if (hold > 500) await page.keyboard.press('Control+z');
	}
});
