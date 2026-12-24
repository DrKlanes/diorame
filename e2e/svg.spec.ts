import { readFileSync } from 'node:fs';
import { test, expect, contentOf, type App } from './app';

// Importing an SVG as a drawing: tests/fixtures/svg holds files written the way each app writes them.
const fixture = (name: string) => `tests/fixtures/svg/${name}.svg`;

async function importSvg(app: App, file: string | { name: string; mimeType: string; buffer: Buffer }) {
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles(file);
}
const toast = (app: App, text: string | RegExp) => expect(app.page.locator('[data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible();

/** Whether the canvas shows ink at a point of the window: anything clearly darker or more vivid than the paper. */
const inkAt = (app: App, x: number, y: number) => app.canvas.evaluate((canvas: HTMLCanvasElement, [x, y]) => {
	const box = canvas.getBoundingClientRect(), one = document.createElement('canvas');
	one.width = one.height = 1;
	const ctx = one.getContext('2d')!;
	ctx.drawImage(canvas, (x - box.left) * canvas.width / box.width, (y - box.top) * canvas.height / box.height, 1, 1, 0, 0, 1, 1);
	const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
	return Math.min(r, g, b) < 170;
}, [x, y] as const);

const svg = (inner: string) => ({ name: 'prueba.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`) });
/** A frame with a square hole in the middle, centred in the window (683, 450) and 540 px wide. */
const FRAME = '<path fill-rule="evenodd" fill="#1d3557" d="M0 0h100v100h-100zM30 30h40v40h-40z"/>';

test('an SVG comes in as layers of Blobs in one step, and is saved and opened again as it was', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([120, 200], [220, 260]);
	const before = await app.save('con svg');
	await app.canvasInReach();
	await importSvg(app, fixture('illustrator'));
	await toast(app, '3 capas importadas del SVG');
	const after = await app.save();
	expect(after.totalLayers).toBe(before.totalLayers + 3);
	expect(after.shapes.length).toBe(before.shapes.length + 6);

	await app.page.keyboard.press('Control+z');
	expect((await app.save()).shapes).toEqual(before.shapes);
	await app.page.keyboard.press('Control+y');
	expect((await app.save()).shapes).toEqual(after.shapes);

	await app.page.reload();
	await app.openFile('con svg.dior', after);
	expect((await app.save()).shapes).toEqual(after.shapes);
	expect(app.errors).toEqual([]);
});

test('a hole is a hole: the ink behind is seen through it, and the eraser and «Pintar dentro» respect it', async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.stroke([560, 450], [810, 452]); // a line that crosses the place of the hole
	await expect.poll(() => inkAt(app, 683, 451)).toBe(true);
	await importSvg(app, svg(FRAME));
	await toast(app, 'SVG importado como dibujo');
	// Line behind, seen in the hole; above it, the paper; the frame around.
	await expect.poll(() => Promise.all([inkAt(app, 683, 451), inkAt(app, 683, 380), inkAt(app, 480, 300)])).toEqual([true, false, true]);

	// Painting inside, across frame and hole: only the frame takes it.
	await app.button('Pincel').click();
	await app.button('Pintar dentro').click();
	await app.stroke([450, 380], [900, 380]);
	await expect.poll(() => inkAt(app, 683, 380)).toBe(false);

	// The eraser, round an area as Blob: it takes the frame of this layer, and nothing of the line on the layer below.
	await app.button('Borrador').click();
	const { mouse } = app.page;
	await mouse.move(450, 440);
	await mouse.down();
	for (const [x, y] of [[620, 440], [620, 470], [450, 470], [450, 442]]) await mouse.move(x, y, { steps: 12 });
	await mouse.up();
	await expect.poll(() => inkAt(app, 480, 455)).toBe(false);
	expect(await inkAt(app, 590, 451)).toBe(true);
	expect(await inkAt(app, 683, 451)).toBe(true);
	expect(app.errors).toEqual([]);
});

test('exported to SVG, a shape with holes is one compound path, and it can come in again', async ({ app }) => {
	await app.startDrawing();
	await importSvg(app, svg(FRAME));
	await toast(app, 'SVG importado como dibujo');
	const download = app.page.waitForEvent('download');
	await app.page.keyboard.press('Control+e');
	const text = (await contentOf(await download)).toString('utf8');
	const paths = [...text.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
	expect(paths).toHaveLength(1);
	expect(paths[0].match(/M/gi)).toHaveLength(2);
	expect(text).not.toContain('<mask');

	await importSvg(app, { name: 'vuelta.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
	await expect.poll(async () => (await app.save('vuelta')).totalLayers).toBe(2);
	expect(app.errors).toEqual([]);
});

test('dropped on the window, from the welcome too', async ({ app }) => {
	await app.open();
	const transfer = await app.page.evaluateHandle(text => {
		const data = new DataTransfer();
		data.items.add(new File([text], 'figma.svg', { type: 'image/svg+xml' }));
		return data;
	}, readFileSync(fixture('figma'), 'utf8'));
	for (const type of ['dragenter', 'dragover', 'drop']) await app.page.dispatchEvent('body', type, { dataTransfer: transfer });
	await toast(app, /3 capas importadas del SVG.*degradados/s);
	await app.canvasInReach();
	expect(app.errors).toEqual([]);
});

test('what cannot come in is told, and the drawing stays as it was', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([120, 200], [220, 260]);
	const before = await app.save('igual');
	await app.canvasInReach();
	await importSvg(app, svg(Array.from({ length: 12 }, (_, i) => `<g><rect x="${i * 8}" width="6" height="50"/></g>`).join('')));
	await toast(app, 'El SVG tiene 12 grupos principales');
	await importSvg(app, svg('<text x="5" y="50">Hola</text>'));
	await toast(app, 'Este SVG solo tiene texto sin trazar');
	await importSvg(app, { name: 'roto.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h5"') });
	await toast(app, 'No se pudo leer el SVG');
	const dots = Array.from({ length: 9000 }, (_, i) => `<circle cx="${i % 100}" cy="${Math.floor(i / 100)}" r=".4"/>`).join('');
	await importSvg(app, svg(dots));
	await toast(app, 'El SVG tiene demasiado detalle');
	expect((await app.save()).shapes).toEqual(before.shapes);
	expect(app.errors).toEqual([]);
});

const blues = (n: number) => Array.from({ length: n }, (_, i) => `#0000${(i * 20).toString(16).padStart(2, '0')}`);
const groups = (n: number) => svg(blues(n).map((c, i) => `<g><rect x="${i * 8}" width="6" height="50" fill="${c}"/></g>`).join(''));

test('more groups than layers: the notice brings it in whole on a single one, in its order and in one step', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([120, 200], [220, 260]);
	const before = await app.save('una capa');
	await app.canvasInReach();
	// Over the ten of Diorame, and within ten but not in the nine this drawing has left.
	for (const [n, title] of [[12, 'El SVG tiene 12 grupos principales'], [10, 'No caben las 10 capas del SVG']] as const) {
		await importSvg(app, groups(n));
		await toast(app, title);
		expect((await app.save()).shapes).toEqual(before.shapes);
		await app.page.locator('[data-sonner-toast]').filter({ hasText: title }).getByRole('button', { name: 'En una capa', exact: true }).click();
		await expect.poll(async () => (await app.save()).totalLayers).toBe(before.totalLayers + 1);
		const came = (await app.save()).shapes.slice(before.shapes.length) as unknown as { color: string; zIndex: number }[];
		expect(came.map(s => s.color)).toEqual(blues(n));
		expect(new Set(came.map(s => s.zIndex)).size).toBe(1);
		await app.page.keyboard.press('Control+z');
		expect((await app.save()).shapes).toEqual(before.shapes);
	}
	expect(app.errors).toEqual([]);
});

test('several files at once: the ones behind follow when the first comes in on one layer', async ({ app }) => {
	await app.startDrawing();
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles([{ ...groups(12), name: '1.svg' }, { ...groups(2), name: '2.svg' }]);
	await app.button('En una capa').click();
	await toast(app, '2 capas importadas del SVG');
	expect((await app.save('varios')).totalLayers).toBe(3);
	expect(app.errors).toEqual([]);
});

test('a picture dropped along with an SVG comes in too', async ({ app }) => {
	await app.startDrawing();
	const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles([{ name: 'foto.png', mimeType: 'image/png', buffer: dot }, { ...groups(2), name: 'dibujo.svg' }]);
	await toast(app, '2 capas importadas del SVG');
	await expect.poll(async () => (await app.save('mezcla')).totalLayers).toBe(3);
	expect(app.errors).toEqual([]);
});

test('a stroke begun while the file is read is not lost', async ({ app }) => {
	await app.startDrawing();
	await importSvg(app, svg(Array.from({ length: 1500 }, (_, i) => `<circle cx="${i % 50 * 2}" cy="${Math.floor(i / 50) * 3}" r=".9"/>`).join('')));
	const { mouse } = app.page;
	await mouse.move(120, 200);
	await mouse.down();
	for (let i = 1; i <= 25; i++) { await mouse.move(120 + i * 4, 200 + i * 2); await app.page.waitForTimeout(50); }
	await mouse.up();
	await toast(app, 'SVG importado como dibujo');
	expect((await app.save('trazo')).shapes).toHaveLength(1501);
	expect(app.errors).toEqual([]);
});

test('nothing inside the file runs, and nothing it names is asked for', async ({ app }) => {
	const outside: string[] = [];
	app.page.on('request', r => { if (/127\.0\.0\.1:9|malo|secreto/.test(r.url())) outside.push(r.url()); });
	await app.startDrawing();
	await importSvg(app, fixture('hostil'));
	await toast(app, 'capas importadas del SVG');
	await app.page.waitForTimeout(500);
	expect(outside).toEqual([]);
	expect(await app.page.evaluate(() => (window as unknown as { __svgRan?: number }).__svgRan)).toBeUndefined();
	expect(app.errors).toEqual([]);
});
