// The parts of the editor that load after it (utils/lazyPiece.ts, v3.36.2). Loaded ahead, they are never seen arriving;
// here their file is kept from arriving, as a cut network or a deploy with the app open would.
import { expect, test } from './app';

const DOF = /\/assets\/DofControls-[^/]+\.js$/;

test('a part that cannot be loaded says so, and loads when asked again with the network back', async ({ app, page }) => {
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

test('a part that a new version took off the server offers to reload, and the drawing comes back', async ({ app, page }) => {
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
