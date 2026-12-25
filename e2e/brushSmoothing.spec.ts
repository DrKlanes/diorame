import { test, expect, type App } from './app';

// «Suavizado» of the Pincel (docs/suavizado-pincel.md): its switch, one per line mode, and that letting go changes nothing.

const smooth = (app: App) => app.button(/^Suavizado/);

async function withMode(app: App, name: 'Tinta' | 'Fluido' | 'Uniforme') {
	const mode = app.page.getByRole('button', { name: /^Modo de trazo/ }).first();
	while (!(await mode.getAttribute('aria-label') ?? await mode.getAttribute('title'))?.includes(name)) await mode.click();
}

/** A wave with a corner, drawn by a hand that is not quite steady. The button stays down. */
async function wave(app: App) {
	await app.page.mouse.move(420, 380);
	await app.page.mouse.down();
	for (let i = 1; i <= 60; i++) await app.page.mouse.move(420 + i * 5, 380 + 70 * Math.sin(i / 8) + (i % 3) * 2 - (i > 40 ? (i - 40) * 4 : 0));
}

const keep = (app: App) => app.canvas.evaluate((canvas: HTMLCanvasElement) => {
	const copy = document.createElement('canvas');
	copy.width = canvas.width; copy.height = canvas.height;
	copy.getContext('2d', { willReadFrequently: true })!.drawImage(canvas, 0, 0);
	(window as unknown as { seen?: HTMLCanvasElement }).seen = copy;
});

/** Pixels that are not the ones kept, by more than a trace. */
const changed = (app: App) => app.canvas.evaluate((canvas: HTMLCanvasElement) => {
	const seen = (window as unknown as { seen: HTMLCanvasElement }).seen, now = document.createElement('canvas');
	now.width = canvas.width; now.height = canvas.height;
	const ctx = now.getContext('2d', { willReadFrequently: true })!;
	ctx.drawImage(canvas, 0, 0);
	const a = seen.getContext('2d')!.getImageData(0, 0, now.width, now.height).data, b = ctx.getImageData(0, 0, now.width, now.height).data;
	let n = 0;
	for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
	return n;
});

test('each line mode has its own switch, and the browser remembers it', async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	const comes = { Uniforme: 'true', Fluido: 'true', Tinta: 'false' } as const, modes = ['Uniforme', 'Fluido', 'Tinta'] as const;
	for (const mode of modes) {
		await withMode(app, mode);
		await expect(smooth(app)).toHaveAttribute('aria-pressed', comes[mode]);
	}
	await smooth(app).click(); // Ink's
	await withMode(app, 'Uniforme');
	await smooth(app).click();
	await app.button('Blob').click();
	await expect(smooth(app)).toHaveAttribute('aria-pressed', 'false');

	const later = await app.tab();
	await later.startDrawing();
	await later.button('Pincel').click();
	for (const [mode, on] of [['Uniforme', 'false'], ['Fluido', 'true'], ['Tinta', 'true']] as const) {
		await withMode(later, mode);
		await expect(smooth(later)).toHaveAttribute('aria-pressed', on);
	}
});

for (const mode of ['Uniforme', 'Fluido', 'Tinta'] as const) for (const symmetry of [false, true]) test(`${mode} smoothed: what is seen is what stays${symmetry ? ', on both sides' : ''}`, async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await withMode(app, mode);
	if (await smooth(app).getAttribute('aria-pressed') === 'false') await smooth(app).click();
	if (symmetry) await app.button('Simetría').click();
	await keep(app);
	await wave(app);
	await expect.poll(() => changed(app)).toBeGreaterThan(1500);
	await app.page.waitForTimeout(150);
	await keep(app);
	await app.page.mouse.up();
	await expect(app.button('Deshacer')).toBeEnabled();
	await app.page.waitForTimeout(150);
	expect(await changed(app)).toBe(0);
});
