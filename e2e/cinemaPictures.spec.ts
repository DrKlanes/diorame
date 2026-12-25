import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

// Cine moves pictures of the layers while its camera moves (canvas/movingPictures.ts). Whatever happens to them, the view goes on.
type Pictures = { on: boolean; stats: { moved: number }; bytes: () => number };
type Spied = Window & { __pictures: Pictures; __noCanvas?: boolean };

const pictures = (page: Page) => page.evaluate(() => { const p = (window as unknown as Spied).__pictures; return { on: p.on, moved: p.stats.moved, bytes: p.bytes() }; });

/** A few strokes, and Cine going round them. */
async function movingDrawing(app: App) {
	await app.page.addInitScript(() => {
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
	await app.button('Arco').click();
	await expect.poll(async () => (await pictures(app.page)).moved, { timeout: 15_000 }).toBeGreaterThan(20);
}

const moves = async (app: App) => {
	const before = await app.canvas.screenshot();
	await expect.poll(async () => (await app.canvas.screenshot()).equals(before), { timeout: 15_000 }).toBe(false);
};

test('a browser without memory for the pictures goes on with the strokes, and says nothing', async ({ app }) => {
	await movingDrawing(app);
	const colours = await app.colours();
	await app.page.evaluate(() => { (window as unknown as Spied).__noCanvas = true; });
	// Another camera needs other pictures.
	await app.button('Zoom').click();
	await expect.poll(async () => (await pictures(app.page)).on, { timeout: 15_000 }).toBe(false);
	expect((await pictures(app.page)).bytes).toBe(0);
	await moves(app);
	await app.page.evaluate(() => { (window as unknown as Spied).__noCanvas = false; }); // the reading of the colours needs one
	expect(await app.colours()).toBeGreaterThanOrEqual(Math.min(colours, 5));
	await expect(app.page.locator('[data-sonner-toast]')).toHaveCount(0);
});

test('leaving Cine lets the pictures go', async ({ app }) => {
	await movingDrawing(app);
	expect((await pictures(app.page)).bytes).toBeGreaterThan(0);
	await app.button('Dibujar').click();
	await expect.poll(async () => (await pictures(app.page)).bytes).toBe(0);
});
