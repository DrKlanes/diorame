// The diorama viewer and «Enviar al móvil» with the new interface (newui/viewer/): the browser that looks decides, never the link, and the editor
// behind keeps its drawing, its history and its theme.
import type { Page } from '@playwright/test';
import { test, expect, interfaceBefore } from './app';

const PHONE = { width: 390, height: 844 };
const dressed = (page: Page) => page.locator('.nv[data-nu]').first();
const asked = (page: Page) => { const files: string[] = []; page.on('request', r => files.push(r.url())); return (name: string) => files.some(f => f.includes(`/assets/${name}-`)); };
const turnOn = (page: Page) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));

test('with ?interfaz=actual the viewer is the one before, and nothing new is downloaded', async ({ app, page }) => {
	await interfaceBefore(page);
	const has = asked(page);
	await page.setViewportSize(PHONE);
	await page.goto('/?ver');
	await expect(app.button('Ver en oscuro')).toBeVisible();
	await expect(page.locator('.nv')).toHaveCount(0);
	for (const file of ['ViewerLook', 'NewInterface', 'Logo', 'owl-qr', 'parkinsans-latin-wght-normal']) expect(has(file), file).toBe(false);
});

test('a phone downloads the look of the viewer and not the interface to draw with', async ({ app, page }) => {
	const has = asked(page);
	await turnOn(page);
	await page.setViewportSize(PHONE);
	await page.goto('/?ver');
	await expect(dressed(page)).toHaveAttribute('data-nu', 'light');
	expect(has('ViewerLook')).toBe(true);
	expect(has('NewInterface')).toBe(false);
	await expect(page.getByText('Preparando el diorama…')).toHaveCount(0);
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

	await app.button('Llevar a…').click();
	await page.locator('[data-to=diorama]').click();
	await app.button('Ver como diorama').click();
	await expect(dressed(page)).toBeVisible();
	await app.button('Ver en oscuro').last().click();
	await expect(dressed(page)).toHaveAttribute('data-nu', 'dark');
	expect(await outside()).toBe(theme);

	const [card] = await Promise.all([context.waitForEvent('page'), app.button('Enviar al móvil').click()]);
	await expect(card.locator('.nv-code')).toBeVisible();
	// Opened with a press, the focus is the card's, and the X has no ring.
	expect(await card.evaluate(() => [document.activeElement!.classList.contains('nv-card'), getComputedStyle(document.querySelector('.nv-card .nv-key')!).boxShadow])).toEqual([true, 'none']);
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

for (const [name, viewport] of Object.entries({ upright: { width: 820, height: 1180 }, 'lying down': { width: 1180, height: 820 } })) test.describe(`on an iPad ${name}`, () => {
	test.use({ viewport, hasTouch: true });
	test('what sends it to another device is never over the edge of the window', async ({ app, page }) => {
		await turnOn(page);
		await app.startDrawing();
		await app.stroke([300, 350], [600, 400]);
		await app.button('Llevar a…').click();
		await page.locator('[data-to=diorama]').click();
		await app.button('Ver como diorama').click();
		const box = async (what: string) => (await page.locator(what).boundingBox())!, sends = '.nv-sends', shapes = page.locator('.nv [role=group]').getByRole('button');
		await expect(page.locator(sends)).toBeVisible();
		await expect(shapes).toHaveCount(4);
		for (let i = 0; i < 3; i++) {
			await shapes.nth(i).click();
			await expect(shapes.nth(i)).toHaveAttribute('aria-pressed', 'true');
			const a = await box('.nv-window'), b = await box(sends);
			expect(b.x >= a.x + a.width || b.y >= a.y + a.height, `shape ${i}`).toBe(true);
		}
		// The whole screen gives up nothing.
		await shapes.nth(3).click();
		await expect.poll(async () => (await box('.nv-window')).height).toBe(viewport.height - 28);
	});
});

test.describe('the table, on a phone that can', () => {
	test.use({ viewport: PHONE, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1' });
	const card = (page: Page) => page.getByRole('dialog', { name: 'Ponerlo en la mesa' });

	for (const on of [true, false]) test(on ? 'dressed: its card, its settings and the piece of the brand for a stamp' : 'with ?interfaz=actual, its card is the one before, and its stamp too', async ({ app, page }) => {
		const files: string[] = [];
		page.on('request', r => files.push(r.url()));
		await (on ? turnOn : interfaceBefore)(page);
		await page.goto('/?ver');
		await app.button('En la mesa').or(app.button('Ponerlo en la mesa')).click();
		await expect(card(page).locator('button', { hasText: 'Ponerlo en la mesa' })).toBeEnabled({ timeout: 60_000 });
		await expect(page.locator('.nv-card')).toHaveCount(on ? 1 : 0);
		expect(files.some(f => f.includes('owl-wait'))).toBe(on);
		expect(files.some(f => f.includes('table-stamp'))).toBe(!on);
		await card(page).getByRole('button', { name: 'Ajustes' }).click();
		const shadow = card(page).getByRole('button', { name: 'Sombra' });
		await expect(shadow).toHaveAttribute('aria-pressed', 'true');
		await shadow.click();
		await expect(shadow).toHaveAttribute('aria-pressed', 'false');
		await card(page).getByRole('button', { name: 'Cerrar' }).click();
		await expect(card(page)).toHaveCount(0);
	});
});

for (const look of ['actual', 'nueva']) test(`what is touched while the drawing is on its way is not undone when it arrives (${look})`, async ({ app, page }) => {
	await (look === 'nueva' ? turnOn : interfaceBefore)(page);
	await page.setViewportSize(PHONE);
	let arrive = () => {};
	const road = new Promise<void>(go => { arrive = go; });
	await page.route('**/examples/*.dior', async r => { await road; await r.continue(); });
	await page.goto('/?ver');
	await expect(page.getByText('Preparando el diorama…')).toBeVisible();
	await app.button('Ver en oscuro').click();
	await app.button('Efectos').click();
	const particles = app.button('Partículas'), wiggle = app.button('Stop Motion');
	await particles.click();
	await wiggle.click();
	await wiggle.click();
	arrive();
	await expect(page.getByText('Preparando el diorama…')).toHaveCount(0);
	// The example has it the other way round: particles off, and this one on
	await expect(particles).toHaveAttribute('aria-pressed', 'true');
	await expect(wiggle).toHaveAttribute('aria-pressed', 'false');
	if (look === 'nueva') await expect(dressed(page)).toHaveAttribute('data-nu', 'dark');
	else await expect(app.button('Ver en claro')).toBeVisible();
	expect(app.errors).toEqual([]);
});
