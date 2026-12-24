import { test, expect, contentOf } from './app';

// A drawing with more than 800 shapes asks before it is exported to SVG, from the shortcut as from the menu.
const COUNT = 900;
const dots = Array.from({ length: COUNT }, (_, i) => `<rect x="${i % 30 * 3}" y="${Math.floor(i / 30) * 3}" width="2" height="2"/>`).join('');
const heavy = { name: 'muchas.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90">${dots}</svg>`) };
const pathsIn = (text: string) => text.match(/<path/g)?.length;

test('with more than 800 shapes, Ctrl+E asks as the menu does, and makes the same file', async ({ app, page }) => {
	await app.startDrawing();
	const chooser = page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles(heavy);
	await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'SVG importado como dibujo' })).toBeVisible();
	const question = page.getByRole('dialog').filter({ hasText: 'Escena compleja detectada' });
	const answer = (name: string) => question.getByRole('button', { name, exact: true }).click();

	await page.keyboard.press('Control+e');
	await expect(question).toContainText(`${COUNT} formas`);
	await answer('Cancelar');
	await expect(question).toBeHidden();

	await page.keyboard.press('Control+e');
	let download = page.waitForEvent('download');
	await answer('Continuar');
	const byKey = (await contentOf(await download)).toString('utf8');
	expect(pathsIn(byKey)).toBe(COUNT);
	await expect(question).toBeHidden();

	await app.button('Exportar').click();
	await page.getByRole('option', { name: 'SVG', exact: true }).click();
	download = page.waitForEvent('download');
	await answer('Continuar');
	expect((await contentOf(await download)).toString('utf8')).toBe(byKey);
	await expect(question).toBeHidden();

	await page.keyboard.press('Control+Shift+e');
	download = page.waitForEvent('download');
	await answer('Continuar');
	expect((await download).suggestedFilename()).toMatch(/\.svgz$/);

	// With the interface hidden there is no menu, and the shortcut still asks.
	await app.button('Ocultar interfaz').click();
	await page.keyboard.press('Control+e');
	await expect(question).toBeVisible();
	await answer('Cancelar');
	expect(app.errors).toEqual([]);
});
