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
