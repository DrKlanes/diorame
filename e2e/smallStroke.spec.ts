import { test, expect, type App } from './app';

// A small stroke with Fluido vanished, or was left as a thread, on letting go (utils/smallStroke.ts).

async function withFluido(app: App) {
	await app.startDrawing();
	await app.button('Pincel').click();
	const mode = app.page.getByRole('button', { name: /^Modo de trazo/ }).first();
	while (!(await mode.getAttribute('aria-label') ?? await mode.getAttribute('title'))?.includes('Fluido')) await mode.click();
}

/** Dark pixels around a point of the page, in the page's own pixels. */
const ink = (app: App, x: number, y: number) => app.canvas.evaluate((canvas: HTMLCanvasElement, [x, y]) => {
	const box = canvas.getBoundingClientRect(), k = canvas.width / box.width, copy = document.createElement('canvas');
	copy.width = copy.height = 160;
	const ctx = copy.getContext('2d')!;
	ctx.drawImage(canvas, (x - box.left - 80) * k, (y - box.top - 80) * k, 160 * k, 160 * k, 0, 0, 160, 160);
	const { data } = ctx.getImageData(0, 0, 160, 160);
	let n = 0;
	for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 560) n++;
	return n;
}, [x, y]);

const HANDS: [string, [number, number][]][] = [
	['one nudge', [[5, 0]]],
	['a flick', [[60, 16]]],
	['three short steps', [[4, 1], [8, 2], [12, 3]]],
	['there and back', [[10, 2], [1, 0]]],
];

for (const [name, hand] of HANDS) test(`a small stroke of Fluido keeps on letting go the body it had: ${name}`, async ({ app }) => {
	await withFluido(app);
	const [x, y] = [650, 420];
	await app.page.mouse.move(x, y);
	await app.page.mouse.down();
	for (const [dx, dy] of hand) await app.page.mouse.move(x + dx, y + dy);
	await expect.poll(() => ink(app, x, y)).toBeGreaterThan(200);
	const seen = await ink(app, x, y);
	await app.page.mouse.up();
	await expect(app.button('Deshacer')).toBeEnabled();
	await expect.poll(async () => Math.abs(await ink(app, x, y) - seen)).toBeLessThan(seen * 0.03);
});
