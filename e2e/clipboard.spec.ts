import { readFileSync } from 'node:fs';
import { test as base, expect, contentOf, type App } from './app';

// Copying a layer and pasting what other apps leave in the clipboard (docs/copiar-pegar.md).
const test = base.extend({
	context: async ({ context }, use) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await use(context);
	},
});

const toast = (app: App, text: string | RegExp) => expect(app.page.locator('[data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible();
/** What another app would find: every type and its text. */
const clipboard = (app: App) => app.page.evaluate(async () => {
	const found: Record<string, string> = {};
	for (const item of await navigator.clipboard.read()) for (const type of item.types) found[type] = await (await item.getType(type)).text();
	return found;
});
const ring = async (app: App) => {
	const { mouse } = app.page;
	const round = async (points: [number, number][]) => {
		await mouse.move(...points[0]);
		await mouse.down();
		for (const p of points.slice(1)) await mouse.move(...p, { steps: 10 });
		await mouse.up();
	};
	await round([[500, 300], [800, 300], [800, 600], [500, 600], [500, 310]]);
	await app.button('Borrador').click();
	await round([[580, 380], [700, 380], [700, 500], [580, 500], [580, 385]]);
};

test('Ctrl+C leaves the active layer as the SVG that would be exported, holes included, as text and as an image', async ({ app }) => {
	await app.startDrawing();
	await app.page.keyboard.press('Control+c');
	await toast(app, 'No hay nada que copiar');
	await ring(app);
	await app.page.keyboard.press('Control+c');
	await toast(app, 'Capa copiada');
	const copied = await clipboard(app);
	expect(Object.keys(copied).sort()).toEqual(['image/svg+xml', 'text/plain']);
	const paths = [...copied['text/plain'].matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
	expect(paths).toHaveLength(1);
	expect(paths[0].match(/M/gi)).toHaveLength(2);

	const download = app.page.waitForEvent('download');
	await app.page.keyboard.press('Control+e');
	const exported = (await contentOf(await download)).toString('utf8');
	expect(copied['text/plain'].replace(/ data-diorame="[^"]*"/, '').replace(/\r/g, '')).toBe(exported); // Windows writes its own line ends
});

/** A picture with a filled middle and nothing around it, as a file of the computer. */
const picture = async (app: App, width: number, height: number) => Buffer.from(await app.page.evaluate(async ([w, h]) => {
	const canvas = new OffscreenCanvas(w, h);
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = '#cc3322';
	ctx.fillRect(w / 4, h / 4, w / 2, h / 2);
	const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
	return btoa(Array.from(bytes, v => String.fromCharCode(v)).join(''));
}, [width, height] as const), 'base64');
const importPicture = async (app: App, buffer: Buffer) => {
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles({ name: 'foto.png', mimeType: 'image/png', buffer });
};

test('a layer with pictures is copied as a picture with transparency, on its own, and it says so', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 200], [900, 200]);
	await importPicture(app, await picture(app, 1200, 800));
	await expect(app.page.getByText('2/2')).toBeVisible();
	await app.page.keyboard.press('Control+c');
	await toast(app, 'Capa copiada como imagen');
	const copied = await app.page.evaluate(async () => {
		const [item] = await navigator.clipboard.read();
		const image = await createImageBitmap(await item.getType('image/png'));
		const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
		ctx.drawImage(image, 0, 0);
		const at = (x: number, y: number) => [...ctx.getImageData(Math.round(image.width * x), Math.round(image.height * y), 1, 1).data];
		return { types: item.types, ratio: image.width / image.height, width: image.width, middle: at(.5, .5), corner: [...ctx.getImageData(0, 0, 1, 1).data] };
	});
	expect(copied.types).toEqual(['image/png']);
	// The ink of the layer and nothing else: the red box, not the line of the layer below, with the detail the file had.
	expect(copied.ratio).toBeCloseTo(600 / 400, 1);
	expect(copied.width).toBeGreaterThan(580);
	expect(copied.middle[3]).toBe(255);
	expect(copied.middle[0]).toBeGreaterThan(copied.middle[1] + 80);
	expect(copied.corner[3]).toBe(0);
});

test('in a text field, in the text tool and in CINEMA, Ctrl+C is the usual one', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.page.evaluate(() => navigator.clipboard.writeText('de antes'));
	await app.button('Texto').click();
	await app.page.mouse.click(600, 500);
	await app.page.keyboard.type('hola');
	await app.page.keyboard.press('Control+a');
	await app.page.keyboard.press('Control+c');
	await expect.poll(async () => (await clipboard(app))['text/plain']).toBe('hola');
	await app.page.keyboard.press('Escape');
	await app.page.evaluate(() => navigator.clipboard.writeText('de antes'));
	await app.button('Cine').click();
	await app.page.keyboard.press('Control+c');
	await app.page.waitForTimeout(500);
	expect((await clipboard(app))['text/plain']).toBe('de antes');
});

const fixture = (name: string) => readFileSync(`tests/fixtures/svg/${name}.svg`, 'utf8');
const SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#1d3557" d="M0 0h100v100H0z"/></svg>';

/** Leaves in the clipboard what an app would: texts by type, and a picture (opaque or not). */
const leave = (app: App, texts: Record<string, string>, png?: Buffer) => app.page.evaluate(async ([texts, png]) => {
	const item: Record<string, Blob> = {};
	for (const [type, text] of Object.entries(texts)) item[type] = new Blob([text], { type });
	if (png) item['image/png'] = await (await fetch(`data:image/png;base64,${png}`)).blob();
	await navigator.clipboard.write([new ClipboardItem(item)]);
}, [texts, png?.toString('base64')] as const);
const paste = (app: App) => app.page.keyboard.press('Control+v');
const layers = (app: App, text: string) => expect(app.page.getByText(text, { exact: true })).toBeVisible();

test('Ctrl+V: the vector wins over the picture that comes with it, whole on one layer, centred, in one step, ready to be moved', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([120, 200], [220, 260]);
	const before = await app.save('pegar');
	await app.canvasInReach();
	// As Illustrator leaves it: the SVG as text and a picture of it. Its three groups come in together.
	await leave(app, { 'text/plain': fixture('illustrator') }, await picture(app, 300, 300));
	await paste(app);
	await toast(app, 'SVG importado como dibujo');
	await layers(app, '2/2');
	const after = await app.save();
	const pasted = after.shapes.filter(s => s.zIndex === -150);
	expect(after.totalLayers).toBe(2);
	expect(pasted).toHaveLength(6);
	expect(pasted.some(s => s.type === 'image')).toBe(false);
	const points = pasted.flatMap(s => s.points as { x: number; y: number }[]);
	const middle = (k: 'x' | 'y') => (Math.min(...points.map(p => p[k])) + Math.max(...points.map(p => p[k]))) / 2;
	expect(Math.abs(middle('x'))).toBeLessThan(2);
	expect(Math.abs(middle('y'))).toBeLessThan(2);

	// Dragging it moves it, and only it.
	await app.page.mouse.move(683, 450);
	await app.page.mouse.down();
	await app.page.mouse.move(783, 450, { steps: 8 });
	await app.page.mouse.up();
	const moved = await app.save();
	expect(moved.shapes.filter(s => s.zIndex === 0 && s.points.length)).toEqual(before.shapes);
	expect(moved.shapes).not.toEqual(after.shapes);
	await app.page.keyboard.press('Control+z');
	await app.page.keyboard.press('Control+z');
	expect((await app.save()).shapes).toEqual(before.shapes);
});

test('an empty active layer takes what is pasted, and with ten layers in use it says so and pastes nothing', async ({ app }) => {
	await app.startDrawing();
	await leave(app, { 'text/plain': SQUARE });
	await paste(app);
	await toast(app, 'SVG importado como dibujo');
	await layers(app, '1/1');
	for (let n = 2; n <= 10; n++) {
		await paste(app);
		await layers(app, `${n}/${n}`);
	}
	const full = await app.save('lleno');
	await app.canvasInReach();
	await paste(app);
	await toast(app, 'No queda una capa libre');
	expect((await app.save()).shapes).toEqual(full.shapes);
});

test('two pastes in a row, the second before the first is read: both come in', async ({ app }) => {
	await app.startDrawing();
	await leave(app, { 'text/plain': SQUARE });
	await paste(app);
	await paste(app);
	await layers(app, '2/2');
	expect((await app.save('dos')).shapes.map(s => s.zIndex)).toEqual([0, -150]);
});

test('a picture comes in with its transparency and says how to get the vector; with a background, it offers to remove it', async ({ app }) => {
	await app.startDrawing();
	await leave(app, {}, await picture(app, 400, 400));
	await paste(app);
	await toast(app, /Pegado como imagen.*Expórtalo como SVG/s);
	expect((await app.save('foto')).shapes.map(s => s.type)).toEqual(['image']);
	await app.canvasInReach();
	const opaque = Buffer.from(await app.page.evaluate(async () => {
		const canvas = new OffscreenCanvas(200, 200);
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 200, 200);
		ctx.fillStyle = '#123'; ctx.fillRect(50, 50, 100, 100);
		return btoa(Array.from(new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer()), v => String.fromCharCode(v)).join(''));
	}), 'base64');
	await leave(app, {}, opaque);
	await paste(app);
	await toast(app, /La imagen tiene fondo.*Expórtalo como SVG.*Quitar fondo/s);
	await layers(app, '2/2');
});

test('what cannot be pasted is told: a normal copy in Figma, plain text, nothing', async ({ app }) => {
	await app.startDrawing();
	const send = (data: Record<string, string>) => app.page.evaluate(data => {
		const clipboardData = new DataTransfer();
		for (const [type, text] of Object.entries(data)) clipboardData.setData(type, text);
		document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
	}, data);
	await send({ 'text/plain': 'Título', 'text/html': '<span data-metadata="<!--(figmeta)eyJ(/figmeta)-->"></span>' });
	await toast(app, 'Figma no ha copiado el vector');
	await send({ 'text/plain': 'hola' });
	await toast(app, 'Lo copiado es solo texto');
	await send({});
	await toast(app, 'No ha llegado nada que pegar');
});

test('an SVG only as an image is asked for; a hostile one runs nothing and asks the network for nothing', async ({ app }) => {
	await app.startDrawing();
	await leave(app, { 'image/svg+xml': SQUARE });
	await paste(app);
	await toast(app, 'SVG importado como dibujo');
	const asked: string[] = [];
	app.page.on('request', r => { if (!/^(data|blob):/.test(r.url()) && new URL(r.url()).origin !== new URL(app.page.url()).origin) asked.push(r.url()); });
	await leave(app, { 'text/plain': fixture('hostil') });
	await paste(app);
	await layers(app, '2/2');
	await app.page.waitForTimeout(500);
	expect(asked).toEqual([]);
	expect(await app.page.evaluate(() => (window as unknown as { __svgRan?: number }).__svgRan)).toBeUndefined();
});

test('in a text box, in CINEMA and with a dialog open, Ctrl+V does nothing to the drawing', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([120, 200], [220, 260]);
	const before = await app.save('quieto');
	await app.canvasInReach();
	await leave(app, { 'text/plain': SQUARE });
	await app.button('Cine').click();
	await paste(app);
	await app.page.waitForTimeout(400);
	await app.button('Dibujar').click();
	await app.page.keyboard.press('Control+o');
	await expect(app.page.getByRole('dialog')).toBeVisible();
	await paste(app);
	await app.page.waitForTimeout(400);
	await app.page.keyboard.press('Escape');
	await app.canvasInReach();
	expect((await app.save()).shapes).toEqual(before.shapes);
	await app.page.evaluate(() => navigator.clipboard.writeText('pegado'));
	await app.button('Texto').click();
	await app.page.mouse.click(600, 500);
	await paste(app);
	await expect.poll(() => app.page.evaluate(() => (document.activeElement as HTMLTextAreaElement | null)?.value)).toBe('pegado');
});
