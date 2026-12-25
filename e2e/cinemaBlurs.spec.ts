import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

// Glow and depth of field in Cine where the browser cannot blur a canvas (Safari; Chromium does as it does with the flag below):
// while the view moves they are pictures kept with each layer (canvas/softLayer.ts), and at rest today's calculation.
type Pictures = { on: boolean; hold: boolean; stats: { blurred: number }; bytes: () => number };
type Spied = Window & { __pictures: Pictures; __noCanvas?: boolean };

const blurs = (page: Page) => page.evaluate(() => { const p = (window as unknown as Spied).__pictures; return { on: p.on, blurred: p.stats.blurred, bytes: p.bytes() }; });
const sheet = (app: App) => app.canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());

/** A few strokes in Cine with both effects, going round them. */
async function blurredDrawing(app: App) {
	await app.page.addInitScript(() => {
		localStorage.setItem('diorame-force-blur-compat', 'true');
		const real = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => RenderingContext | null;
		const had = new WeakSet<HTMLCanvasElement>();
		HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
			if ((window as unknown as Spied).__noCanvas && !had.has(this)) return null;
			had.add(this);
			return real.apply(this, args);
		} as typeof HTMLCanvasElement.prototype.getContext;
	});
	await app.page.goto('/?perf=1');
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	for (const y of [300, 380, 460]) await app.stroke([450, y], [900, y + 60]);
	await app.button('Cine').click();
	for (const name of ['Resplandor', 'Profundidad de campo']) await app.button(name).click();
	await app.button('Arco').click();
	await expect.poll(async () => (await blurs(app.page)).blurred, { timeout: 15_000 }).toBeGreaterThan(20);
}

test('a view that stops ends on the frame that strokes alone would have painted', async ({ app }) => {
	await blurredDrawing(app);
	await app.button('Plana · de frente, como en Dibujo, con los FX').click();
	await app.page.mouse.move(683, 450);
	const before = (await blurs(app.page)).blurred;
	for (let i = 0; i < 12; i++) await app.page.mouse.wheel(0, 12);
	await expect.poll(async () => (await blurs(app.page)).blurred).toBeGreaterThan(before);
	// The dissolve, and the grace of the idle guard.
	await app.page.waitForTimeout(1200);
	const rest = await sheet(app);
	await app.page.evaluate(() => { (window as unknown as Spied).__pictures.on = false; });
	await app.page.mouse.move(690, 455);
	await app.page.waitForTimeout(700);
	expect(await sheet(app) === rest).toBe(true);
});

test('a browser without memory for the blurs goes on with today’s, and says nothing', async ({ app }) => {
	await blurredDrawing(app);
	await app.page.evaluate(() => { (window as unknown as Spied).__noCanvas = true; });
	await app.button('Zoom').click();
	await expect.poll(async () => (await blurs(app.page)).on, { timeout: 15_000 }).toBe(false);
	expect((await blurs(app.page)).bytes).toBe(0);
	const { blurred } = await blurs(app.page), before = await sheet(app);
	await expect.poll(async () => await sheet(app) === before, { timeout: 15_000 }).toBe(false);
	expect((await blurs(app.page)).blurred).toBe(blurred);
	await expect(app.page.locator('[data-sonner-toast]')).toHaveCount(0);
});
