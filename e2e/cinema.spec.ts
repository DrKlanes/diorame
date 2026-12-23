import { test, expect, contentOf, lookAt } from './app';

test('the example scene plays in Cine: the camera moves on its own', async ({ app }) => {
	await app.open();
	await app.button('Cargar escena de ejemplo').click();
	await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
	await app.button('Cine').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(4);
	const before = await app.canvas.screenshot();
	await expect.poll(async () => (await app.canvas.screenshot()).equals(before), { timeout: 15_000 }).toBe(false);
});

test('the PNG of a drawing has the drawing in it', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Exportar').click();
	await app.page.getByText('Captura', { exact: true }).click();
	const download = app.page.waitForEvent('download');
	await app.page.getByText('Exportar PNG').click();
	const png = await contentOf(await download);
	expect((await lookAt(app.page, png)).colours).toBeGreaterThan(1);
});
