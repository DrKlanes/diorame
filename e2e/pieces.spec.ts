// The parts of the editor that load after it (utils/lazyPiece.ts, v3.36.2). Loaded ahead, they are never seen arriving;
// here their file is kept from arriving, as a cut network or a deploy with the app open would.
import { contentOf, expect, interfaceBefore, test } from './app';

// A piece of the interface before, that only its panel asks for.
const DOF = /\/assets\/DofControls-[^/]+\.js$/;
const INTERFACE = /\/assets\/NewInterface-[^/]+\.js$/;

test('the interface itself that cannot be loaded says so, comes when asked again, and what was drawn is there', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([400, 400], [700, 460]);
	await expect.poll(() => page.evaluate(() => new Promise<number>(resolve => {
		const open = indexedDB.open('keyval-store');
		open.onsuccess = () => { const all = open.result.transaction('keyval').objectStore('keyval').getAllKeys(); all.onsuccess = () => { open.result.close(); resolve(all.result.filter(k => String(k).startsWith('diorame-copy:')).length); }; };
		open.onerror = () => resolve(0);
	})), { timeout: 15_000 }).toBeGreaterThan(0);
	await page.route(INTERFACE, route => route.abort());
	await page.reload();
	const notice = page.getByText('No se pudo cargar esta parte de Diorame');
	await expect(notice).toBeVisible();
	await app.button('Reintentar').click();
	await expect(notice).toBeVisible();

	await page.unroute(INTERFACE);
	await app.button('Reintentar').click();
	await expect(notice).toBeHidden();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	expect((await app.save('Con red otra vez')).shapes).toHaveLength(1);
});

test('a part that cannot be loaded says so, and loads when asked again with the network back', async ({ app, page }) => {
	await interfaceBefore(page);
	await page.route(DOF, route => route.abort());
	await app.startDrawing();
	await app.stroke([400, 400], [700, 460]);
	await app.button('Cine').click();
	await app.button('Expandir panel de FX').click();
	await page.getByRole('button', { name: /^DoF/ }).click();
	await expect(page.getByText('No se pudo cargar esta parte de Diorame')).toBeVisible();

	// Still no network: the notice comes back instead of leaving the button dead.
	await app.button('Reintentar').click();
	await expect(page.getByText('Cargando…')).toBeVisible();
	await expect(app.button('Reintentar')).toBeVisible();

	await page.unroute(DOF);
	await app.button('Reintentar').click();
	await expect(page.getByText('Barrido')).toBeVisible();
	await expect(page.getByText('No se pudo cargar esta parte de Diorame')).toBeHidden();
	await app.button('Dibujar').click();
	expect((await app.save('Con red otra vez')).shapes).toHaveLength(1);
});

test('in the interface before, the cover of the tour that does not arrive leaves the button, not a broken picture', async ({ app, page }) => {
	await interfaceBefore(page);
	await page.route(/\/tour\/tour-\w+\.webp$/, route => route.abort());
	await app.open();
	const missed = page.waitForEvent('requestfailed', request => request.url().includes('/tour/tour-'));
	await page.getByText('Tour por la interfaz (2 min)').first().click();
	await missed;
	const play = app.button('Reproducir vídeo');
	await expect(play).toBeVisible();
	await expect(play.locator('img')).toBeHidden();
});

test('an export whose part cannot be loaded says so before it starts, and «Reintentar» makes the file', async ({ app, page }) => {
	const PIECES = /\/assets\/exportPieces-[^/]+\.js$/;
	await page.route(PIECES, route => route.abort());
	await app.startDrawing();
	await app.stroke([400, 400], [700, 460]);
	await page.keyboard.press('Control+e');
	await expect(page.getByText('No se pudo cargar esta parte de Diorame')).toBeVisible();

	await page.unroute(PIECES);
	const download = page.waitForEvent('download');
	await app.button('Reintentar').click();
	const svg = (await contentOf(await download)).toString('utf8');
	expect(svg.match(/<path/g)?.length ?? 0).toBeGreaterThan(0);
});

test('a part that a new version took off the server offers to reload, and the drawing comes back', async ({ app, page }) => {
	await interfaceBefore(page);
	await page.route(DOF, route => route.fulfill({ status: 404, body: 'gone' }));
	await app.startDrawing();
	await app.stroke([400, 400], [700, 460]);
	await app.button('Cine').click();
	await app.button('Expandir panel de FX').click();
	await page.getByRole('button', { name: /^DoF/ }).click();
	await expect(page.getByText(/Hay una versión nueva de Diorame/)).toBeVisible();

	await page.unroute(DOF);
	const loaded = page.waitForEvent('load');
	await page.getByRole('listitem').getByRole('button', { name: 'Recargar' }).click();
	await loaded;
	await page.getByRole('button', { name: /Continuar trabajo anterior/ }).click();
	await app.canvasInReach();
	expect((await app.save('Tras recargar')).shapes).toHaveLength(1);
});
