// The SVG carries only what the picture shows, in the new interface. In today's, every layer, as always.
import { test, expect, contentOf, interfaceBefore, type App } from './app';

/** The layers that have something in the SVG that the shortcut writes. */
async function layersInSvg(app: App) {
	await app.canvasInReach();
	const download = app.page.waitForEvent('download');
	await app.page.keyboard.press('Control+e');
	const svg = (await contentOf(await download)).toString('utf8');
	return [...svg.matchAll(/id="layer-(\d+)"/g)].map(m => Number(m[1])).sort();
}
async function twoLayers(app: App) {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.canvasInReach();
	await app.stroke([500, 550], [800, 580]);
}

test('a hidden layer stays out of the SVG, and with none in sight it says so', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await twoLayers(app);
	const both = await layersInSvg(app);
	expect(both).toHaveLength(2);

	await app.button('Ocultar capa 2').click();
	expect(await layersInSvg(app)).toEqual(both.slice(0, 1));

	await app.button('Ocultar capa 1').click();
	await expect.poll(async () => (await app.save('ocultas')).hiddenLayers.length).toBe(2);
	let files = 0;
	page.on('download', () => { files++; });
	await app.canvasInReach();
	await page.keyboard.press('Control+e');
	await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Nada visible que exportar' }).first()).toBeVisible();
	expect(files).toBe(0);
	expect(app.errors).toEqual([]);
});

test('the interface before this one: a hidden layer still goes in the SVG', async ({ app, page }) => {
	await interfaceBefore(page);
	await twoLayers(app);
	const both = await layersInSvg(app);
	await page.getByRole('button', { name: /^Ocultar capa/ }).first().click();
	expect((await app.save('oculta')).hiddenLayers).toHaveLength(1);
	expect(await layersInSvg(app)).toEqual(both);
	expect(both).toHaveLength(2);
});
