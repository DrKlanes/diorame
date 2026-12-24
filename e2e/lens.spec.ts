import { test, expect, contentOf, lookAt } from './app';

test('the lens of Cine reaches 600 mm, the camera backs off as far as it asks, and the file brings both back', async ({ app }) => {
	await app.open();
	await app.button('Cargar escena de ejemplo').click();
	await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
	await app.button('Cine').click();
	await app.button('Arco').click();
	const lens = app.page.getByRole('slider', { name: 'Distancia focal' });
	const distance = app.page.getByRole('slider', { name: 'Distancia de la cámara' });

	await expect(distance).toHaveAttribute('min', '-5000');
	await lens.press('End');
	await expect(lens).toHaveAttribute('aria-valuetext', '600mm');
	await expect(distance).toHaveAttribute('min', '-10000');
	await distance.press('Home');
	await expect.poll(async () => Number(await distance.inputValue())).toBeLessThan(-9900);
	expect(await app.colours()).toBeGreaterThan(4);

	const saved = await app.save() as unknown as { focalLength: number; viewZoomOffset: number };
	expect(saved.focalLength).toBe(9600);
	expect(saved.viewZoomOffset).toBeLessThan(-9900);

	// The picture that leaves the app has the scene in it.
	await app.button('Exportar').click();
	await app.page.getByText('Captura', { exact: true }).click();
	const download = app.page.waitForEvent('download');
	await app.page.getByText('Resolución de pantalla').click();
	expect((await lookAt(app.page, await contentOf(await download))).colours).toBeGreaterThan(20);

	// A new visit opens it with the same lens, and a shorter one brings the camera back inside its travel.
	await app.open();
	await app.openFile('tele.dior', saved);
	if (await app.button('Cine').isVisible()) await app.button('Cine').click();
	await expect(lens).toHaveAttribute('aria-valuetext', '600mm');
	await expect.poll(async () => Number(await distance.inputValue())).toBeLessThan(-9900);
	await lens.press('Home');
	await expect(lens).toHaveAttribute('aria-valuetext', '24mm');
	expect(Number(await distance.inputValue())).toBe(-5000);
	await lens.press('ArrowRight');
	await expect(lens).toHaveAttribute('aria-valuetext', '25mm');

	// Back to the long one, the camera is where it had been put.
	await lens.press('End');
	await expect.poll(async () => Number(await distance.inputValue())).toBeLessThan(-9900);
});

test('the lens a new drawing opens with can be found again after moving it', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([600, 380], [760, 440]);
	await app.button('Cine').click();
	const lens = app.page.getByRole('slider', { name: 'Distancia focal' });
	await expect(lens).toHaveAttribute('aria-valuetext', '240mm');
	await lens.press('ArrowLeft');
	await expect(lens).not.toHaveAttribute('aria-valuetext', '240mm');
	await lens.press('ArrowRight');
	await expect(lens).toHaveAttribute('aria-valuetext', '240mm');
});
