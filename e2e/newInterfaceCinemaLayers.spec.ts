// The layers of the new interface in CINEMA: the same strip and the same larger view as in DRAW, that there is «Espacio». Order, depth and eye, with
// undo, save and reopen; the frames of an animation; and that none of it moves the camera or covers what is around.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Saved = { totalLayers: number; hiddenLayers: number[]; layerPositions?: number[]; shapes: { id: string; zIndex: number }[] };
const saved = async (app: App, name?: string) => (await app.save(name)) as unknown as Saved;
/** The strokes from the furthest layer to the nearest. There is one on each. */
const order = (s: Saved) => [...s.shapes].sort((a, b) => b.zIndex - a.zIndex).map(shape => shape.id);

const mark = (page: Page, n: number) => page.getByRole('slider', { name: `Capa ${n}`, exact: true });
const sheet = (page: Page, n: number) => page.locator(`.nu-sheet[data-sheet="${n - 1}"]`);
const at = async (page: Page, n: number) => Number(await mark(page, n).getAttribute('aria-valuenow'));
const view = (page: Page) => page.locator('.nu-layers');
const spaceKey = (page: Page) => page.locator('.nu-layers [data-key=wide]');
const settled = (page: Page) => page.waitForTimeout(700);
const undo = (page: Page) => page.keyboard.press('Control+z');
/** Pulls a layer along the rail, so many px up. */
async function pull(page: Page, n: number, up: number) {
	const b = (await mark(page, n).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y - up, { steps: 14 });
	await page.waitForTimeout(60);
	await page.mouse.up();
	await settled(page);
}
async function threeLayers(app: App) {
	await app.page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	for (let i = 0; i < 3; i++) {
		if (i) await app.button('Añadir capa').click();
		await app.canvasInReach();
		await app.stroke([300, 250 + i * 60], [600, 250 + i * 60]);
	}
}

test('order, depth and eye from CINEMA, with undo, save and reopen; no layer is made there', async ({ app, page }) => {
	await threeLayers(app);
	const before = await saved(app, 'capas en cine');
	await app.button('Cine').click();
	// One button for it, called the same with the view open.
	await expect(app.button('Espacio')).toHaveCount(1);
	await expect(app.button('Espacio')).toHaveAttribute('aria-expanded', 'false');
	await spaceKey(page).click();
	await expect(view(page)).toHaveAttribute('data-wide', 'true');
	await expect(app.button('Espacio')).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByRole('button', { name: 'Cerrar Espacio' })).toHaveCount(0);
	for (const name of ['Añadir capa', 'Importar imagen', 'Eliminar capa', 'Duplicar capa']) await expect(app.button(name)).toHaveCount(0);
	await settled(page);

	// In depth, and as one step.
	await pull(page, 3, 90);
	const far = await at(page, 3);
	expect(far).toBeGreaterThan(3);
	await undo(page);
	expect(await at(page, 3)).toBe(2);
	await page.keyboard.press('Control+Shift+z');
	expect(await at(page, 3)).toBe(far);
	// Past another: they change places, and one step brings both back.
	await pull(page, 1, 130);
	const swapped = await saved(app), [first, second, third] = order(before);
	expect(order(swapped)).toEqual([second, first, third]);
	await undo(page);
	expect(order(await saved(app))).toEqual([first, second, third]);
	expect(await at(page, 3)).toBe(far);
	await page.keyboard.press('Control+Shift+z');
	// Up, from the row over the view.
	await page.locator('.nu-crown').getByRole('button', { name: 'Subir capa' }).click();
	expect(order(await saved(app))).toEqual([second, third, first]);
	await app.button('Ocultar capa 1').click();

	const last = await saved(app);
	expect(last.hiddenLayers).toEqual([0]);
	expect(last.layerPositions).toHaveLength(3);
	// To DRAW and back it stays open.
	await app.button('Dibujar').click();
	await expect(view(page)).toHaveAttribute('data-wide', 'true');
	await app.button('Cine').click();
	await expect(view(page)).toHaveAttribute('data-wide', 'true');

	await app.open();
	await app.openFile('capas en cine.dior', last);
	await app.button('Cine').click();
	await spaceKey(page).click();
	await expect(app.button('Mostrar capa 1')).toBeVisible();
	expect([await at(page, 1), await at(page, 2), await at(page, 3)]).toEqual(last.layerPositions);
	expect(order(await saved(app))).toEqual(order(last));
	await app.button('Restablecer posiciones').click();
	expect([await at(page, 1), await at(page, 2), await at(page, 3)]).toEqual([0, 1, 2]);
	expect(app.errors).toEqual([]);
});

test('the frames of an animation are placed in depth and never cross; played flat there is nothing to place', async ({ app, page }) => {
	await threeLayers(app);
	const before = await saved(app, 'animacion');
	await page.locator('.nu-piece [data-key=file]').click();
	await page.locator('.nu-piece [data-key=animation]').click();
	await app.button('Cine').click();
	await page.locator('.nu-corner [aria-label^=Adelante]').click();
	await spaceKey(page).click();
	await expect(view(page)).toHaveAttribute('data-wide', 'true');
	await settled(page);
	await sheet(page, 1).click();
	// Moving another frame goes to it, and past its neighbour it does not go.
	await pull(page, 2, 260);
	await expect(sheet(page, 2)).toHaveAttribute('aria-pressed', 'true');
	expect(await at(page, 2)).toBe(1.9);
	await expect(app.button('Subir capa')).toHaveCount(0);
	const last = await saved(app);
	expect(order(last)).toEqual(order(before));
	expect(last.layerPositions).toEqual([0, 1.9, 2]);
	await undo(page);
	expect(await at(page, 2)).toBe(1);
	await page.keyboard.press('Control+Shift+z');

	await app.button('Reproducir').click();
	await expect(page.locator('.nu-crown').getByRole('button', { name: 'Fijar como fondo' })).toBeDisabled();
	await pull(page, 3, 60);
	expect(await at(page, 3)).toBeGreaterThan(2.5);
	await app.button('Pausar').click();
	await undo(page);
	expect(await at(page, 3)).toBe(2);
	await app.button('Animación plana').click();
	await expect(view(page)).not.toHaveAttribute('data-wide');
	await spaceKey(page).click({ force: true });
	await expect(page.locator('.nu-tip')).toContainText('Quita «Animación plana»');
	await expect(view(page)).not.toHaveAttribute('data-wide');

	// With nothing left to save, nothing is asked on the way in.
	await saved(app);
	await app.open();
	await app.openFile('animacion.dior', last);
	await app.button('Cine').click();
	await spaceKey(page).click();
	expect([await at(page, 1), await at(page, 2), await at(page, 3)]).toEqual([0, 1.9, 2]);
});

test('choosing a layer moves neither the framing nor the camera, and does not stop it', async ({ app, page }) => {
	await threeLayers(app);
	await app.button('Cine').click();
	const lens = page.locator('.nu-corner [data-loaded]');
	await spaceKey(page).click();
	await settled(page);
	await sheet(page, 1).click();
	await expect(lens).not.toHaveAttribute('data-paused');
	await lens.click();
	await expect(lens).toHaveAttribute('data-paused', 'true');
	await page.mouse.move(400, 640);
	await settled(page);
	const picture = () => app.canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
	const still = await picture();
	for (const n of [3, 2, 1]) { await sheet(page, n).click(); await settled(page); expect(await picture()).toBe(still); }
	expect(await app.colours()).toBeGreaterThan(1);
});

for (const [width, height] of [[1180, 820], [1024, 768], [820, 1180], [768, 1024]]) test(`the larger view covers neither the cameras nor the effects at ${width}×${height}`, async ({ app, page }) => {
	await page.setViewportSize({ width, height });
	await threeLayers(app);
	await app.button('Cine').click();
	await spaceKey(page).click();
	await settled(page);
	const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
	const slab = await box('.nu-slab');
	// The corner, open; and a column of the effects, all the way up.
	await page.mouse.move(width - 100, height - 100, { steps: 3 });
	await settled(page);
	expect(slab.y + slab.height).toBeLessThan((await box('.nu-corner .nu-base')).y);
	const fx = await box('[data-fx=wiggle]'), x = fx.x + fx.width / 2, y = fx.y + fx.height - 28;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y - 200, { steps: 10 });
	expect(slab.y + slab.height).toBeLessThan((await box('.nu-effects .nu-base')).y);
	await page.mouse.up();
	const look = await box('.nu-look');
	expect(slab.x).toBeGreaterThan(look.x + look.width);
	expect(slab.x).toBeGreaterThanOrEqual(0);
});
