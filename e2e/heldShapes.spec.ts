// «Formas al mantener» in the new interface: the corners of a rectangle are alive in everything that is seen of it (docs/quickshape-investigacion.md).
import type { Page } from '@playwright/test';
import { test, expect, contentOf, type App } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

const option = (app: App, id: string) => app.page.locator(`[data-option=${id}]`);
/** An option of the tool in hand, on. */
async function turnOn(app: App, id: string) {
	await app.page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(app.page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
	if (await option(app, id).getAttribute('aria-pressed') !== 'true') await option(app, id).click();
	await expect(option(app, id)).toHaveAttribute('aria-pressed', 'true');
}
/** A rectangle by hand, held still at its end until it is one. The pen stays down. */
async function hold({ page }: App, x: number, y: number, w: number, h: number) {
	await page.mouse.move(x + 0.4 * w, y);
	await page.mouse.down();
	for (const [to, at] of [[x + w, y], [x + w, y + h], [x, y + h], [x, y], [x + 0.38 * w, y + 1]]) await page.mouse.move(to, at, { steps: 24 });
	await page.waitForTimeout(800);
}
type Area = [x: number, y: number, w: number, h: number];
/** How full the four corners of a rectangle are, 1 for a live one: of the box of what stands out in an area, the three pixels of each corner against
 *  those half way along its sides, which can fall between two pixels. Of the canvas, or of a picture. */
const corners = (page: Page, ink: 'dark' | 'light', area?: Area, picture?: { data: string; type: string }) => page.evaluate(async ([ink, area, picture]) => {
	let from: CanvasImageSource = document.querySelector('canvas')!, [x, y, w, h] = area ?? [0, 0, 0, 0];
	if (picture) {
		const image = new Image();
		image.src = `data:${picture.type};base64,${picture.data}`;
		await image.decode();
		from = image; w ||= image.width; h ||= image.height;
	}
	const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	canvas.width = w; canvas.height = h;
	ctx.fillStyle = '#eee';
	ctx.fillRect(0, 0, w, h);
	ctx.drawImage(from, x, y, w, h, 0, 0, w, h);
	const { data } = ctx.getImageData(0, 0, w, h), full = (i: number, j: number) => { const v = data[4 * (j * w + i) + 1] / 235; return Math.min(1, ink === 'dark' ? 1 - v : v); };
	let [l, t, r, b] = [w, h, 0, 0];
	for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (full(i, j) > 0.5) { l = Math.min(l, i); t = Math.min(t, j); r = Math.max(r, i); b = Math.max(b, j); }
	const mx = (l + r) >> 1, my = (t + b) >> 1;
	return Math.min(...[[l, t, 1, 1], [r, t, -1, 1], [r, b, -1, -1], [l, b, 1, -1]].map(([i, j, dx, dy]) => {
		const side = full(i, my), end = full(mx, j);
		return (full(i, j) + full(i + dx, j) + full(i, j + dy)) / (side * end + end + side);
	}));
}, [ink, area, picture] as const);
const pictureOf = async (app: App, ask: () => Promise<void>, type: string) => {
	const download = app.page.waitForEvent('download');
	await ask();
	return { data: (await contentOf(await download)).toString('base64'), type };
};
const ALIVE = 0.85;

for (const perfect of [false, true]) test(`a rectangle of Blob${perfect ? ', with Forma perfecta' : ''}: its corners are alive while it is held, when let go, in the SVG, in the PNG and in CINEMA`, async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Blob').click();
	await turnOn(app, 'shapes');
	if (perfect) await turnOn(app, 'perfect');
	await hold(app, 400, 200, 360, 240);
	const around: Area = [380, 180, 400, 290];
	expect(await corners(page, 'dark', around), 'held').toBeGreaterThan(ALIVE);
	await page.mouse.up();
	await page.waitForTimeout(300);
	expect(await corners(page, 'dark', around), 'let go').toBeGreaterThan(ALIVE);

	expect(await corners(page, 'dark', undefined, await pictureOf(app, () => page.keyboard.press('Control+e'), 'image/svg+xml')), 'SVG').toBeGreaterThan(ALIVE);
	await page.locator('.nu [data-key=export]').first().click();
	await page.locator('[data-to=capture]').click();
	expect(await corners(page, 'dark', undefined, await pictureOf(app, () => page.locator('.nu-do').click(), 'image/png')), 'PNG').toBeGreaterThan(ALIVE);
	await page.keyboard.press('Escape');
	await app.button('Cine').click();
	await page.waitForTimeout(1500);
	expect(await corners(page, 'dark', [200, 100, 900, 600]), 'CINEMA').toBeGreaterThan(ALIVE);
});

test('a window of the Eraser, with a patch: its corners are alive, held and let go', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Blob').click();
	await turnOn(app, 'shapes');
	await hold(app, 300, 150, 640, 420);
	await page.mouse.up();
	await app.button('Borrador').click();
	await turnOn(app, 'shapes');
	await hold(app, 450, 240, 300, 200);
	await page.mouse.up();
	await page.waitForTimeout(300);
	expect(await corners(page, 'light', [420, 210, 360, 260])).toBeGreaterThan(ALIVE);
});
