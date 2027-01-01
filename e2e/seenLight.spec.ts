// The light of what is painted with Dentro, in the new interface: with a gradient over each shape, measured on what is seen of it
// (canvas/seenLight.ts). Only in new shapes: the ones a drawing has are lit as always.
import type { Page } from '@playwright/test';
import { atRelease, test, expect, type App } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => { localStorage.setItem('diorame-interfaz', 'nueva'); localStorage.setItem('diorame-quickshape-enabled', 'false'); }));

type Point = [x: number, y: number];
type Saved = { shapes: { id: string; zIndex: number; seenLight?: true; isDrawInside?: boolean; group?: string[] }[]; layerRenderModes: Record<number, string>; layerGradParams: Record<number, object>; totalLayers: number };
const saved = async (app: App, name?: string) => (await app.save(name)) as unknown as Saved;
const LINE = { angle: 20, intensity: 0.9, gradType: 'solid' }, BALL = { ...LINE, radial: true, lightX: -0.5, lightY: -0.5 };
const ring = (x: number, y: number, r: number): Point[] => Array.from({ length: 41 }, (_, i) => [x + r * Math.cos(i * Math.PI / 20), y + r * Math.sin(i * Math.PI / 20)]);

const copyOf = (app: App) => app.canvas.evaluate((c: HTMLCanvasElement) => { const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; s.getContext('2d')!.drawImage(c, 0, 0); return s.toDataURL(); });
/** The pixels that differ by more than `most` levels, and the widest difference. */
const apart = (page: Page, a: string, b: string, most: number) => page.evaluate(async ([urls, most]) => {
	const [p, q] = await Promise.all(urls.map(async url => {
		const image = await createImageBitmap(await (await fetch(url)).blob()), g = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
		g.drawImage(image, 0, 0);
		return g.getImageData(0, 0, image.width, image.height).data;
	}));
	let n = 0;
	for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > most) n++;
	return n;
}, [[a, b], most] as const);
/** How light the ink is at each point: the sum of its three colours. */
const lightAt = async (app: App, ...at: Point[]) => app.canvas.evaluate((c: HTMLCanvasElement, at) => {
	const box = c.getBoundingClientRect(), k = c.width / box.width, g = document.createElement('canvas').getContext('2d')!;
	g.canvas.width = c.width; g.canvas.height = c.height;
	g.drawImage(c, 0, 0);
	return at.map(([x, y]) => { const [r, gr, b] = g.getImageData((x - box.left) * k, (y - box.top) * k, 1, 1).data; return r + gr + b; });
}, at);
const still = (page: Page) => page.waitForTimeout(400);

const option = (app: App, id: string) => app.page.locator(`[data-option=${id}]`);
async function turnOn(app: App, tool: string, id: 'inside' | 'under') {
	await app.button(tool).click();
	if (await option(app, id).getAttribute('aria-pressed') === 'true') return;
	await app.page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(app.page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
	await option(app, id).click();
	await app.page.mouse.move(300, 120);
	await app.canvasInReach();
}
async function pull(page: Page, points: Point[]) {
	await page.mouse.move(...points[0]);
	await page.mouse.down();
	for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 3 });
}
/** A disc in a layer with a gradient, opened from a file. */
async function scene(app: App, grad: object, more?: () => Promise<void>) {
	await app.startDrawing();
	await app.button('Blob').click();
	await pull(app.page, ring(600, 400, 150));
	await app.page.mouse.up();
	await more?.();
	const file = await saved(app, 'luz');
	await open(app, file, grad);
}
async function open(app: App, file: Saved, grad: object) {
	await app.open();
	await app.openFile('luz.dior', { ...file, layerRenderModes: { 0: 'grad' }, layerGradParams: { 0: grad } });
	await app.canvasInReach();
}

for (const [name, grad] of [['along a line', LINE], ['from a point', BALL], ['a fade', { ...BALL, gradType: 'fade' }]] as const) test(`${name}: lit on what is seen of it, already while it is drawn, and nothing jumps when it is let go`, async ({ app, page }) => {
	await scene(app, grad);
	// Most of each one is outside: the disc goes from 450 to 750 and from 250 to 550.
	const strokes: [string, Point[]][] = [
		['Blob', [[640, 300], [1150, 180], [1180, 760], [520, 780], [640, 302]]],
		['Pincel', [[560, 420], [700, 440], [900, 300], [1100, 700], [640, 470]]],
		['Pincel', Array.from({ length: 160 }, (_, i): Point => [660 + i * 2 + 90 * Math.cos(i / 4), 380 + 90 * Math.sin(i / 4)])],
	];
	// In another ink: of the same one, nothing would be seen over a fade.
	await app.button('Rojo').click();
	for (const [tool, points] of strokes) {
		await turnOn(app, tool, 'inside');
		await still(page);
		const before = await copyOf(app), release = await atRelease(page);
		await pull(page, points);
		await page.waitForTimeout(100);
		await page.mouse.up();
		await still(page);
		const live = await release(), left = await copyOf(app);
		expect(await apart(page, before, left, 10), tool).toBeGreaterThan(800);
		expect(await apart(page, live, left, 6), tool).toBeLessThan(40);
	}
	const file = await saved(app), inside = file.shapes.filter(s => s.isDrawInside);
	expect(inside.map(s => s.seenLight)).toEqual([true, true, true]);
	// The same drawing opens the same, and without the mark it is lit as a whole, as before.
	const left = await copyOf(app);
	await open(app, file, grad);
	await still(page);
	expect(await apart(page, await copyOf(app), left, 2)).toBe(0);
	await open(app, { ...file, shapes: file.shapes.map(({ seenLight: _, ...s }) => s) }, grad);
	await still(page);
	expect(await apart(page, await copyOf(app), left, 10)).toBeGreaterThan(3000);
	expect(app.errors).toEqual([]);
});

test('the light is within what is seen; it goes with the layer, and a later hole does not move it', async ({ app, page }) => {
	await scene(app, BALL);
	await turnOn(app, 'Blob', 'inside');
	await pull(page, [[600, 200], [1300, 200], [1300, 800], [600, 800], [600, 203]]);
	await page.mouse.up();
	await still(page);
	// Half of the disc: its middle is at (675, 400), and the light up and to the left of it.
	const SPOTS: Point[] = [[630, 330], [730, 470]], [shine, shade] = await lightAt(app, ...SPOTS);
	expect(shine).toBeGreaterThan(shade + 60);

	// A hole made later takes ink and nothing else.
	const before = await copyOf(app);
	await app.button('Borrador').click();
	await pull(page, ring(660, 500, 30));
	await page.mouse.up();
	await page.mouse.move(300, 120);
	await still(page);
	const holed = await lightAt(app, ...SPOTS);
	expect(holed).toEqual([shine, shade]);
	await page.keyboard.press('Control+z');
	await still(page);
	expect(await apart(page, await copyOf(app), before, 2)).toBe(0);

	// The layer moved: the same light, in the new place, while it goes and once it is there.
	await app.button('Mover').click();
	await page.mouse.move(600, 400);
	const release = await atRelease(page);
	await page.mouse.down();
	await page.mouse.move(700, 440, { steps: 10 });
	await page.waitForTimeout(100);
	await page.mouse.up();
	await still(page);
	const there = await lightAt(app, ...SPOTS.map(([x, y]): Point => [x + 100, y + 40]));
	expect(Math.abs(there[0] - shine)).toBeLessThan(8);
	expect(Math.abs(there[1] - shade)).toBeLessThan(8);
	await release();
	expect(app.errors).toEqual([]);
});

test('«Bajo la línea»: lit on what is seen of it, under the line, and it does not jump', async ({ app, page }) => {
	await scene(app, BALL, async () => { await app.button('Pincel').click(); await app.stroke([420, 400], [800, 400]); });
	for (const tool of ['Blob', 'Pincel']) {
		await turnOn(app, tool, 'under');
		await still(page);
		const release = await atRelease(page);
		await pull(page, tool === 'Blob' ? [[640, 300], [1150, 280], [1180, 560], [640, 520], [640, 302]] : [[520, 440], [620, 470], [900, 470], [1100, 600]]);
		await page.waitForTimeout(100);
		await page.mouse.up();
		await still(page);
		expect(await apart(page, await release(), await copyOf(app), 6), tool).toBeLessThan(40);
	}
	const { shapes } = await saved(app);
	expect(shapes.filter(s => s.isDrawInside).map(s => s.seenLight)).toEqual([true, true]);
	expect(app.errors).toEqual([]);
});

test('it comes through: pasted, undone, merged onto another layer, and in today’s interface', async ({ app, page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await scene(app, BALL);
	await turnOn(app, 'Blob', 'inside');
	await pull(page, [[640, 300], [1150, 180], [1180, 760], [640, 700], [640, 302]]);
	await page.mouse.up();
	const marks = (s: Saved, layer: number) => s.shapes.filter(x => Math.round(x.zIndex / -150) === layer).map(x => !!x.seenLight);
	await page.keyboard.press('Control+c');
	await expect(page.locator('[data-sonner-toast]').filter({ hasText: 'Capa copiada' })).toBeVisible();
	await page.keyboard.press('Control+v');
	await expect.poll(async () => (await saved(app)).totalLayers).toBe(2);
	const twice = await saved(app);
	expect([marks(twice, 0), marks(twice, 1)]).toEqual([[false, true], [false, true]]);
	await page.keyboard.press('Control+z');
	await page.keyboard.press('Control+y');
	expect((await saved(app)).shapes).toEqual(twice.shapes);
	// Merged: each goes on being clipped to its own, and lit on it.
	await page.keyboard.press(']');
	await page.keyboard.press('Shift+m');
	await expect.poll(async () => (await saved(app)).totalLayers).toBe(1);
	await app.button('Blob').click();   // what Mover draws around the layer is not the same in both
	const merged = await saved(app);
	expect(merged.shapes.map(s => [!!s.seenLight, !!s.group])).toEqual([[false, false], [true, false], [false, true], [true, true]]);
	await open(app, merged, BALL);
	await still(page);
	const here = await copyOf(app);

	// Today's interface paints it the same, once its piece arrives.
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'actual'));
	await open(app, merged, BALL);
	await expect.poll(async () => await apart(page, await copyOf(app), here, 4), { timeout: 15000 }).toBe(0);
	expect(app.errors).toEqual([]);
});

test('the viewer on a phone, where there is no editor to bring the piece, lights it the same', async ({ app, page }) => {
	await scene(app, { ...LINE, angle: 0 });
	await app.button('Rojo').click();
	await turnOn(app, 'Blob', 'inside');
	await pull(page, [[600, 200], [1300, 200], [1300, 800], [600, 800], [600, 203]]);
	await page.mouse.up();
	const file = await saved(app), canvas = page.locator('canvas').first();
	await page.setViewportSize({ width: 390, height: 844 });
	/** From the lightest to the darkest red there is. */
	const reach = async (shapes: Saved['shapes']) => {
		await page.goto('/?ver');
		await page.locator('input[type=file]').setInputFiles({ name: 'luz.dior', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...file, shapes })) });
		await expect(page.getByText('Preparando el diorama…')).toHaveCount(0);
		await page.waitForTimeout(1500);
		return canvas.evaluate((c: HTMLCanvasElement) => {
			const g = new OffscreenCanvas(c.width, c.height).getContext('2d')!, reds: number[] = [];
			g.drawImage(c, 0, 0);
			const { data } = g.getImageData(0, 0, c.width, c.height);
			for (let i = 0; i < data.length; i += 4) if (data[i] > data[i + 1] + 40) reds.push(data[i] + data[i + 1] + data[i + 2]);
			reds.sort((a, b) => a - b);
			return reds.length < 500 ? 0 : reds[Math.floor(reds.length * .97)] - reds[Math.floor(reds.length * .03)];
		});
	};
	const marked = await reach(file.shapes), plain = await reach(file.shapes.map(({ seenLight: _, ...s }) => s));
	expect(plain).toBeGreaterThan(0);
	expect(marked).toBeGreaterThan(plain * 1.5);
});
