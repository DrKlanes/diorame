// «Solo esta capa» (state/soloLayer.ts): a way of looking at the drawing, in DRAW. What is on the canvas and what is touched there; and all that it
// leaves as it was: the file, the safety copy, undo, whatever is exported, and the place of every button.
import { readFileSync } from 'node:fs';
import type { BrowserContext, Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { test, expect, contentOf, type App } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
const LIME = '#6FD452', RED = '#e73d3d', COBALT = '#4261a1';
/** Squares around a point of the screen: in the middle one on top of the other, and each layer with one of its own. */
const square = (id: string, layer: number, [x, y]: number[], color: string) =>
	({ id, color, zIndex: layer * -150, isEraser: false, isDrawInside: false, isDrawBehind: false, points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: x - 683 + a * 60, y: y - 450 + b * 60 })) });
const ALL = [640, 400], OF = [[300, 300], [450, 300], [600, 250]];
const FILE = {
	...example, projectName: 'solo', totalLayers: 3, hiddenLayers: [], locked3DLayers: [], activePaletteId: 'primary', isAnimationMode: false, layerRenderModes: {}, layerGradParams: {},
	shapes: [LIME, RED, COBALT].flatMap((color, i) => [square(`all ${i}`, i, ALL, color), square(`own ${i}`, i, OF[i], color)]),
};
const sheet = (page: Page, i: number) => page.locator(`.nu-sheet[data-sheet="${i}"]`), chosen = (page: Page) => page.locator('.nu-sheet[aria-pressed=true]');
const solo = (page: Page) => page.locator('.nu-tab [data-key=solo]');
const aside = (page: Page) => page.locator('.nu-sheet[data-aside]').evaluateAll(all => all.map(el => Number((el as HTMLElement).dataset.sheet)));
const shut = (page: Page) => page.locator('.nu-eye[data-off]').evaluateAll(all => all.map(el => Number((el as HTMLElement).dataset.eye)));
const openTab = async (page: Page, i: number) => { if (await chosen(page).getAttribute('data-sheet') !== String(i)) await sheet(page, i).click(); await sheet(page, i).click(); await expect(page.locator('.nu-tab')).toHaveAttribute('data-open', 'true'); await page.waitForTimeout(600); };
const spots = (page: Page) => page.locator('.nu-tab [data-key]').evaluateAll(all => all.map(el => { const { x, y } = el.getBoundingClientRect(); return [(el as HTMLElement).dataset.key, Math.round(x * 10), Math.round(y * 10)]; }));
/** Which of the three inks is there. null: none, paper. */
const inkAt = (app: App, [x, y]: number[]) => app.canvas.evaluate((c: HTMLCanvasElement, [x, y]) => {
	const box = c.getBoundingClientRect(), k = c.width / box.width, [r, g, b] = c.getContext('2d')!.getImageData((x - box.left) * k, (y - box.top) * k, 1, 1).data;
	return Math.max(r, g, b) - Math.min(r, g, b) < 30 ? null : ['red', 'lime', 'cobalt'][[r, g, b].indexOf(Math.max(r, g, b))];
}, [x, y]);
const OWN = ['lime', 'red', 'cobalt'];
const seen = async (app: App) => (await Promise.all(OF.map(at => inkAt(app, at)))).flatMap((ink, i) => (ink === OWN[i] ? [i] : []));
const start = async (app: App, file: object = FILE) => { await app.open(); await app.openFile('solo.dior', file); await app.canvasInReach(200, 620); };

test('only the chosen layer is on the canvas, whichever it is, and its button and the ones beside it never move', async ({ app, page }) => {
	await start(app);
	await openTab(page, 1);
	const still = await spots(page);
	expect(still.map(s => s[0])).toEqual(['delete', 'merge', 'duplicate', 'up', 'down', 'pin', 'solo']);
	await expect(solo(page)).toHaveAttribute('aria-pressed', 'false');
	await solo(page).click();
	await expect(solo(page)).toHaveAttribute('aria-pressed', 'true');
	for (let i = 0; i < 6; i++) { expect(await spots(page)).toEqual(still); await page.waitForTimeout(40); }
	await expect.poll(() => seen(app)).toEqual([1]);
	expect(await aside(page)).toEqual([0, 2]);
	// The eyes of the others are shut like their sheets are dimmed, and the chosen one's is its own.
	expect(await shut(page)).toEqual([0, 2]);

	for (const [key, at] of [[']', 2], ['[', 1], ['[', 0]] as const) {
		await page.keyboard.press(key);
		await expect.poll(() => seen(app)).toEqual([at]);
		for (let i = 0; i < 6; i++) { expect(await spots(page), key).toEqual(still); await page.waitForTimeout(40); }
	}
	// From the strip too, and a new one begins alone.
	await sheet(page, 2).click();
	await expect.poll(() => seen(app)).toEqual([2]);
	await app.button('Añadir capa').click();
	await app.onLayer(4, 4);
	await expect.poll(() => seen(app)).toEqual([]);
	await app.button('Pincel').click();
	await app.stroke([250, 600], [500, 600]);
	await page.keyboard.press('Control+z');
	await page.keyboard.press('Control+z');
	await app.onLayer(3, 3);
	await expect.poll(() => seen(app)).toEqual([2]);

	// With its eye closed it goes on hidden, and its eye is there to open it.
	await app.button('Ocultar capa 3').click();
	await expect.poll(() => seen(app)).toEqual([]);
	await app.button('Mostrar capa 3').click();
	await expect.poll(() => seen(app)).toEqual([2]);
	await page.keyboard.press('s');
	await expect.poll(() => seen(app)).toEqual([0, 1, 2]);
	expect(await aside(page)).toEqual([]);
	expect(app.errors).toEqual([]);
});

test('the eyes of the layers left out are shut, and pressing one turns it off and changes no eye', async ({ app, page }) => {
	await start(app, { ...FILE, hiddenLayers: [0] });
	const eyes = page.locator('.nu-eye'), off = app.button('Apagar «Solo esta capa»'), undo = app.button('Deshacer');
	const places = () => eyes.evaluateAll(all => all.map(el => { const { x, y, width, height } = el.getBoundingClientRect(); return [x, y, width, height].map(Math.round); }));
	await openTab(page, 1);
	const still = await places();
	expect(await shut(page)).toEqual([0]);
	for (const at of [2, 0]) {
		await solo(page).click();
		expect(await shut(page)).toEqual([0, 2]);
		await expect(off).toHaveCount(2);
		await expect(app.button('Ocultar capa 2')).toBeVisible();
		expect(await places()).toEqual(still);
		await eyes.nth(at).click();
		await expect(solo(page)).toHaveAttribute('aria-pressed', 'false');
		await expect.poll(() => seen(app)).toEqual([1, 2]);
		expect(await shut(page)).toEqual([0]);
		await expect(off).toHaveCount(0);
		expect(await places()).toEqual(still);
	}
	await expect(undo).toBeDisabled();
	expect((await app.save() as unknown as { hiddenLayers: number[] }).hiddenLayers).toEqual([0]);
});

test('what is not seen is not touched: a tap of Move and the eyedropper are of that layer alone', async ({ app, page }) => {
	await start(app);
	await sheet(page, 1).click();
	await app.button('Mover').click();
	await page.keyboard.press('s');
	await expect.poll(() => seen(app)).toEqual([1]);
	for (let i = 0; i < 3; i++) { await page.mouse.click(ALL[0], ALL[1]); await app.onLayer(2, 3); }
	await page.mouse.click(OF[2][0], OF[2][1]);
	await app.onLayer(2, 3);
	await page.keyboard.press('s');
	await page.mouse.click(OF[2][0], OF[2][1]);
	await app.onLayer(3, 3);

	await sheet(page, 1).click();
	await app.button('Pincel').click();
	await page.keyboard.press('s');
	await expect.poll(() => seen(app)).toEqual([1]);
	const inHand = () => page.evaluate(() => document.querySelector('[data-loaded] .nu-edge')!.getAttribute('fill')), first = await inHand();
	await page.mouse.move(OF[0][0], OF[0][1]);
	await page.keyboard.down('Alt');
	await page.mouse.click(OF[0][0], OF[0][1]);
	await page.waitForTimeout(300);
	expect(await inHand()).toBe(first);
	await page.mouse.click(ALL[0], ALL[1]);
	await expect.poll(inHand).toBe(RED);
	await page.keyboard.up('Alt');
});

test('it goes off by itself in Cine, with «Todas las capas» and with another drawing; in an animation it is not there', async ({ app, page }) => {
	await start(app);
	const turnOn = async () => { await page.keyboard.press('s'); await expect.poll(() => aside(page)).toHaveLength(2); };
	const drop = (file: object) => page.evaluate(text => {
		const dataTransfer = new DataTransfer();
		dataTransfer.items.add(new File([text], 'otro.dior'));
		document.body.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
	}, JSON.stringify(file));
	await turnOn();
	await app.button('Cine').click();
	await expect.poll(() => aside(page)).toEqual([]);
	await app.button('Dibujar').click();
	await expect.poll(() => seen(app)).toEqual([0, 1, 2]);

	await turnOn();
	await app.button('Mover').click();
	await app.options();
	await page.locator('[data-option=allLayers]').click();
	await expect.poll(() => aside(page)).toEqual([]);
	await expect(page.locator('[data-option=allLayers]')).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('s');
	await expect(page.locator('[data-option=allLayers]')).toHaveAttribute('aria-pressed', 'false');
	expect(await aside(page)).toHaveLength(2);

	await drop({ ...FILE, projectName: 'otro' });
	await expect.poll(() => seen(app)).toEqual([0, 1, 2]);
	expect(await aside(page)).toEqual([]);
	await turnOn();
	await page.locator('[data-key=file]').click();
	await page.locator('.nu-file [data-key=animation]').click();
	await expect(app.button('Fotograma siguiente')).toBeVisible();
	await expect.poll(() => aside(page)).toEqual([]);
	await openTab(page, 1);
	await expect(solo(page)).toHaveCount(0);
	await page.keyboard.press('s');
	expect(await aside(page)).toEqual([]);
	await app.button('Modo animación').click();
	await expect.poll(() => seen(app)).toEqual([0, 1, 2]);
	expect(await aside(page)).toEqual([]);
	await turnOn();
	await app.startNew();
	await app.button('Borrar').click();
	await app.onLayer(1, 1);
	await app.button('Añadir capa').click();
	await app.onLayer(2, 2);
	expect(await aside(page)).toEqual([]);
});

/** All that the browser keeps of the drawings, with when it was written, from a page without the app. */
const kept = async (context: BrowserContext) => {
	const page = await context.newPage();
	await page.goto('/favicon.png');
	const all = await page.evaluate(() => new Promise<string>((resolve, reject) => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => { const store = request.result.transaction('keyval').objectStore('keyval'), keys = store.getAllKeys(), values = store.getAll(); store.transaction.oncomplete = () => { request.result.close(); resolve(JSON.stringify([keys.result, values.result])); }; };
		request.onerror = () => reject(request.error);
	}));
	await page.close();
	return all;
};

test('the file, the safety copy and undo are as if it were not there', async ({ app, page, context }) => {
	await start(app);
	const before = JSON.stringify((await app.save()).shapes), undo = app.button('Deshacer');
	const file = async () => { const { meta: _, ...rest } = await app.save() as unknown as { meta: object }; return JSON.stringify(rest); };
	const whole = await file();
	// Longer than the safety copy takes to be written when there is something to keep.
	await page.waitForTimeout(6000);
	const copy = await kept(context);
	expect(copy).toContain('own 2');
	await page.keyboard.press('s');
	await expect.poll(() => aside(page)).toHaveLength(2);
	await expect(undo).toBeDisabled();
	await page.waitForTimeout(6000);
	expect(await kept(context)).toBe(copy);
	expect(await file()).toBe(whole);
	expect(whole).toContain(before);
	await page.keyboard.press('s');
	await expect(undo).toBeDisabled();
	expect(await file()).toBe(whole);
});

test('what is exported is the same with it on and off', async ({ app, page }) => {
	await start(app, { ...example, hiddenLayers: [5] });
	const radio = (name: string) => page.locator('.nu-export').getByRole('radio', { name, exact: true });
	const out = async (...choose: string[]) => {
		await app.takeTo('capture');
		for (const name of choose) await radio(name).click();
		const download = page.waitForEvent('download', { timeout: 120_000 });
		await app.write.click();
		return contentOf(await download);
	};
	const svg = async () => { await app.takeTo('svg'); const download = page.waitForEvent('download', { timeout: 120_000 }); await app.write.click(); await app.button('Continuar').click(); return contentOf(await download); };
	const all = async () => ({
		view: await out('PNG', 'Papel', 'Vista', 'Resolución de pantalla'), fine: await out('Alta calidad'), clear: await out('Transparente', 'Resolución de pantalla'), whole: await out('Dibujo completo'), svg: await svg(),
		// What is in it: the ZIP has the time it was made.
		layers: Buffer.concat(Object.entries(unzipSync(await out('Capas (ZIP)'))).flatMap(([name, data]) => [Buffer.from(name), Buffer.from(data)])),
	});
	await sheet(page, 2).click();
	const off = await all();
	await page.keyboard.press('s');
	await expect.poll(() => aside(page)).toHaveLength(example.totalLayers - 1);
	const on = await all();
	for (const key of Object.keys(off) as (keyof typeof off)[]) expect(on[key].equals(off[key]), key).toBe(true);
	expect(await aside(page)).toHaveLength(example.totalLayers - 1);
});

test('from one layer to another in a hurry, nothing of the one before is left', async ({ app, page }) => {
	await start(app, example);
	const pixels = () => app.canvas.evaluate((c: HTMLCanvasElement) => { const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height); let h = 0; for (let i = 0; i < data.length; i++) h = (h * 31 + data[i]) | 0; return h; });
	/** Once it is at rest. */
	const settled = async () => { let last = NaN; await expect.poll(async () => { const now = await pixels(), same = now === last; last = now; return same; }, { intervals: [250] }).toBe(true); return last; };
	await page.mouse.move(640, 880);
	const go = async (key: string, times: number) => { for (let i = 0; i < times; i++) await page.keyboard.press(key); };
	const whole = await settled(), calm: number[] = [], top = example.totalLayers - 1;
	await page.keyboard.press('s');
	for (let i = 0; i <= top; i++) { calm.push(await settled()); if (i < top) await go(']', 1); }
	expect(new Set(calm).size).toBeGreaterThan(top - 1);
	// Up and down without waiting, and turned off and on half way.
	for (const at of [0, 3, 1, top, 2]) {
		await go('[', top);
		await go(']', top);
		await go('s', 2);
		await go('[', top - at);
		expect(await settled(), `layer ${at + 1}`).toBe(calm[at]);
	}
	await page.keyboard.press('s');
	await go('[', 2);
	expect(await settled()).toBe(whole);
});
