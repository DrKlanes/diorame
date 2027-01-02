import { test, expect, type App } from './app';

const ROW = 'Tinta viva';
const NO_INK = 'Este dibujo no tiene trazos de Tinta. Se hacen con el Pincel en modo Tinta.';

/** Whether the canvas is the same picture a moment later. */
async function still(app: App) {
	const before = await app.canvas.screenshot();
	await app.page.waitForTimeout(400);
	return (await app.canvas.screenshot()).equals(before);
}

async function flat(app: App) {
	await app.button('Cine').click();
	await app.button(/^Plana/).click();
	await expect(row(app)).toBeVisible();
}
/** Its column, and the two it opens over it. */
const row = (app: App) => app.page.locator('[data-fx=livingInk]');
const more = (app: App) => app.page.locator('[data-more=livingInk]').click();
const slider = (app: App, name: string | RegExp) => app.page.getByRole('slider', { name });

test('«Tinta viva» sets the ink of an Ink stroke walking in Cine, travels in the file, and leaves Dibujar as it was', async ({ app }) => {
	await app.startDrawing();
	await app.lineMode('Tinta');
	await app.stroke([420, 380], [900, 460]);
	await flat(app);

	// Head-on and with no effect on, nothing moves.
	await expect.poll(() => still(app)).toBe(true);

	await row(app).press('Enter');
	await expect(app.page.getByText(NO_INK)).toBeHidden();
	await expect.poll(() => still(app), { timeout: 10_000 }).toBe(false);

	// Its three controls: the strength, the size of the marks and the rhythm, 12 a second unless told otherwise.
	const strength = app.page.locator('div:has(> [data-fx=livingInk]) > input');
	await expect(strength).toHaveValue('1.9');
	if (!await slider(app, 'Tamaño de la mancha').count()) await more(app);
	const markSize = slider(app, 'Tamaño de la mancha'), rhythm = slider(app, 'Ritmo');
	await expect(markSize).toHaveAttribute('aria-valuetext', '0,65');
	await expect(rhythm).toHaveAttribute('aria-valuetext', '12 por segundo');
	await rhythm.press('ArrowRight');
	await expect(rhythm).toHaveAttribute('aria-valuetext', '4 por segundo');
	await markSize.press('ArrowRight');
	await strength.press('ArrowRight');

	const saved = await app.save('tinta viva');
	expect(saved.postProcessingEnabled.livingInk).toBe(true);
	expect(saved.postProcessing).toMatchObject({ livingInk: 2, livingInkRate: 4, livingInkMark: 0.7 });
	// The drawing itself is the one that was drawn: the effect writes nothing in it.
	expect(saved.shapes).toHaveLength(1);

	// Back in Dibujar the stroke is still, with the effect left on.
	await app.button('Dibujar').click();
	await expect.poll(() => still(app)).toBe(true);

	// Opened again, it is on and with the same settings.
	await app.open();
	await app.openFile('tinta viva.dior', saved);
	await flat(app);
	await more(app);
	await expect(rhythm).toHaveAttribute('aria-valuetext', '4 por segundo');
	await expect(strength).toHaveValue('2');
	await expect(markSize).toHaveAttribute('aria-valuetext', '0,70');
	await expect.poll(() => still(app), { timeout: 10_000 }).toBe(false);
});

test('with no Ink stroke in the drawing, the row says so and nothing moves', async ({ app }) => {
	await app.startDrawing();
	await app.lineMode('Uniforme');
	await app.stroke([420, 380], [900, 460]);
	await flat(app);
	await row(app).press('Enter');
	await expect(app.page.getByText(NO_INK)).toBeVisible();
	await expect.poll(() => still(app)).toBe(true);
});

test('the ink walks in the diorama viewer too, and its switch there stops it (v3.55.0)', async ({ app }) => {
	await app.startDrawing();
	await app.lineMode('Tinta');
	await app.stroke([420, 380], [900, 460]);
	await flat(app);
	await row(app).press('Enter');
	await app.takeTo('diorama');
	await app.button('Ver como diorama').click();
	// Over the editor, which keeps its own canvas and its own row underneath.
	const canvas = app.page.locator('canvas').last();
	await app.page.getByRole('button', { name: 'Efectos', exact: true }).click();
	const ink = app.page.getByRole('button', { name: ROW, exact: true }).last();
	await expect(ink).toHaveAttribute('aria-pressed', 'true');
	const rests = async () => {
		const before = await canvas.screenshot();
		await app.page.waitForTimeout(400);
		return (await canvas.screenshot()).equals(before);
	};
	await expect.poll(rests, { timeout: 10_000 }).toBe(false);
	await ink.click();
	await expect.poll(rests).toBe(true);
});
