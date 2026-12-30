// The diorama viewer and «Enviar al móvil» with the new interface (newui/viewer/): the browser that looks decides, never the link, and the editor
// behind keeps its drawing, its history and its theme.
import type { Page } from '@playwright/test';
import { test, expect } from './app';

const PHONE = { width: 390, height: 844 };
const dressed = (page: Page) => page.locator('.nv[data-nu]').first();
const asked = (page: Page) => { const files: string[] = []; page.on('request', r => files.push(r.url())); return (name: string) => files.some(f => f.includes(`/assets/${name}-`)); };
const turnOn = (page: Page) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));

test('with the switch off the viewer is the one of always, and nothing new is downloaded', async ({ app, page }) => {
	const has = asked(page);
	await page.setViewportSize(PHONE);
	await page.goto('/?ver');
	await expect(app.button('Ver en oscuro')).toBeVisible();
	await expect(page.locator('.nv')).toHaveCount(0);
	for (const file of ['ViewerLook', 'NewInterface', 'Logo', 'owl-qr', 'parkinsans-latin-wght-normal']) expect(has(file), file).toBe(false);
});

test('with it on, a phone downloads the look of the viewer and not the interface to draw with', async ({ app, page }) => {
	const has = asked(page);
	await turnOn(page);
	await page.setViewportSize(PHONE);
	await page.goto('/?ver');
	await expect(dressed(page)).toHaveAttribute('data-nu', 'light');
	expect(has('ViewerLook')).toBe(true);
	expect(has('NewInterface')).toBe(false);
	await expect(app.button('Encuadre inicial')).toBeDisabled();
	await app.button('Ver en oscuro').click();
	await expect(dressed(page)).toHaveAttribute('data-nu', 'dark');
	await app.button('Efectos').click();
	const grunge = app.button('Grunge'), was = await grunge.getAttribute('aria-pressed');
	await grunge.click();
	await expect(grunge).toHaveAttribute('aria-pressed', was === 'true' ? 'false' : 'true');
});

test('if its look does not arrive, the viewer opens as always', async ({ app, page }) => {
	await turnOn(page);
	await page.route(/\/assets\/ViewerLook-/, route => route.abort());
	await page.goto('/?ver');
	await expect(app.button('Ver en oscuro')).toBeVisible();
	await expect(page.locator('.nv')).toHaveCount(0);
});

test('over the editor it leaves everything as it was, and what it sends does not say which interface it comes from', async ({ app, page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await context.routeWebSocket(/.*/, () => {});
	await turnOn(page);
	await app.startDrawing();
	await app.stroke([400, 350], [700, 400]);
	await app.stroke([400, 450], [700, 500]);
	const outside = () => page.evaluate(() => document.documentElement.dataset.nu);
	const before = await app.save('visor'), theme = await outside();
	const saved = () => page.locator('.nu-key[data-key=save]').innerHTML();
	const mark = await saved();

	await app.button('Exportar').click();
	await page.locator('[data-to=diorama]').click();
	await app.button('Ver como diorama').click();
	await expect(dressed(page)).toBeVisible();
	await app.button('Ver en oscuro').last().click();
	await expect(dressed(page)).toHaveAttribute('data-nu', 'dark');
	expect(await outside()).toBe(theme);

	const [card] = await Promise.all([context.waitForEvent('page'), app.button('Enviar al móvil').click()]);
	await expect(card.locator('.nv-code')).toBeVisible();
	await card.getByRole('button', { name: 'Copiar enlace' }).click();
	const link = new URL(await card.evaluate(() => navigator.clipboard.readText()));
	expect([...link.searchParams.keys()].sort()).toEqual(['conexion', 'ver']);
	await card.close();

	await app.button('Cerrar').first().click();
	await expect(page.locator('.nv')).toHaveCount(0);
	expect(await outside()).toBe(theme);
	expect(await saved()).toBe(mark);
	expect((await app.save()).shapes).toEqual(before.shapes);
	await page.keyboard.press('Control+z');
	await expect.poll(async () => (await app.save()).shapes.length).toBe(before.shapes.length - 1);
});
