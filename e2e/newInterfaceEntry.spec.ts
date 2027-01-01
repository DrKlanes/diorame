// The way in with the new interface: the owl, that is only where there is nothing to decide nor to lose.
import { test, expect } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

test('the owl is in «Más» and at the end of the tour, and says nothing; in a gallery with no drawings, the small one to a reader', async ({ app, page }) => {
	const owl = page.locator('.nu-owl');
	await app.open();
	await expect(app.button('Empezar a dibujar')).toBeVisible();
	await expect(owl).toHaveCount(0);

	await app.button('Más').click();
	await expect(owl).toHaveAttribute('aria-hidden', 'true');
	// The owl itself: around it is the room of its blot of paper, that is there also in the light.
	expect((await owl.locator('> span').boundingBox())!.height).toBe(48);
	await app.button('Volver').click();

	await app.button('Cargar archivo').click();
	await expect(page.getByText('Aquí no hay ni un alma. Y sé de lo que hablo.')).toBeVisible();
	// There it is the small one, an icon and still, over its phrase and on its axis.
	await expect(owl).toHaveCount(0);
	const small = page.locator('.nu-empty > svg');
	await expect(small).toHaveCount(1);
	await expect(small).toHaveCSS('animation-name', 'none');
	for (const side of ['width', 'height']) await expect(small).toHaveCSS(side, '22px');
	const [ink, phrase, isOver] = await small.evaluate(el => {
		const line = el.querySelector('path')!.getBoundingClientRect(), says = el.nextElementSibling!.getBoundingClientRect(), box = el.getBoundingClientRect();
		return [line.left + line.width / 2, says.left + says.width / 2, box.bottom <= says.top] as const;
	});
	expect(isOver).toBe(true);
	expect(Math.abs(ink - phrase)).toBeLessThan(.5);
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
