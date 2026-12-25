import { test, expect, type App } from './app';

// «Suavizado» of the Pincel (docs/suavizado-pincel.md): its switch, one per line mode, and that letting go changes nothing.
type LineMode = 'Tinta' | 'Tinta limpia' | 'Fluido' | 'Uniforme';

const smooth = (app: App) => app.button(/^Suavizado/);

async function withMode(app: App, name: LineMode) {
	const mode = app.page.getByRole('button', { name: /^Modo de trazo/ }).first();
	while (!(await mode.getAttribute('aria-label') ?? await mode.getAttribute('title'))?.includes(`: ${name} (`)) await mode.click();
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
	for (const mode of ['Uniforme', 'Fluido', 'Tinta limpia', 'Tinta'] as const) {
		await withMode(app, mode);
		await expect(smooth(app)).toHaveAttribute('aria-pressed', 'false');
	}
	await smooth(app).click(); // Ink's
	await withMode(app, 'Uniforme');
	await smooth(app).click();
	await app.button('Blob').click();
	await expect(smooth(app)).toHaveAttribute('aria-pressed', 'false');

	const later = await app.tab();
	await later.startDrawing();
	await later.button('Pincel').click();
	for (const [mode, on] of [['Uniforme', 'true'], ['Fluido', 'false'], ['Tinta', 'true'], ['Tinta limpia', 'false']] as const) {
		await withMode(later, mode);
		await expect(smooth(later)).toHaveAttribute('aria-pressed', on);
	}
});

const MODES: LineMode[] = ['Uniforme', 'Fluido', 'Tinta', 'Tinta limpia'];
for (const mode of MODES) for (const [on, symmetry] of [[false, false], [true, false], [true, true]]) test(`${mode}, «Suavizado» ${on ? 'on' : 'off'}: what is seen is what stays${symmetry ? ', on both sides' : ''}`, async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await withMode(app, mode);
	if (on) await smooth(app).click();
	await expect(smooth(app)).toHaveAttribute('aria-pressed', String(on));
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

// Painted by stretches (canvas/growingStroke.ts): where the stroke crosses itself, a pixel of the edge may differ.
for (const mode of ['Fluido', 'Tinta limpia'] as const) test(`${mode}: a long stroke without lifting, and letting go changes nothing to be seen`, async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await withMode(app, mode);
	await smooth(app).click();
	await keep(app);
	await app.page.mouse.move(850, 440);
	await app.page.mouse.down();
	for (let i = 1; i <= 300; i++) await app.page.mouse.move(650 + (200 + 40 * Math.sin(i / 40)) * Math.cos(i / 5), 440 + 200 * Math.sin(i / 5));
	await expect.poll(() => changed(app)).toBeGreaterThan(20_000);
	await app.page.waitForTimeout(150);
	await keep(app);
	await app.page.mouse.up();
	await expect(app.button('Deshacer')).toBeEnabled();
	await app.page.waitForTimeout(150);
	expect(await changed(app)).toBeLessThan(400);
});

test('«Tinta limpia» is a kind of stroke: its name in the bar, and its own drawing', async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await withMode(app, 'Tinta');
	await wave(app);
	await app.page.mouse.up();
	await expect(app.button('Deshacer')).toBeEnabled();
	await app.page.waitForTimeout(150);
	await keep(app);
	await withMode(app, 'Tinta limpia'); // the stroke of the layer changes with it, like with the others
	await expect.poll(() => changed(app)).toBeGreaterThan(300);
	await withMode(app, 'Tinta');
	await expect.poll(() => changed(app)).toBe(0);
});
