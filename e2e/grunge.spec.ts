// The Grunge texture weighs 13 MB and is downloaded when the effect is first used: what happens while it is on its way.
import type { Route } from '@playwright/test';
import { test, expect, contentOf, lookAt, type App } from './app';

const TEXTURE = /texture-grunge/;

test.setTimeout(90_000);

/** A drawing with Grunge on and the camera still, in CINEMA, opened from a file. */
async function openWithGrunge(app: App) {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const dior = await app.save('grunge');
	await app.open();
	await app.openFile('grunge.dior', {
		...dior, cinematicSpeed: 0, fxMasterEnabled: true, postProcessing: { ...dior.postProcessing, grungeIntensity: 1 },
		postProcessingEnabled: { ...dior.postProcessingEnabled, grunge: true, grain: false },
	});
	await app.button('Cine').click();
}

async function exportPng(app: App) {
	await app.takeTo('capture');
	await app.page.getByRole('radio', { name: 'Alta calidad' }).click();
	await app.write.click();
}

test('an export waits for the texture instead of leaving without it', async ({ app }) => {
	const held: Route[] = [];
	await app.page.route(TEXTURE, route => { held.push(route); });
	await openWithGrunge(app);

	let arrived = false;
	const download = app.page.waitForEvent('download').then(file => { arrived = true; return file; });
	await exportPng(app);
	await expect(app.page.getByRole('button', { name: 'Cancelar' })).toBeVisible();
	await app.page.waitForTimeout(1500);
	expect(arrived).toBe(false);

	await Promise.all(held.map(route => route.continue()));
	const waited = await contentOf(await download);
	await app.page.locator('[data-fx=grunge]').press('Enter');
	const again = app.page.waitForEvent('download');
	await exportPng(app);
	const without = await lookAt(app.page, await contentOf(await again));
	expect((await lookAt(app.page, waited)).roughness).toBeGreaterThan(without.roughness * 1.15);
});

test('without a connection it says so, and the effect comes on by itself when it is back', async ({ app }) => {
	await app.page.route(TEXTURE, route => route.abort());
	await openWithGrunge(app);
	await expect(app.page.getByText('No se ha podido descargar el Grunge')).toBeVisible();
	const roughness = async () => (await lookAt(app.page, await app.canvas.screenshot())).roughness;
	const without = await roughness();

	const files: unknown[] = [];
	app.page.on('download', file => files.push(file));
	await app.button('Cerrar el aviso').first().click(); // it lies over where the picture is asked for
	await exportPng(app);
	await expect(app.page.getByText('Exportación cancelada')).toBeVisible();
	expect(files).toEqual([]);

	await app.page.unroute(TEXTURE);
	const texture = app.page.waitForResponse(TEXTURE);
	await app.page.evaluate(() => window.dispatchEvent(new Event('online')));
	expect((await texture).ok()).toBe(true);
	await expect.poll(roughness, { timeout: 15_000 }).toBeGreaterThan(without * 1.08);
});
