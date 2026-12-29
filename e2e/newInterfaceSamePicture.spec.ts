// The same settings of the effects are the same picture in the new interface of CINEMA and in today's, to the pixel. All but the particles, that are never still, and Super Riso, that takes seconds here for each picture. In a file of its own:
// it is compared without a graphics card, whose edges are never twice the same.
import { readFileSync } from 'node:fs';
import { test, expect, type App } from './app';

test.use({ launchOptions: { args: ['--disable-gpu', '--disable-accelerated-2d-canvas'] } });

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
type Saved = { postProcessingEnabled: Record<string, boolean> };
const saved = async (app: App) => (await app.save()) as unknown as Saved;
const ROW = ['grain', 'grunge', 'riso', 'vignette', 'chromaticAberration', 'distortion', 'glow', 'dof', 'fog', 'wiggle', 'livingInk', 'pixelArt'];

async function openCine(app: App, isNew: boolean, file: object) {
	await app.page.addInitScript(is => { if (is) localStorage.setItem('diorame-interfaz', 'nueva'); else localStorage.removeItem('diorame-interfaz'); }, isNew);
	await app.open();
	await app.openFile('efectos.dior', file);
	await app.button('Cine').click();
	if (isNew) await expect(app.page.locator('[data-fx=grain]')).toBeVisible({ timeout: 60_000 });
	else await expect(app.button('Expandir panel de FX')).toBeVisible({ timeout: 60_000 });
}

test('the same settings are the same picture as in today\'s interface', async ({ app, page }) => {
	test.setTimeout(600_000);
	/** The view, with the clock and the chance held: the grain and the stop motion live on them. */
	const look = async (a: App) => {
		await a.page.evaluate(() => { Date.now = () => 1.8e12; Math.random = () => .37; });
		const read = () => a.canvas.evaluate(async (c: HTMLCanvasElement) => {
			const flat = new OffscreenCanvas(c.width, c.height), ctx = flat.getContext('2d', { willReadFrequently: true })!;
			ctx.drawImage(c, 0, 0);
			return [...new Uint8Array(await crypto.subtle.digest('SHA-256', ctx.getImageData(0, 0, c.width, c.height).data))].join();
		});
		let last = '';
		await expect.poll(async () => { const now = await read(), same = now === last; last = now; return same; }, { timeout: 120_000, intervals: [600] }).toBe(true);
		return last;
	};
	// Saved once first: a file rounds the points of its strokes, and that alone moves some pixels.
	const off = Object.fromEntries(Object.keys(example.postProcessingEnabled).map(k => [k, false]));
	await openCine(app, true, { ...example, projectName: 'efectos', cinematicType: 'orbit', postProcessingEnabled: off });
	const start = await saved(app);
	const mine = await app.tab();
	await openCine(mine, true, start);
	for (const key of ROW) {
		const b = (await mine.page.locator(`[data-fx=${key}]`).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height - 28;
		await page.waitForTimeout(100);
		await mine.page.mouse.move(x, y);
		await mine.page.mouse.down();
		await mine.page.mouse.move(x, y - (key === 'distortion' ? -40 : 60), { steps: 10 });
		await mine.page.mouse.up();
	}
	// And with the options of the pixels moved (the ones of the last one touched are out).
	await mine.page.locator('[data-opt=depth]').click();
	const made = await saved(mine);
	for (const key of ROW) expect(made.postProcessingEnabled[key], key).toBe(true);
	const picture = await look(mine);
	expect(picture).not.toBe(await look(app));

	const today = await app.tab();
	await openCine(today, false, made);
	expect(await look(today)).toBe(picture);
});
