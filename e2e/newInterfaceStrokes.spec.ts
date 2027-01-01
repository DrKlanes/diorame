// Suavizado and Orgánico after drawing, and the two groups of options (docs/trazo-vivo.md).
import { test, expect, type App } from './app';

type Stroke = { points: { x: number; y: number }[]; originalPoints?: unknown[]; hand?: { on?: string } };

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

/** A hand that shakes, so that there is something to smooth. */
async function shaky(app: App, y: number) {
	const { mouse } = app.page;
	await mouse.move(350, y);
	await mouse.down();
	for (let i = 1; i <= 40; i++) await mouse.move(350 + i * 9, y + 40 * Math.sin(i / 9) + (i % 2 ? 4 : -4));
	await mouse.up();
}
const option = (app: App, id: string) => app.page.locator(`[data-option=${id}]`);
async function press(app: App, id: string) {
	await app.page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(app.page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
	await option(app, id).click();
}
const strokes = async (app: App, name?: string) => (await app.save(name)).shapes as unknown as Stroke[];
const apart = (a: Stroke, b: Stroke) => (a.points.length !== b.points.length ? Infinity : Math.max(...a.points.map((p, i) => Math.hypot(p.x - b.points[i].x, p.y - b.points[i].y))));

test('Orgánico and Suavizado change the blobs that are drawn and leave the strokes of the Pincel alone; undo takes the button along', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await shaky(app, 220);
	await app.button('Blob').click();
	await shaky(app, 420);
	const [stroke, plain] = await strokes(app, 'trazo vivo');

	await press(app, 'organic');
	const [sameStroke, organic] = await strokes(app);
	expect(sameStroke).toEqual(stroke);
	expect(apart(plain, organic)).toBeGreaterThan(1);
	await press(app, 'smooth');
	await expect(option(app, 'organic')).toHaveAttribute('aria-pressed', 'false');

	await page.keyboard.press('Control+z');
	await expect(option(app, 'organic')).toHaveAttribute('aria-pressed', 'true');
	expect(apart(organic, (await strokes(app))[1])).toBe(0);
	await page.keyboard.press('Control+z');
	await expect(option(app, 'organic')).toHaveAttribute('aria-pressed', 'false');
	expect(apart(plain, (await strokes(app))[1])).toBe(0);
});

test('a drawing opened again says how its strokes are, and they are still changed and given back', async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await shaky(app, 300);
	await press(app, 'smooth');
	const saved = await app.save('suave');
	const [smooth] = saved.shapes as unknown as Stroke[];

	const other = await app.tab();
	await other.open();
	await other.openFile('suave.dior', saved);
	await other.button('Pincel').click();
	await expect(option(other, 'smooth')).toHaveAttribute('aria-pressed', 'true');
	await press(other, 'smooth');
	expect(apart(smooth, (await strokes(other))[0])).toBeGreaterThan(0.5);
	await press(other, 'smooth');
	expect(apart(smooth, (await strokes(other))[0])).toBeLessThan(0.002);
	expect(other.errors).toEqual([]);
});

test('a line parts what can be changed later from what is decided when drawing, only with the options open', async ({ app, page }) => {
	await app.startDrawing();
	const line = page.locator('.nu-part');
	for (const [tool, last] of [['Pincel', 'smooth'], ['Blob', 'smooth'], ['Borrador', null], ['Mover', null]] as const) {
		await app.button(tool).click();
		await app.button(tool).hover();
		await expect(line).toHaveCSS('opacity', last ? '1' : '0');
		if (!last) continue;
		const at = async (id: string) => { const b = (await option(app, id).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
		await expect.poll(async () => { const a = await at(last), b = await at('inside'), c = await at('behind'); return Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(b.x - c.x, b.y - c.y); }).toBeGreaterThan(8);
	}
	await app.button('Pincel').click();
	await app.stroke([400, 250], [700, 300]);
	await expect(line).toHaveCSS('opacity', '0');
});

test('while the thickness is pulled no layer is read back, and the whole pull is one undo step', async ({ app, page }) => {
	await page.addInitScript(() => {
		const read = CanvasRenderingContext2D.prototype.getImageData;
		CanvasRenderingContext2D.prototype.getImageData = function (...a) { (window as never as { reads: number }).reads = ((window as never as { reads?: number }).reads ?? 0) + 1; return read.apply(this, a as never); };
	});
	await app.startDrawing();
	await app.button('Pincel').click();
	await shaky(app, 300);
	await app.button('Borrador').click();
	await shaky(app, 320);
	await app.button('Pincel').click();
	const before = await strokes(app, 'grosor');
	await page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
	await option(app, 'size').hover();
	const size = (await option(app, 'size').boundingBox())!, x = size.x + size.width / 2, y = size.y + size.height / 2;
	const reads = () => page.evaluate(() => (window as never as { reads?: number }).reads ?? 0);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 20, y, { steps: 4 });
	await page.waitForTimeout(1200);
	const was = await reads();
	for (let i = 1; i <= 12; i++) { await page.mouse.move(x + 20 + i * 4, y); await page.waitForTimeout(30); }
	expect(await reads()).toBe(was);
	await page.mouse.up();
	expect(apart(before[0], (await strokes(app))[0])).toBeGreaterThan(1);
	await page.keyboard.press('Control+z');
	expect(apart(before[0], (await strokes(app))[0])).toBe(0);
});
