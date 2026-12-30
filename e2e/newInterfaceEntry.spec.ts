// The way in with the new interface: the first steps, and the owl, that is only where there is nothing to decide nor to lose.
import { test, expect } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

test('the owl is in «Más» and at the end of the tour, not in an empty gallery, and says nothing to a reader', async ({ app, page }) => {
	const owl = page.locator('.nu-owl');
	await app.open();
	await expect(app.button('Empezar a dibujar')).toBeVisible();
	await expect(owl).toHaveCount(0);

	await app.button('Más').click();
	await expect(owl).toHaveAttribute('aria-hidden', 'true');
	expect((await owl.boundingBox())!.height).toBe(48);
	await app.button('Volver').click();

	await app.button('Cargar archivo').click();
	await expect(page.getByText('Aún no hay dibujos')).toBeVisible();
	await expect(owl).toHaveCount(0);
	await expect(app.button('Elegir varios .dior')).toBeVisible();
	await page.keyboard.press('Escape');

	await page.getByText(/Tour de 2/).click();
	await expect(owl).toHaveCount(0);
	await app.button('Reproducir vídeo').click();
	await page.locator('video').last().dispatchEvent('ended');
	await expect(owl).toHaveCount(1);
	await app.button('Reproducir vídeo').click();
	await expect(owl).toHaveCount(0);
});

test('the first steps leave the sheet to draw on, and are said once', async ({ app, page }) => {
	await page.addInitScript(() => { if (!sessionStorage.getItem('again')) localStorage.removeItem('diorame-onboarding-seen'); sessionStorage.setItem('again', '1'); });
	await app.open();
	await app.button('Empezar a dibujar').click();
	const steps = page.locator('.nu-steps');
	await expect(steps.getByRole('heading', { level: 2 })).toHaveText('Bienvenido a Diorame');
	await expect(steps.getByRole('listitem')).toHaveCount(7);
	await expect(page.locator('.nu-owl')).toHaveCount(0);
	await steps.getByRole('button', { name: 'Empezar a dibujar' }).click();
	await expect(steps).toHaveCount(0);
	await app.stroke([500, 350], [800, 380]);
	expect((await app.save('primero')).shapes).toHaveLength(1);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) test.describe(reducedMotion, () => {
	test.use({ contextOptions: { reducedMotion } });
	test('while a video is made, the owl is there and still', async ({ app, page }) => {
		await app.startDrawing();
		await app.stroke([500, 350], [800, 380]);
		await page.locator('.nu-piece [data-key=cinematic]').click();
		await page.locator('.nu-piece [data-key=export]').click();
		await page.locator('[data-to=video]').click();
		await page.locator('.nu-do').click();
		const progress = page.getByRole('alertdialog');
		await expect(progress.locator('.nu-owl')).toHaveCount(1);
		// Nothing moves on its own: each GPU read of the render would wait for the screen (docs/ux-debt.md).
		const canvas = progress.locator('.nu-owl canvas'), picture = () => canvas.evaluate(c => (c as HTMLCanvasElement).toDataURL());
		await expect(canvas).toHaveCSS('opacity', '1');
		const first = await picture();
		await page.waitForTimeout(400);
		expect(await picture()).toBe(first);
		await progress.getByRole('button', { name: 'Cancelar' }).click();
		await expect(progress).toHaveCount(0);
	});
});
