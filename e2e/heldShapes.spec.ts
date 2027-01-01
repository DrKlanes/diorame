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

type Drawn = { points: { x: number; y: number }[]; originalPoints?: { x: number; y: number }[] };
const shapes = async (app: App, name?: string) => (await app.save(name)).shapes as unknown as Drawn[];
const apart = (a: Drawn[], b: Drawn[]) => Math.max(...a.map((s, k) => (s.points.length !== b[k].points.length ? Infinity : Math.max(...s.points.map((p, i) => Math.hypot(p.x - b[k].points[i].x, p.y - b[k].points[i].y))))));

for (const [tool, ids] of [['Blob', ['smooth', 'organic']], ['Pincel', ['smooth']]] as const) test(`${tool}: Suavizado${tool === 'Blob' ? ' and Orgánico' : ''} change a rectangle that is already drawn, on both sides of the symmetry, and give it back, also after opening the drawing again`, async ({ app, page }) => {
	await app.startDrawing();
	await app.button(tool).click();
	await turnOn(app, 'shapes');
	await turnOn(app, 'symmetry');
	await hold(app, 260, 200, 260, 200);
	await page.mouse.up();
	const first = await shapes(app, 'formas');
	expect(first).toHaveLength(2);
	for (const id of ids) {
		await turnOn(app, id);
		const on = await shapes(app);
		expect(apart(on, first), id).toBeGreaterThan(2);
		await page.keyboard.press('Control+z');
		expect(apart(await shapes(app), first), id).toBe(0);
		await page.keyboard.press('Control+y');
		expect(apart(await shapes(app), on), id).toBe(0);
		await option(app, id).click();
		expect(apart(await shapes(app), first), id).toBeLessThan(0.002);
	}
	await turnOn(app, 'smooth');
	const on = await app.save();
	const other = await app.tab();
	await other.open();
	await other.openFile('formas.dior', on);
	await other.button(tool).click();
	await other.page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(option(other, 'smooth')).toHaveAttribute('aria-pressed', 'true');
	await option(other, 'smooth').click();
	expect(apart(await shapes(other), first)).toBeLessThan(0.002);
	expect([...app.errors, ...other.errors]).toEqual([]);
});

test('Suavizado on from the start: what is held is what stays, with Blob, with the Pincel and with the Eraser', async ({ app, page }) => {
	await app.startDrawing();
	for (const [i, tool] of ['Blob', 'Pincel', 'Borrador'].entries()) {
		await app.button(tool).click();
		await turnOn(app, 'shapes');
		await turnOn(app, 'smooth');
		await hold(app, i === 1 ? 760 : 250, 180, 380, 260);
		const live = await app.canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
		await page.mouse.up();
		await page.waitForTimeout(300);
		const far = await page.evaluate(async live => {
			const image = new Image();
			image.src = live;
			await image.decode();
			const data = [image, document.querySelector('canvas')!].map(from => { const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!; c.width = image.width; c.height = image.height; x.drawImage(from, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; });
			return data[0].reduce((n, v, k) => n + (Math.abs(v - data[1][k]) > 128 ? 1 : 0), 0);
		}, live);
		expect(far, tool).toBe(0);
	}
});

test('«Forma perfecta» keeps its place in the three tools that have it: turning Formas on and off moves nothing, and it comes back as it was', async ({ app, page }) => {
	await app.startDrawing();
	const perfect = option(app, 'perfect');
	const spots = () => page.locator('[data-option], [data-tool]').evaluateAll(all => all.map(el => { const b = el.getBoundingClientRect(); return [(el as HTMLElement).dataset.option ?? (el as HTMLElement).dataset.tool, b.x, b.y]; }));
	for (const tool of ['Blob', 'Pincel', 'Borrador']) {
		await app.button(tool).click();
		await page.waitForTimeout(700);
		if (tool === 'Borrador') await expect(option(app, 'way')).toHaveAttribute('aria-label', 'Cómo borra: Mancha');
		const shapes = option(app, 'shapes');
		await shapes.hover();
		await page.waitForTimeout(700);
		if (await shapes.getAttribute('aria-pressed') === 'true') await shapes.click();
		const before = await spots();
		await expect(shapes).toHaveAttribute('aria-pressed', 'false');
		await expect(perfect).toBeDisabled();
		await expect(perfect).toHaveAttribute('aria-pressed', 'false');
		await shapes.click();
		await expect(perfect).toBeEnabled();
		// From the second tool on, as it was left in the one before.
		if (tool === 'Blob') await perfect.click();
		await expect(perfect).toHaveAttribute('aria-pressed', 'true');
		await shapes.hover();
		await page.waitForTimeout(500);
		expect(await spots()).toEqual(before);
		await shapes.click();
		await expect(perfect).toBeDisabled();
		await expect(perfect).toHaveAttribute('aria-pressed', 'false');
		await page.waitForTimeout(500);
		expect(await spots()).toEqual(before);
	}
	expect(app.errors).toEqual([]);
});
