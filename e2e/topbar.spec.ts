// The top bar of the interface before the new one (?interfaz=actual).
import { test, expect, interfaceBefore } from './app';

test.beforeEach(({ page }) => interfaceBefore(page));

// With the animation on, the top bar has to fit: until v3.35.1 its controls pushed Exportar, the theme and their own
// last buttons off the screen of a tablet.
for (const [width, height] of [[768, 1024], [820, 1180], [1180, 820], [1366, 900]]) {
	test.describe(`at ${width} × ${height}`, () => {
		test.use({ viewport: { width, height } });

		test('in animation mode every button of the top bar is on the screen, in Dibujar and in Cine', async ({ app }) => {
			await app.startDrawing();
			const exportButton = app.button(/^Exportar/).first();
			const before = await exportButton.boundingBox();
			await app.button('Modo animación').click();
			if (width < 1360) expect(await exportButton.boundingBox(), 'Exportar does not move').toEqual(before);
			for (const [mode, last] of [['Dibujar', 'Papel cebolla'], ['Cine', 'Animación plana']] as const) {
				await app.button(mode).click();
				for (const name of ['Fotograma anterior', 'Fotograma siguiente', last, 'Exportar', 'Modo oscuro']) {
					// By where it is, and that it is what takes the pointer there: nothing covers it.
					await expect.poll(() => app.page.getByRole('button', { name }).first().evaluate(el => {
						const r = el.getBoundingClientRect();
						return r.left >= 0 && r.right <= innerWidth && (el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) || (el as HTMLButtonElement).disabled);
					}), `${mode}: ${name}`).toBe(true);
				}
			}
			await exportButton.click();
			await expect(app.page.getByText('Secuencia PNG').first()).toBeVisible();
		});
	});
}

// The bar has a row more up to 1360 px, and the FX panel counts it: until this fix the app came down on crossing that width.
for (const mode of ['Cine', 'Dibujar'] as const) {
	test(`a large tablet turned upright and back in ${mode}, once Cine has been open, goes on working`, async ({ app }) => {
		const landscape = { width: 1366, height: 1024 }, upright = { width: 1024, height: 1366 };
		await app.page.setViewportSize(landscape);
		await app.startDrawing();
		await app.button('Cine').click();
		await expect(app.button('Arco')).toBeVisible();
		await expect(app.button('Expandir panel de FX')).toBeVisible();
		await app.button(mode).click();
		for (const size of [upright, landscape]) {
			await app.page.setViewportSize(size);
			await expect(app.button(/^Exportar/).first()).toBeInViewport();
			await expect(app.page.getByText('Algo ha fallado')).toHaveCount(0);
		}
	});
}
