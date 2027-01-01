// The Eraser that works with a stroke, in the new interface: what is seen while erasing is what stays, the same in DRAW, in CINEMA and in
// the picture that goes out; and it is saved, opened and undone as any other.
import type { Page } from '@playwright/test';
import { test, expect, atRelease, contentOf, type App } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

const LINES = ['Tinta', 'Tinta limpia', 'Fluido', 'Uniforme'];
type Saved = { isEraser?: boolean; points: { x: number; y: number }[] };
const key = (page: Page, name: string) => page.locator(`.nu-piece [data-key="${name}"]`);
const option = (app: App, id: string) => app.page.locator(`[data-option=${id}]`);
async function options(app: App) {
	await app.page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(app.page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
}
async function sheet(app: App) {
	const { mouse } = app.page;
	await app.button('Blob').click();
	await mouse.move(400, 220);
	await mouse.down();
	for (const [x, y] of [[950, 220], [950, 580], [400, 580], [400, 225]]) await mouse.move(x, y, { steps: 12 });
	await mouse.up();
}
async function rub(app: App, lift = true) {
	const { mouse } = app.page;
	await mouse.move(470, 300);
	await mouse.down();
	for (let i = 1; i <= 60; i++) await mouse.move(470 + i * 6.5, 400 + 95 * Math.cos(i / 6) + (i % 2 ? 2 : -2));
	if (lift) await mouse.up();
}
/** The Eraser with a stroke, in one of its lines. */
async function eraseWith(app: App, name: string) {
	await app.button('Borrador').click();
	await options(app);
	await option(app, 'way').click();
	await expect(option(app, 'way')).toHaveAttribute('aria-label', 'Cómo borra: Trazo');
	const line = option(app, 'line');
	for (let i = 0; i < 4 && await line.getAttribute('aria-label') !== `Modo de trazo: ${name}`; i++) await line.click();
	await expect(line).toHaveAttribute('aria-label', `Modo de trazo: ${name}`);
}
/** Where there is ink, of a picture brought to the box of its ink: the same one from nearer or from further is the same. */
const inkOf = (page: Page, url: string) => page.evaluate(async url => {
	const image = await createImageBitmap(await (await fetch(url)).blob()), canvas = new OffscreenCanvas(image.width, image.height), ctx = canvas.getContext('2d')!;
	ctx.drawImage(image, 0, 0);
	const { width: w, height: h } = canvas, { data } = ctx.getImageData(0, 0, w, h);
	const isInk = (x: number, y: number) => { const i = (y * w + x) * 4; return Math.max(...[0, 1, 2].map(c => Math.abs(data[i + c] - data[c + 4 * (20 * w + 20)]))) > 70; };
	let left = w, right = 0, top = h, bottom = 0;
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isInk(x, y)) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
	return Array.from({ length: 300 * 200 }, (_, i) => (isInk(Math.round(left + (i % 300 + .5) / 300 * (right - left)), Math.round(top + (Math.floor(i / 300) + .5) / 200 * (bottom - top))) ? 1 : 0));
}, url);
const apart = (a: number[], b: number[]) => a.reduce((n, v, i) => n + (v === b[i] ? 0 : 1), 0) / a.length;
const seen = (app: App) => app.canvas.evaluate(c => (c as HTMLCanvasElement).toDataURL());
/** How many pixels of two pictures of the same size are not the same, by more than a hair or by what is said (of 255). */
const changed = (page: Page, a: string, b: string, by = 24) => page.evaluate(async ([a, b, by]) => {
	const [p, q] = await Promise.all([a, b].map(async url => { const image = await createImageBitmap(await (await fetch(url)).blob()), c = new OffscreenCanvas(image.width, image.height).getContext('2d')!; c.drawImage(image, 0, 0); return c.getImageData(0, 0, image.width, image.height).data; }));
	let n = 0;
	for (let i = 0; i < p.length; i += 4) if (Math.max(...[0, 1, 2].map(c => Math.abs(p[i + c] - q[i + c]))) > by) n++;
	return n;
}, [a, b, by] as const);

for (const name of LINES) test(`${name}: the hole under the pen is the one that stays, in DRAW, in CINEMA and in the picture`, async ({ app, page }) => {
	await app.startDrawing();
	await sheet(app);
	await eraseWith(app, name);
	await page.mouse.move(1150, 300);
	await page.waitForTimeout(400);
	const whole = await seen(app), live = await atRelease(page);
	await rub(app);
	await page.waitForTimeout(300);
	const left = await seen(app);
	expect(await changed(page, whole, left)).toBeGreaterThan(5000);
	// A long stroke is painted by stretches under the pen (growingStroke.ts): the tone of an edge can be another, never half a pixel of it.
	expect(await changed(page, await live(), left, 128)).toBe(0);

	const dior = await app.save('hueco'), [, hole] = dior.shapes as unknown as Saved[];
	expect(hole.isEraser).toBe(true);
	for (const field of ['brushMode', 'originalPoints', 'hand', 'eraserPolygon']) expect(hole, field).not.toHaveProperty(field);

	await page.keyboard.press('Control+z');
	await expect.poll(async () => changed(page, whole, await seen(app))).toBeLessThan(5);
	await page.keyboard.press('Control+Shift+z');
	await expect.poll(async () => changed(page, left, await seen(app))).toBeLessThan(5);

	const other = await app.tab(), off = Object.fromEntries(Object.keys(dior.postProcessingEnabled).map(fx => [fx, false]));
	await other.open();
	await other.openFile('hueco.dior', { ...dior, cinematicType: 'flat', postProcessingEnabled: off });
	await key(other.page, 'drawing').click();
	await other.page.waitForTimeout(500);
	const drawn = await inkOf(page, await seen(other));
	expect(apart(drawn, await inkOf(page, left)), 'opened again').toBeLessThan(.004);
	await key(other.page, 'cinematic').click();
	await other.page.waitForTimeout(1200);
	expect(apart(drawn, await inkOf(page, await seen(other))), 'CINEMA').toBeLessThan(.015);
	const download = other.page.waitForEvent('download', { timeout: 60_000 });
	await key(other.page, 'export').click();
	await other.page.locator('[data-to=capture]').click();
	await other.page.locator('.nu-do').click();
	expect(apart(drawn, await inkOf(page, `data:image/png;base64,${(await contentOf(await download)).toString('base64')}`)), 'the picture').toBeLessThan(.015);
	expect(other.errors).toEqual([]);
});

test('its settings are its own, are remembered, and change nothing that is drawn or erased', async ({ app, page }) => {
	await app.startDrawing();
	await sheet(app);
	await app.button('Pincel').click();
	await options(app);
	const pincel = await option(app, 'line').getAttribute('aria-label'), wide = await option(app, 'size').getAttribute('aria-valuenow');
	await app.stroke([450, 650], [900, 660]);
	await app.button('Borrador').click();
	await options(app);
	// From the factory, the patch of always.
	await expect(option(app, 'way')).toHaveAttribute('aria-label', 'Cómo borra: Mancha');
	await expect(option(app, 'organic')).toBeVisible();
	await expect(option(app, 'size')).toHaveCount(0);
	await eraseWith(app, 'Fluido');
	await expect(option(app, 'organic')).toHaveCount(0);
	await rub(app);
	const before = await app.save('ajustes');

	await options(app);
	for (const id of ['line', 'smooth', 'symmetry']) await option(app, id).click();
	const box = (await option(app, 'size').boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2, box.y - 60, { steps: 8 });
	await page.mouse.up();
	await options(app);
	const size = await option(app, 'size').getAttribute('aria-valuenow');
	expect(Number(size)).toBeGreaterThan(25);
	expect((await app.save()).shapes).toEqual(before.shapes);
	await app.button('Pincel').click();
	await options(app);
	await expect(option(app, 'line')).toHaveAttribute('aria-label', pincel!);
	await expect(option(app, 'size')).toHaveAttribute('aria-valuenow', wide!);

	const other = await app.tab();
	await other.startDrawing();
	await other.button('Borrador').click();
	await options(other);
	await expect(option(other, 'way')).toHaveAttribute('aria-label', 'Cómo borra: Trazo');
	await expect(option(other, 'line')).toHaveAttribute('aria-label', 'Modo de trazo: Uniforme');
	await expect(option(other, 'size')).toHaveAttribute('aria-valuenow', size!);
	expect(other.errors).toEqual([]);
});

test('Formas al mantener with a stroke: held still at its end, a line is cut straight', async ({ app, page }) => {
	await app.startDrawing();
	await sheet(app);
	await eraseWith(app, 'Uniforme');
	await page.mouse.move(480, 400);
	await page.mouse.down();
	for (let i = 1; i <= 40; i++) await page.mouse.move(480 + i * 10, 400 + 5 * Math.sin(i / 3));
	await page.waitForTimeout(800);
	await page.mouse.up();
	const [, hole] = (await app.save('recta')).shapes as unknown as Saved[], across = hole.points.map(p => p.y);
	// As thick as it is set, and not a unit more: it no longer waves.
	expect(Math.max(...across) - Math.min(...across)).toBeLessThan(25 * 1.05 + 1.5);
	expect(hole.isEraser).toBe(true);
});

test('the help of the Eraser shows each of its things, and leaves it as it was', async ({ app, page }) => {
	await app.startDrawing();
	await page.locator('.nu-file [data-key=file]').click();
	await page.locator('.nu-file [data-key=help]').click();
	const card = page.locator('.nu-help-card'), title = card.getByRole('heading');
	await expect(title).toHaveText('Ayuda');
	const at = (await app.button('Borrador').boundingBox())!;
	await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
	await expect(title).toHaveText('Borrador');
	await card.getByRole('button', { name: /\(8\)/ }).click();
	for (const [name, id] of [['Mancha, Trazo o Elemento', 'way'], ['Simetría', 'symmetry'], ['Orgánico', 'organic'], ['Tipo de trazo', 'line'], ['Tamaño', 'size'], ['Suavizado', 'smooth'], ['Formas al mantener', 'shapes'], ['Forma perfecta', 'perfect']]) {
		await expect(title).toHaveText(name);
		await expect(option(app, id)).toBeVisible();
		await expect(page.locator('.nu-help-ring')).toHaveAttribute('data-on', '');
		await page.keyboard.press('ArrowRight');
	}
	await page.keyboard.press('Escape');
	await expect(card).toHaveCount(0);
	await app.button('Borrador').click();
	await options(app);
	await expect(option(app, 'way')).toHaveAttribute('aria-label', 'Cómo borra: Mancha');
	expect(await page.evaluate(() => JSON.parse(localStorage.getItem('diorame-eraser') ?? '{"as":"patch"}').as)).toBe('patch');
});
