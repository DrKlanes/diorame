import { test as base, expect, contentOf, type App } from './app';

// A layer copied and pasted inside Diorame: as it was drawn, not as the SVG or the picture other apps get.
const test = base.extend({
	context: async ({ context }, use) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await use(context);
	},
});
type Drawn = { id: string; type: string; zIndex: number; t: number; points: { x: number; y: number }[]; originalPoints?: { x: number; y: number }[]; eraserPolygon?: { x: number; y: number }[]; brushThickness?: number; brushMode?: string; inkSeed?: number; image?: { id: string }; hand?: { moved?: number[]; wide?: number } };
type Saved = { shapes: Drawn[]; totalLayers: number; layerRenderModes: Record<number, string>; layerGradParams: Record<number, object>; layerBrushSettings: Record<number, object>; images?: Record<string, object> };

const toast = (app: App, text: string | RegExp) => expect(app.page.locator('[data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible();
const press = (app: App, key: string) => app.page.keyboard.press(key);
const saved = async (app: App, name?: string) => await app.save(name) as unknown as Saved;
const on = (s: Saved, layer: number) => s.shapes.filter(x => Math.round(x.zIndex / -150) === layer);

/** Four coordinates of a file against each other, each to the thousandth (src/utils/diorFile.ts). */
const NEAR = 0.0021;
/** The same shapes, in another place of the sheet: everything but the name, the layer, the time and one same shift for all their points,
 *  which is what the hand of a stroke says it has been moved (utils/strokeHand.ts). */
function expectSame(copy: Drawn[], original: Drawn[]) {
	expect(copy).toHaveLength(original.length);
	expect(copy.length).toBeGreaterThan(0);
	const dx = copy[0].points[0].x - original[0].points[0].x, dy = copy[0].points[0].y - original[0].points[0].y;
	copy.forEach((c, i) => {
		const o = original[i];
		const rest = ({ id: _i, zIndex: _z, t: _t, points: _p, originalPoints: _o, eraserPolygon: _e, hand: _h, ...x }: Drawn) => x;
		expect(rest(c)).toEqual(rest(o));
		const { moved, wide, ...hand } = c.hand ?? {}, { moved: was = [1, 0, 0, 1, 0, 0], wide: _w, ...drawn } = o.hand ?? {};
		expect(hand).toEqual(drawn);
		if (c.hand) {
			expect(moved?.slice(0, 4)).toEqual(was.slice(0, 4));
			expect(Math.abs(moved![4] - was[4] - dx)).toBeLessThan(NEAR);
			expect(Math.abs(moved![5] - was[5] - dy)).toBeLessThan(NEAR);
			expect(wide).toBe(o.hand?.wide ?? (o.originalPoints && o.brushThickness));
		}
		for (const k of ['points', 'originalPoints', 'eraserPolygon'] as const) {
			expect(c[k]?.length).toBe(o[k]?.length);
			c[k]?.forEach((p, j) => {
				expect(Math.abs(p.x - o[k]![j].x - dx)).toBeLessThan(NEAR);
				expect(Math.abs(p.y - o[k]![j].y - dy)).toBeLessThan(NEAR);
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
	await app.onLayer(2, 2);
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
	await app.bring({ name: 'foto.png', mimeType: 'image/png', buffer: png });
	await app.onLayer(1, 1);
	await expect.poll(() => app.colours()).toBeGreaterThan(1);
	await app.button('Pincel').click();
	await app.stroke([500, 300], [860, 620]);
	const before = await saved(app, 'con foto');
	expect(before.shapes.map(s => s.type === 'image')).toEqual([true, false]);
	await app.canvasInReach();
	await press(app, 'Control+c');
	await toast(app, 'Capa copiada como imagen');
	await press(app, 'Control+v');
	await app.onLayer(2, 2);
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
	await app.onLayer(3, 3);
	expect(on(await saved(app), 2).map(s => s.type)).toEqual(['image']);
});

test('with the ten layers in use, it says so and pastes nothing', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 300], [500, 340]);
	await press(app, 'Control+c');
	await toast(app, 'Capa copiada');
	for (let n = 2; n <= 10; n++) { await press(app, 'Control+v'); await app.onLayer(n, n); }
	const full = await saved(app, 'lleno');
	await app.canvasInReach();
	await press(app, 'Control+v');
	await toast(app, 'No queda una capa libre');
	expect((await saved(app)).shapes).toEqual(full.shapes);
});

/** Something else is in the clipboard, and what is written into it takes a second and a half to get there. */
const slowClipboard = (app: App) => app.page.evaluate(() => {
	const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path fill="#f00" d="M0 0h9v9H0z"/></svg>';
	const write = navigator.clipboard.write.bind(navigator.clipboard);
	navigator.clipboard.write = async items => { await new Promise(r => setTimeout(r, 1500)); return write(items); };
	return navigator.clipboard.writeText(svg);
});

test('pasted before the copy has finished, it is the layer just copied, not what was in the clipboard before', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 300], [500, 340]);
	const before = await saved(app, 'seguido');
	await app.canvasInReach();
	await slowClipboard(app);
	await press(app, 'Control+c');
	await press(app, 'Control+v');
	await toast(app, 'Capa copiada');
	await app.onLayer(2, 2);
	expectSame(on(await saved(app), 1), before.shapes);
});

/** A filled box with the Blob tool, by hand. */
const box = async (app: App, x: number, y: number, w: number, h: number) => {
	const { mouse } = app.page;
	await mouse.move(x, y);
	await mouse.down();
	for (const [px, py] of [[x + w, y], [x + w, y + h], [x, y + h], [x, y + 8]]) await mouse.move(px, py, { steps: 10 });
	await mouse.up();
};
const BOXES: [x: number, y: number, w: number, h: number][] = [[220, 170, 180, 120], [860, 190, 150, 170], [260, 500, 200, 110], [880, 520, 160, 110]];
/** A layer for each box, far from the centre of the drawing: there, what DRAW shrinks with depth is easy to see. */
const boxLayers = async (app: App, n: number) => {
	for (let i = 0; i < n; i++) {
		if (i) await app.button('Añadir capa').click();
		await app.canvasInReach();
		await box(app, ...BOXES[i]);
	}
	await app.onLayer(n, n);
};
const allLayers = (app: App) => app.button('Todas las capas');
const pressAll = async (app: App) => { await app.options(); await allLayers(app).click(); };
const moveAll = async (app: App) => {
	await app.button('Mover').click();
	await pressAll(app);
	await app.canvasInReach();
};
/** Middle of what a layer has, where DRAW shows it with `active` in hand. */
const seen = (s: Saved, layer: number, active: number) => {
	const r = 10000 / (10000 + (active - layer) * 150);
	return { x: middle(on(s, layer), 'x') * r, y: middle(on(s, layer), 'y') * r };
};
const copiedSvg = (app: App) => app.page.evaluate(async () => (await (await navigator.clipboard.read())[0].getType('text/plain')).text());

test('with «Todas las capas» on, Ctrl+C copies every visible layer: a group each, where DRAW shows them; off, the active one', async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.lineMode('Fluido');
	await app.page.mouse.click(300, 420); // a tap: a dot, which a layer enlarged as such would lose
	await app.button('Blob').click();
	await boxLayers(app, 4);
	await press(app, '[');
	await app.onLayer(3, 4);
	await app.button('Ocultar capa 3').click();
	await press(app, ']');
	const drawn = await saved(app, 'cuatro');
	await app.canvasInReach();
	await moveAll(app);
	await press(app, 'Control+c');
	await toast(app, '3 capas copiadas');
	await toast(app, 'Las capas ocultas no se copian.');
	const groups = await app.page.evaluate(svg => {
		const host = document.body.appendChild(document.createElement('div'));
		host.innerHTML = svg.slice(svg.indexOf('<svg'));
		const found = [...host.querySelectorAll('g')].map(g => {
			const paths = [...g.querySelectorAll('path')].map(p => p.getBBox()), last = paths[paths.length - 1];
			return { id: g.id, paths: paths.length, x: last.x + last.width / 2, y: last.y + last.height / 2 };
		});
		host.remove();
		return found;
	}, await copiedSvg(app));
	expect(groups.map(g => [g.id, g.paths])).toEqual([['layer-1', 2], ['layer-2', 1], ['layer-4', 1]]);
	const boxOf = (layer: number) => seen({ ...drawn, shapes: on(drawn, layer).slice(-1) }, layer, 3);
	for (const [i, layer] of [[0, 0], [1, 1]]) {
		expect(Math.abs(groups[2].x - groups[i].x - (boxOf(3).x - boxOf(layer).x))).toBeLessThan(1.5);
		expect(Math.abs(groups[2].y - groups[i].y - (boxOf(3).y - boxOf(layer).y))).toBeLessThan(1.5);
	}

	await allLayers(app).click();
	await press(app, 'Control+c');
	await toast(app, 'Capa copiada');
	expect((await copiedSvg(app)).match(/<g id="[^"]+"/g)).toEqual(['<g id="layer-4"']);
});

test('several layers come back on top, as they were and in one step; alone in a drawing, ready to be moved as one block', async ({ app }) => {
	await app.startDrawing();
	await boxLayers(app, 3);
	const before = await saved(app, 'tres');
	await app.canvasInReach();
	await moveAll(app);
	await press(app, 'Control+c');
	await toast(app, '3 capas copiadas');
	await press(app, 'Control+v');
	await toast(app, '3 capas pegadas');
	await app.onLayer(6, 6);
	const after = await saved(app);
	expect(after.shapes.slice(0, before.shapes.length)).toEqual(before.shapes);
	for (const i of [0, 1, 2]) expectSame(on(after, 3 + i), on(before, i));
	await app.canvasInReach();
	await press(app, 'Control+z');
	await app.onLayer(3, 3);
	expect((await saved(app)).shapes).toEqual(before.shapes);

	await app.page.reload();
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	await press(app, 'Control+v');
	await toast(app, '«Todas las capas» está encendido');
	await app.onLayer(3, 3);
	await expect(allLayers(app)).toHaveAttribute('aria-pressed', 'true');
	const pasted = await saved(app, 'pegado');
	await app.canvasInReach();
	await app.stroke([683, 450], [783, 500]);
	const moved = await saved(app);
	for (const i of [0, 1, 2]) {
		const from = seen(pasted, i, 2), to = seen(moved, i, 2), was = seen(before, i, 2), front = seen(before, 2, 2), top = seen(pasted, 2, 2);
		expect(Math.abs(from.x - top.x - (was.x - front.x))).toBeLessThan(NEAR);
		expect(Math.abs(to.x - from.x - 100)).toBeLessThan(6);
		expect(Math.abs(to.y - from.y - 50)).toBeLessThan(6);
	}
});

test('when they do not all fit nothing is pasted, and «En una capa» brings them together on one', async ({ app }) => {
	await app.startDrawing();
	await boxLayers(app, 3);
	await moveAll(app);
	await press(app, 'Control+c');
	await toast(app, '3 capas copiadas');
	for (const n of [6, 9]) { await press(app, 'Control+v'); await app.onLayer(n, n); }
	const full = await saved(app, 'nueve');
	await app.canvasInReach();
	await press(app, 'Control+v');
	await toast(app, 'No caben las 3 capas copiadas');
	expect((await saved(app)).shapes).toEqual(full.shapes);
	await app.button('En una capa').click();
	await app.onLayer(10, 10);
	const after = await saved(app);
	expect(after.shapes.slice(0, full.shapes.length)).toEqual(full.shapes);
	const one = on(after, 9), apart = [0, 1, 2].map(i => seen(full, i, 2));
	expect(one).toHaveLength(3);
	one.forEach((s, i) => {
		expect(Math.abs(middle([s], 'x') - middle([one[2]], 'x') - (apart[i].x - apart[2].x))).toBeLessThan(NEAR);
		expect(Math.abs(middle([s], 'y') - middle([one[2]], 'y') - (apart[i].y - apart[2].y))).toBeLessThan(NEAR);
	});
});

test('with pictures among them they go out as one picture, it says so, and here they come back whole', async ({ app }) => {
	await app.startDrawing();
	await boxLayers(app, 2);
	await app.button('Añadir capa').click();
	const png = Buffer.from(await app.page.evaluate(async () => {
		const canvas = new OffscreenCanvas(300, 200), ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#cc3322';
		ctx.fillRect(75, 50, 150, 100);
		return btoa(Array.from(new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer()), v => String.fromCharCode(v)).join(''));
	}), 'base64');
	await app.bring({ name: 'foto.png', mimeType: 'image/png', buffer: png });
	await expect(app.button('Mover')).toHaveAttribute('aria-pressed', 'true'); // the picture is in: it comes with the Move tool
	const before = await saved(app, 'con foto');
	await app.canvasInReach();
	await pressAll(app);
	await press(app, 'Control+c');
	await toast(app, '3 capas copiadas en una imagen');
	expect(await app.page.evaluate(async () => (await navigator.clipboard.read())[0].types)).toEqual(['image/png']);
	await press(app, 'Control+v');
	await app.onLayer(6, 6);
	const after = await saved(app);
	for (const i of [0, 1, 2]) expectSame(on(after, 3 + i), on(before, i));
	expect(Object.keys(after.images!)).toEqual(Object.keys(before.images!));
});

test('every layer, pasted before the copy has finished and twice in a row: both times it is what was just copied', async ({ app }) => {
	await app.startDrawing();
	await boxLayers(app, 3);
	const before = await saved(app, 'seguidas');
	await app.canvasInReach();
	await moveAll(app);
	await slowClipboard(app);
	await press(app, 'Control+c');
	await press(app, 'Control+v');
	await press(app, 'Control+v');
	await toast(app, '3 capas pegadas');
	await app.onLayer(9, 9);
	const after = await saved(app);
	expect(after.shapes.slice(0, before.shapes.length)).toEqual(before.shapes);
	for (const i of [0, 1, 2]) for (const first of [3, 6]) expectSame(on(after, first + i), on(before, i));
	await app.canvasInReach();
	await press(app, 'Control+z');
	await app.onLayer(6, 6);
	await press(app, 'Control+z');
	await app.onLayer(3, 3);
});

test('every layer, copied in two tabs with the same SVG: the last copy is the one that comes back, in either tab', async ({ app, context }) => {
	await app.startDrawing();
	await boxLayers(app, 2);
	const flat = await saved(app, 'plano');
	// Opened in both, or the coordinates of the file would tell this one's SVG from the other's.
	await app.page.reload();
	await app.openFile('plano.dior', flat);
	await press(app, ']');
	await app.onLayer(2, 2);
	await moveAll(app);
	await press(app, 'Control+c');
	await toast(app, '2 capas copiadas');
	const svg = await copiedSvg(app);

	const page = await context.newPage();
	await page.addInitScript(() => { Reflect.deleteProperty(Window.prototype, 'showOpenFilePicker'); Reflect.deleteProperty(window, 'showOpenFilePicker'); });
	const other = new (app.constructor as new (p: typeof page) => App)(page);
	await other.open();
	const angled = { angle: 40, intensity: 0.6, gradType: 'solid' };
	await other.openFile('otro.dior', { ...flat, layerGradParams: { ...flat.layerGradParams, 0: angled } });
	await press(other, ']'); // the same layer in hand: DRAW shows the drawing from it
	await other.onLayer(2, 2);
	await moveAll(other);
	await press(other, 'Control+c');
	await toast(other, '2 capas copiadas');
	expect(await copiedSvg(other)).toBe(svg); // the gradient of a layer in plain colour is not seen in it
	await page.close();

	await app.page.bringToFront();
	await press(app, 'Control+v');
	await app.onLayer(4, 4);
	const after = await saved(app);
	expect(after.layerGradParams[2]).toEqual(angled);
	expect(after.layerGradParams[3]).not.toEqual(angled);
});

test('a layer with a gradient goes out with it, and comes back as it was', async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.stroke([200, 200], [420, 280]);
	const plain = await saved(app, 'con luz');
	const light = { angle: 30, intensity: 0.7, gradType: 'fade', radial: true, lightX: -0.4, lightY: -0.3 };
	await app.page.reload();
	await app.openFile('con luz.dior', { ...plain, layerRenderModes: { 0: 'grad' }, layerGradParams: { 0: light } });
	await app.canvasInReach();
	await press(app, 'Control+c');
	await toast(app, 'Capa copiada');
	const svg = await copiedSvg(app);
	expect(svg.match(/<radialGradient /g)).toHaveLength(1);
	expect(svg).toMatch(/<path d="[^"]+" fill="url\(#gradient-1\)"\/>/);
	expect(svg).not.toMatch(/<mask|<clipPath/);
	await press(app, 'Control+v');
	await app.onLayer(2, 2);
	const after = await saved(app);
	expectSame(on(after, 1), plain.shapes);
	expect([after.layerRenderModes[1], after.layerGradParams[1]]).toEqual(['grad', light]);
	expect(app.errors).toEqual([]);
});

test('every layer, with little room left on the disk: whole in this tab, and nothing of it stays stored', async ({ app }) => {
	await app.page.addInitScript(() => { navigator.storage.estimate = async () => ({ quota: 1e9, usage: .9e9 }); });
	await app.startDrawing();
	await boxLayers(app, 2);
	const before = await saved(app, 'sin sitio');
	await app.canvasInReach();
	await moveAll(app);
	await press(app, 'Control+c');
	await toast(app, '2 capas copiadas');
	await press(app, 'Control+v');
	await app.onLayer(4, 4);
	const after = await saved(app);
	for (const i of [0, 1]) expectSame(on(after, 2 + i), on(before, i));
	const stored = () => app.page.evaluate(() => new Promise<number>((resolve, reject) => {
		const asked = indexedDB.open('diorame-clipboard');
		asked.onerror = () => reject(asked.error);
		asked.onsuccess = () => {
			const count = asked.result.transaction('layer').objectStore('layer').count();
			count.onsuccess = () => { resolve(count.result); asked.result.close(); };
		};
	}));
	expect(await stored()).toBe(0);
});

test('«Exportar a SVG» puts the layers where DRAW shows them: the same file that is copied', async ({ app }) => {
	await app.startDrawing();
	await boxLayers(app, 3);
	await moveAll(app);
	await press(app, 'Control+c');
	await toast(app, '3 capas copiadas');
	const download = app.page.waitForEvent('download');
	await press(app, 'Control+e');
	const exported = (await contentOf(await download)).toString('utf8');
	expect((await copiedSvg(app)).replace(/\r/g, '')).toBe(exported); // Windows writes its own line ends
});
