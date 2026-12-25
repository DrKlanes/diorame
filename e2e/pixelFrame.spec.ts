import { test, expect, contentOf, type App } from './app';

// A Formato frame in Plana leaves as it is seen, whatever the zoom and the size: its effects are measured in screen pixels.
// Until this was fixed the frame was drawn again at zoom 1, and seen at ×2 its cells and its Resplandor came out twice as large.
const CELL = 4; // the size Pixel Art starts with

/** The colour at the centre of each cell of a picture spread over `cols` × `rows`, and how wide the picture is. */
const cellsOf = (app: App, png: string, cols: number, rows: number) => app.page.evaluate(async ([png, cols, rows]) => {
	const image = await createImageBitmap(await (await fetch(png)).blob());
	const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
	ctx.drawImage(image, 0, 0);
	const { data } = ctx.getImageData(0, 0, image.width, image.height), cells: number[][] = [];
	for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
		const at = (Math.floor((j + 0.5) * image.height / rows) * image.width + Math.floor((i + 0.5) * image.width / cols)) * 4;
		cells.push([data[at], data[at + 1], data[at + 2]]);
	}
	return { width: image.width, cells };
}, [png, cols, rows] as const);

/** Three strokes and a solid patch in a 4:5 frame in Plana, with one effect. */
async function frameWith(app: App, effect: string) {
	await app.startDrawing();
	for (const y of [260, 420, 580]) await app.stroke([420, y], [940, y + 70]);
	await app.button('Blob').click();
	await app.page.mouse.move(640, 400);
	await app.page.mouse.down();
	for (const [x, y] of [[730, 410], [720, 500], [640, 490], [640, 400]]) await app.page.mouse.move(x, y, { steps: 6 });
	await app.page.mouse.up();
	await app.button('Cine').click();
	await app.button('Formato').click();
	await app.page.getByRole('radio', { name: '4:5', exact: true }).click();
	await app.page.keyboard.press('Escape');
	await app.button(/^Plana/).click();
	if (await app.button('Expandir panel de FX').isVisible()) await app.button('Expandir panel de FX').click();
	await app.page.getByRole('button', { name: effect }).first().click();
}

/** The frame on screen after turning the wheel, and in its PNG, by cells. */
async function seenAndExported(app: App, wheel: number) {
	await app.page.mouse.move(680, 450);
	for (let i = 0; i < 9; i++) await app.page.mouse.wheel(0, wheel);
	await app.page.waitForTimeout(600);
	const seen = await app.page.locator('[data-drawing-canvas]').evaluate((c: HTMLCanvasElement, cell) => ({ png: c.toDataURL(), cols: Math.ceil(c.clientWidth / cell), rows: Math.ceil(c.clientHeight / cell) }), CELL);
	const screen = await cellsOf(app, seen.png, seen.cols, seen.rows);
	await app.button('Exportar').click();
	await app.page.getByText('Captura', { exact: true }).click();
	const download = app.page.waitForEvent('download');
	await app.page.getByText('Exportar PNG', { exact: true }).click();
	const file = await cellsOf(app, `data:image/png;base64,${(await contentOf(await download)).toString('base64')}`, seen.cols, seen.rows);
	expect(file.width).toBe(1080);
	return { screen: screen.cells, file: file.cells };
}

test('the pixel art of a frame in Plana leaves with the cells of the screen, zoomed in or out', async ({ app }) => {
	await frameWith(app, 'Pixel Art');
	const tone = (c: number[]) => c.map(v => v >> 6).join();
	for (const wheel of [-100, 100]) {
		const { screen, file } = await seenAndExported(app, wheel);
		// Counted over the cells with ink, which are few: with the empty ones a wrong grid would pass for a good one.
		const inked = screen.filter(c => tone(c) !== tone(screen[0])).length;
		expect(inked).toBeGreaterThan(50);
		expect(file.filter((c, i) => tone(c) !== tone(screen[i])).length / inked).toBeLessThan(0.05);
	}
});

test('the Resplandor of a frame in Plana leaves as wide as on screen', async ({ app }) => {
	await frameWith(app, 'Resplandor');
	const { screen, file } = await seenAndExported(app, -100);
	const light = (c: number[]) => (c[0] + c[1] + c[2]) / 3, ink = Math.min(...screen.map(light));
	/** How many cells are neither ink nor paper. */
	const halo = (cells: number[][]) => cells.filter(c => light(c) > ink + 25 && light(c) < 205).length;
	expect(halo(screen)).toBeGreaterThan(150);
	expect(Math.abs(halo(file) / halo(screen) - 1)).toBeLessThan(0.3);
});
