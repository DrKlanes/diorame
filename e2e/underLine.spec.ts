// «Bajo la línea», in the new interface: what one paints is clipped to what there is and lies under the lines of the Pincel, already while it is
// drawn. Where it goes in the order, for any layer: tests/underLine.test.ts.
import type { Page } from '@playwright/test';
import { test, expect, atRelease, contentOf, type App } from './app';

// Without «Formas al mantener»: on a slow machine, what is drawn here stops long enough to become another shape, with one more step to undo.
test.beforeEach(({ page }) => page.addInitScript(() => { localStorage.setItem('diorame-interfaz', 'nueva'); localStorage.setItem('diorame-quickshape-enabled', 'false'); }));

const GREEN = '#6FD452', RED = '#e73d3d';
type Point = [x: number, y: number];
type Saved = { shapes: { id: string; color: string; originalPoints?: unknown[]; isEraser?: boolean; isDrawInside?: boolean; group?: string[] }[] };
const option = (app: App, id: string) => app.page.locator(`[data-option=${id}]`);
async function options(app: App) {
	await app.page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(app.page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
}
async function press(app: App, id: string) {
	await options(app);
	await option(app, id).click();
}
async function pull(page: Page, points: Point[], lift = true) {
	await page.mouse.move(...points[0]);
	await page.mouse.down();
	for (const p of points.slice(1)) await page.mouse.move(...p, { steps: 8 });
	if (lift) await page.mouse.up();
}
const box = (left: number, top: number, right: number, bottom: number): Point[] => [[left, top], [right, top], [right, bottom], [left, bottom], [left, top + 5]];
const saved = async (app: App, name?: string) => (await app.save(name)) as unknown as Saved;
/** What is at each of these points of the screen: the fill, the line, the new ink or the paper. */
async function seen(page: Page, ...at: Point[]) {
	const shot = (await page.screenshot()).toString('base64');
	return page.evaluate(async ([shot, at]) => {
		const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob()), c = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
		c.drawImage(image, 0, 0);
		return (at as [number, number][]).map(([x, y]) => {
			const [r, g, b] = c.getImageData(x, y, 1, 1).data;
			return r < 60 && g < 60 && b < 60 ? 'new' : r > 200 && g > 200 ? 'paper' : g > r ? 'fill' : 'line';
		}).join(' ');
	}, [shot, at] as const);
}
/** Draws it, paints the fills green and the lines red, and opens it again: black is then what comes after. */
async function scene(app: App, draw: () => Promise<void>, change = (s: Saved['shapes'][number]) => s) {
	await app.startDrawing();
	await draw();
	const file = await saved(app, 'linea');
	await app.open();
	await app.openFile('linea.dior', { ...file, shapes: file.shapes.map(s => change({ ...s, color: s.originalPoints ? RED : GREEN })) });
	await app.canvasInReach();
}
const FILL = box(420, 200, 780, 500);
const cross = async (app: App) => {
	await app.button('Pincel').click();
	await app.stroke([380, 300], [840, 300]);
	await app.stroke([600, 160], [600, 540]);
};
const fill = async (app: App, points = FILL) => { await app.button('Blob').click(); await pull(app.page, points); };
/** On the line, off it, over the fill alone, and out of it. */
const SPOTS: Point[] = [[600, 260], [700, 300], [540, 260], [810, 340], [450, 450]], PAINT = box(500, 230, 850, 370);
const kinds = (s: Saved) => s.shapes.map(x => (x.isEraser ? 'hole' : x.originalPoints ? 'line' : x.color === GREEN ? 'fill' : 'new') + (x.group ? '*' : '')).join(' ');

test('over the fill and under the line, already while it is drawn, and one undo takes it', async ({ app, page }) => {
	await scene(app, async () => { await fill(app); await cross(app); });
	for (const hand of ['Blob', 'Pincel']) {
		await app.button(hand).click();
		if (await option(app, 'under').getAttribute('aria-pressed') !== 'true') await press(app, 'under');
		const points: Point[] = hand === 'Blob' ? PAINT : [[450, 260], [760, 260], [850, 260]], spots = hand === 'Blob' ? SPOTS : [[600, 260], [540, 260], [820, 260]] as Point[];
		const now = hand === 'Blob' ? 'line line new paper fill' : 'line new paper';
		await page.waitForTimeout(400);
		const release = await atRelease(page);
		await pull(page, points, false);
		await expect.poll(() => seen(page, ...spots)).toBe(now);
		await page.mouse.up();
		const live = await release();
		await expect.poll(() => seen(page, ...spots)).toBe(now);
		// Nothing jumps when it is let go.
		expect(await app.canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL()) === live).toBe(true);
		expect((await saved(app)).shapes.map(s => !!s.isDrawInside)).toEqual([false, true, false, false]);
		await page.keyboard.press('Control+z');
		expect((await saved(app)).shapes).toHaveLength(3);
	}
	expect(app.errors).toEqual([]);
});

test('a fill made with Detrás, drawn after the line; the file and the SVG say the same', async ({ app, page }) => {
	await scene(app, async () => { await cross(app); await app.button('Blob').click(); await press(app, 'behind'); await pull(page, FILL); });
	await app.button('Blob').click();
	await press(app, 'under');
	await pull(page, PAINT);
	await expect.poll(() => seen(page, ...SPOTS)).toBe('line line new paper fill');
	const file = await saved(app);
	expect(kinds(file)).toBe('fill new line line');
	const download = page.waitForEvent('download');
	await page.keyboard.press('Control+e');
	const svg = (await contentOf(await download)).toString('utf8'), where = (color: string) => svg.toLowerCase().indexOf(color.toLowerCase());
	expect(where(GREEN)).toBeGreaterThan(0);
	expect(where('#000000')).toBeGreaterThan(where(GREEN));
	expect(where(RED)).toBeGreaterThan(where('#000000'));
	await app.open();
	await app.openFile('otra.dior', file);
	await expect.poll(() => seen(page, ...SPOTS)).toBe('line line new paper fill');
});

test('with something erased before the fill of Detrás, nothing that was painted changes', async ({ app, page }) => {
	const hole: Point = [600, 300];
	await scene(app, async () => {
		await cross(app);
		await app.button('Borrador').click();
		await options(app);
		for (let i = 0; i < 3 && await option(app, 'way').getAttribute('aria-label') !== 'Cómo borra: Mancha'; i++) await option(app, 'way').click();
		await pull(page, box(560, 260, 640, 340));
		await app.button('Blob').click();
		await press(app, 'behind');
		await pull(page, FILL);
	});
	expect(await seen(page, hole, [600, 220], [700, 300])).toBe('fill line line');
	await app.button('Blob').click();
	await press(app, 'under');
	await pull(page, PAINT);
	// What was erased from the line stays erased, and the new ink fills it.
	await expect.poll(() => seen(page, hole, [600, 245], [700, 300], [600, 520], [450, 450])).toBe('new line line line fill');
	expect(kinds(await saved(app))).toBe('fill new line* line* hole*');
	await page.keyboard.press('Control+z');
	await expect.poll(() => seen(page, hole, [600, 220], [700, 300])).toBe('fill line line');
});

test('two characters: with the symmetry, each half goes to its own, and a merged layer stays whole', async ({ app, page }) => {
	const middle = page.viewportSize()!.width / 2, other = (x: number) => 2 * middle - x;
	await scene(app, async () => {
		for (const side of [(x: number) => x, other]) {
			await fill(app, box(side(330), 180, side(560), 480));
			await app.button('Pincel').click();
			await app.stroke([side(440), 150], [side(440), 520]);
		}
	}, s => ({ ...s, group: ['g1'] }));
	await app.button('Blob').click();
	await press(app, 'symmetry');
	await press(app, 'under');
	const spots: Point[] = [[440, 300], [400, 300], [other(440), 300], [other(400), 300], [360, 440], [other(360), 440]];
	await pull(page, box(380, 240, 600, 360), false);
	await expect.poll(() => seen(page, ...spots)).toBe('line new line new fill fill');
	await page.mouse.up();
	await expect.poll(() => seen(page, ...spots)).toBe('line new line new fill fill');
	const file = await saved(app);
	expect(kinds(file)).toBe('fill* new* line* fill* new* line*');
	expect(new Set(file.shapes.map(s => s.group!.join())).size).toBe(1);
});

test('it is off while the layer has nothing of the Pincel, and Dentro, Detrás and it put each other out', async ({ app, page }) => {
	await app.startDrawing();
	await fill(app);
	await options(app);
	const on = async () => { const all: string[] = []; for (const id of ['inside', 'behind', 'under']) if (await option(app, id).getAttribute('aria-pressed') === 'true') all.push(id); return all.join(); };
	await expect(option(app, 'under')).toHaveAttribute('aria-label', /^Bajo la línea/);
	await expect(option(app, 'under')).toBeDisabled();
	await cross(app);
	for (const hand of ['Blob', 'Pincel']) {
		await app.button(hand).click();
		await options(app);
		await page.waitForTimeout(600);
		const places = () => page.locator('[data-option]').evaluateAll(all => all.map(el => { const { x, y } = el.getBoundingClientRect(); return [Math.round(x), Math.round(y)].join(); }));
		const before = await places();
		for (const id of ['under', 'inside', 'under', 'behind', 'under', 'under']) {
			const was = await on();
			await option(app, id).click();
			await expect.poll(on).toBe(was === id ? '' : id);
			expect(await places()).toEqual(before);
		}
	}
	// Without its lines, it goes out by itself.
	await option(app, 'under').click();
	await page.keyboard.press('Control+z');
	await page.keyboard.press('Control+z');
	await expect(option(app, 'under')).toBeDisabled();
	expect(await on()).toBe('');
});
