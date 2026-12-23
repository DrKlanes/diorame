import { test, expect, contentOf } from './app';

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
	const colours = await app.page.evaluate(async bytes => {
		const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
		const canvas = new OffscreenCanvas(image.width, image.height);
		const ctx = canvas.getContext('2d')!;
		ctx.drawImage(image, 0, 0);
		const { data } = ctx.getImageData(0, 0, image.width, image.height);
		const seen = new Set<number>();
		for (let i = 0; i < data.length; i += 4) seen.add(data[i] << 16 | data[i + 1] << 8 | data[i + 2]);
		return seen.size;
	}, [...png]);
	expect(colours).toBeGreaterThan(1);
});
