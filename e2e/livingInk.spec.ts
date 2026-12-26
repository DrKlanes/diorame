import { test, expect, type App } from './app';

const ROW = 'Tinta viva';
const NO_INK = 'Este dibujo no tiene trazos de Tinta. Se hacen con el Pincel en modo Tinta.';

/** The Brush, in the mode asked for: its mode button goes round its four modes, so press it until it says so. */
async function lineMode(app: App, mode: string) {
	await app.button('Pincel').click();
	// The bar keeps two of them (its wide and its narrow layout): the one on screen.
	const button = app.page.getByRole('button', { name: /^Modo de trazo/ }).filter({ visible: true }).first();
	for (let i = 0; i < 3 && !(await button.getAttribute('aria-label'))?.endsWith(`: ${mode}`); i++) await button.click();
	await expect(button).toHaveAttribute('aria-label', new RegExp(`: ${mode}$`));
}

/** Whether the canvas is the same picture a moment later. */
async function still(app: App) {
	const before = await app.canvas.screenshot();
	await app.page.waitForTimeout(400);
	return (await app.canvas.screenshot()).equals(before);
}

async function openFxInFlat(app: App) {
	await app.button('Cine').click();
	await app.button(/^Plana/).click();
	// The panel stays as it was left: open already the second time round.
	await expect(app.page.getByRole('button', { name: ROW }).first()).toBeVisible();
	if (await app.button('Expandir panel de FX').isVisible()) await app.button('Expandir panel de FX').click();
}

test('«Tinta viva» sets the ink of an Ink stroke walking in Cine, travels in the file, and leaves Dibujar as it was', async ({ app }) => {
	await app.startDrawing();
	await lineMode(app, 'Tinta');
	await app.stroke([420, 380], [900, 460]);
	await openFxInFlat(app);
	const row = app.page.getByRole('button', { name: ROW });

	// Head-on and with no effect on, nothing moves.
	await expect.poll(() => still(app)).toBe(true);

	await row.click();
	await expect(app.page.getByText(NO_INK)).toBeHidden();
	await expect.poll(() => still(app), { timeout: 10_000 }).toBe(false);

	// Its three controls: the strength, the size of the marks and the rhythm, 12 a second unless told otherwise.
	const strength = app.page.getByRole('slider', { name: 'Fuerza' });
	await expect(strength).toHaveValue('1.9');
	const markSize = app.page.getByRole('slider', { name: 'Tamaño de la mancha' });
	await expect(markSize).toHaveValue('0.65');
	const rhythm = app.page.getByRole('radiogroup', { name: 'Ritmo' });
	await expect(rhythm.getByRole('radio', { name: '12', exact: true })).toBeChecked();
	await rhythm.getByRole('radio', { name: '4', exact: true }).click();
	await strength.focus();
	await app.page.keyboard.press('ArrowRight');
	await markSize.focus();
	await app.page.keyboard.press('ArrowRight');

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
	await openFxInFlat(app);
	await expect(app.page.getByRole('radiogroup', { name: 'Ritmo' }).getByRole('radio', { name: '4', exact: true })).toBeChecked();
	await expect(app.page.getByRole('slider', { name: 'Fuerza' })).toHaveValue('2');
	await expect(app.page.getByRole('slider', { name: 'Tamaño de la mancha' })).toHaveValue('0.7');
	await expect.poll(() => still(app), { timeout: 10_000 }).toBe(false);
});

test('with no Ink stroke in the drawing, the row says so and nothing moves', async ({ app }) => {
	await app.startDrawing();
	await lineMode(app, 'Uniforme');
	await app.stroke([420, 380], [900, 460]);
	await openFxInFlat(app);
	await app.page.getByRole('button', { name: ROW }).click();
	await expect(app.page.getByText(NO_INK)).toBeVisible();
	await expect.poll(() => still(app)).toBe(true);
});

test('the ink walks in the diorama viewer too, and its switch there stops it (v3.55.0)', async ({ app }) => {
	await app.startDrawing();
	await lineMode(app, 'Tinta');
	await app.stroke([420, 380], [900, 460]);
	await openFxInFlat(app);
	await app.page.getByRole('button', { name: ROW }).click();
	await app.page.getByRole('button', { name: 'Diorama', exact: true }).click();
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
