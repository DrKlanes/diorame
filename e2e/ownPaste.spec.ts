import { test as base, expect, type App } from './app';

// A layer copied and pasted inside Diorame: as it was drawn, not as the SVG or the picture other apps get.
const test = base.extend({
	context: async ({ context }, use) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await use(context);
	},
});
type Drawn = { id: string; type: string; zIndex: number; t: number; points: { x: number; y: number }[]; originalPoints?: { x: number; y: number }[]; eraserPolygon?: { x: number; y: number }[]; brushThickness?: number; brushMode?: string; inkSeed?: number; image?: { id: string } };
type Saved = { shapes: Drawn[]; totalLayers: number; layerRenderModes: Record<number, string>; layerGradParams: Record<number, object>; layerBrushSettings: Record<number, object>; images?: Record<string, object> };

const toast = (app: App, text: string | RegExp) => expect(app.page.locator('[data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible();
const layers = (app: App, text: string) => expect(app.page.getByText(text, { exact: true })).toBeVisible();
const press = (app: App, key: string) => app.page.keyboard.press(key);
const saved = async (app: App, name?: string) => await app.save(name) as unknown as Saved;
const on = (s: Saved, layer: number) => s.shapes.filter(x => Math.round(x.zIndex / -150) === layer);

/** The same shapes, in another place of the sheet: everything but the name, the layer, the time and one same shift for all their points. */
function expectSame(copy: Drawn[], original: Drawn[]) {
	expect(copy).toHaveLength(original.length);
	expect(copy.length).toBeGreaterThan(0);
	const dx = copy[0].points[0].x - original[0].points[0].x, dy = copy[0].points[0].y - original[0].points[0].y;
	copy.forEach((c, i) => {
		const o = original[i];
		const rest = ({ id: _i, zIndex: _z, t: _t, points: _p, originalPoints: _o, eraserPolygon: _e, ...x }: Drawn) => x;
		expect(rest(c)).toEqual(rest(o));
		for (const k of ['points', 'originalPoints', 'eraserPolygon'] as const) {
			expect(c[k]?.length).toBe(o[k]?.length);
			c[k]?.forEach((p, j) => {
				expect(Math.abs(p.x - o[k]![j].x - dx)).toBeLessThan(1e-6);
				expect(Math.abs(p.y - o[k]![j].y - dy)).toBeLessThan(1e-6);
			});
		}
	});
}
const middle = (shapes: Drawn[], k: 'x' | 'y') => {
	const all = shapes.flatMap(s => s.points.map(p => p[k]));
	return (Math.min(...all) + Math.max(...all)) / 2;
};

test('a layer in Ink comes back in Ink, centred, on a new layer and in one step; again after a reload, and in another tab', async ({ app, context }) => {
	await app.startDrawing();
	await app.button('Pincel').click(); // in Ink, as a new drawing starts
	await app.stroke([200, 200], [420, 280]);
	await app.stroke([220, 300], [400, 220]);
	const before = await saved(app, 'propio');
	expect(before.shapes.map(s => s.brushMode)).toEqual(['ink', 'ink']);
	await app.canvasInReach();
	await press(app, 'Control+c');
	await toast(app, 'Capa copiada');
	await press(app, 'Control+v');
	await layers(app, '2/2');
	const after = await saved(app);
	expect(on(after, 0)).toEqual(before.shapes);
	expectSame(on(after, 1), before.shapes);
	expect(after.layerBrushSettings[1]).toEqual(before.layerBrushSettings[0]);
	expect(Math.abs(middle(on(after, 1), 'x'))).toBeLessThan(30);
	expect(Math.abs(middle(on(after, 1), 'y'))).toBeLessThan(30);
	await press(app, 'Control+z');
	expect((await saved(app)).shapes).toEqual(before.shapes);

	await app.page.reload();
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	const blank = await app.colours();
	await press(app, 'Control+v');
	await expect.poll(() => app.colours()).toBeGreaterThan(blank);
	expectSame((await saved(app, 'recargado')).shapes, before.shapes);

	const page = await context.newPage();
	await page.addInitScript(() => { Reflect.deleteProperty(Window.prototype, 'showSaveFilePicker'); Reflect.deleteProperty(window, 'showSaveFilePicker'); });
	await page.goto('/');
	const other = new (app.constructor as new (p: typeof page) => App)(page);
	await other.button('Empezar a dibujar').click();
	await other.canvasInReach();
	await press(other, 'Control+v');
	await expect.poll(() => other.colours()).toBeGreaterThan(blank);
	expectSame((await saved(other, 'otra')).shapes, before.shapes);
});

test('a layer with pictures comes back whole, though other apps get a picture of it; and edited elsewhere, it comes in as edited', async ({ app }) => {
	await app.startDrawing();
	const png = Buffer.from(await app.page.evaluate(async () => {
		const canvas = new OffscreenCanvas(400, 300), ctx = canvas.getContext('2d')!;
		const g = ctx.createRadialGradient(200, 150, 10, 200, 150, 140);
		g.addColorStop(0, '#cc3322'); g.addColorStop(1, 'rgba(30,80,200,0)');
		ctx.fillStyle = g; ctx.fillRect(0, 0, 400, 300);
		return btoa(Array.from(new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer()), v => String.fromCharCode(v)).join(''));
	}), 'base64');
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles({ name: 'foto.png', mimeType: 'image/png', buffer: png });
	await layers(app, '1/1');
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
	await app.button('Pincel').click();
	await app.stroke([500, 300], [860, 620]);
	const before = await saved(app, 'con foto');
	expect(before.shapes.map(s => s.type === 'image')).toEqual([true, false]);
	await app.canvasInReach();
	await press(app, 'Control+c');
	await toast(app, 'Capa copiada como imagen');
	await press(app, 'Control+v');
	await layers(app, '2/2');
	const after = await saved(app);
	expectSame(on(after, 1), before.shapes);
	expect(Object.keys(after.images!)).toEqual(Object.keys(before.images!)); // the same picture, once

	// Turned black and white in another app and copied there: it is another picture.
	await app.canvasInReach();
	await app.page.evaluate(async () => {
		const [item] = await navigator.clipboard.read();
		const image = await createImageBitmap(await item.getType('image/png'));
		const canvas = new OffscreenCanvas(image.width, image.height), ctx = canvas.getContext('2d')!;
		ctx.filter = 'grayscale(1)';
		ctx.drawImage(image, 0, 0);
		await navigator.clipboard.write([new ClipboardItem({ 'image/png': canvas.convertToBlob() })]);
	});
	await press(app, 'Control+v');
	await layers(app, '3/3');
	expect(on(await saved(app), 2).map(s => s.type)).toEqual(['image']);
});

test('with the ten layers in use, it says so and pastes nothing', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 300], [500, 340]);
	await press(app, 'Control+c');
	await toast(app, 'Capa copiada');
	for (let n = 2; n <= 10; n++) { await press(app, 'Control+v'); await layers(app, `${n}/${n}`); }
	const full = await saved(app, 'lleno');
	await app.canvasInReach();
	await press(app, 'Control+v');
	await toast(app, 'No queda una capa libre');
	expect((await saved(app)).shapes).toEqual(full.shapes);
});

test('pasted before the copy has finished, it is the layer just copied, not what was in the clipboard before', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 300], [500, 340]);
	const before = await saved(app, 'seguido');
	await app.canvasInReach();
	await app.page.evaluate(() => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path fill="#f00" d="M0 0h9v9H0z"/></svg>';
		const write = navigator.clipboard.write.bind(navigator.clipboard);
		navigator.clipboard.write = async items => { await new Promise(r => setTimeout(r, 1500)); return write(items); };
		return navigator.clipboard.writeText(svg);
	});
	await press(app, 'Control+c');
	await press(app, 'Control+v');
	await toast(app, 'Capa copiada');
	await layers(app, '2/2');
	expectSame(on(await saved(app), 1), before.shapes);
});
