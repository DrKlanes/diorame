// The Eraser that takes elements whole, in the new interface: what goes is what one sees under the hand, only from the layer in hand, and all
// that falls in one gesture is one step.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

type Saved = { id: string; isEraser?: boolean; originalPoints?: unknown[]; points: { x: number; y: number }[] };
type Point = [x: number, y: number];
const option = (app: App, id: string) => app.page.locator(`[data-option=${id}]`);
async function options(app: App) {
	await app.page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(app.page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
}
/** The Eraser, in the way that says so. */
async function eraseBy(app: App, way: 'Mancha' | 'Trazo' | 'Elemento') {
	await app.button('Borrador').click();
	await options(app);
	for (let i = 0; i < 3 && await option(app, 'way').getAttribute('aria-label') !== `Cómo borra: ${way}`; i++) await option(app, 'way').click();
	await expect(option(app, 'way')).toHaveAttribute('aria-label', `Cómo borra: ${way}`);
}
const shapesOf = async (app: App, name?: string) => (await app.save(name)).shapes as unknown as Saved[];
/** Thin lines of the Pincel, each one from one point to another. */
async function lines(app: App, ...all: [Point, Point][]) {
	await app.button('Pincel').click();
	for (const [from, to] of all) await app.stroke(from, to);
}
async function blob(app: App, left: number, top: number, right: number, bottom: number) {
	const { mouse } = app.page;
	await app.button('Blob').click();
	await mouse.move(left, top);
	await mouse.down();
	for (const [x, y] of [[right, top], [right, bottom], [left, bottom], [left, top + 5]]) await mouse.move(x, y, { steps: 10 });
	await mouse.up();
}
const undo = (page: Page) => page.keyboard.press('Control+z');

test('a line that crosses others goes alone, and comes back with one undo', async ({ app, page }) => {
	await app.startDrawing();
	await lines(app, [[400, 250], [900, 250]], [[400, 350], [900, 350]], [[400, 450], [900, 450]], [[650, 180], [650, 520]]);
	const before = await shapesOf(app, 'cruce');
	expect(before).toHaveLength(4);
	await eraseBy(app, 'Elemento');
	await page.mouse.click(650, 300);
	expect(await shapesOf(app)).toEqual(before.slice(0, 3));
	await undo(page);
	expect(await shapesOf(app)).toEqual(before);
	// Where nothing is, nothing goes and there is no step.
	await page.mouse.click(520, 300);
	await undo(page);
	expect(await shapesOf(app)).toHaveLength(3);
});

test('dragging fast it jumps none of them, and all are one step', async ({ app, page }) => {
	await app.startDrawing();
	await lines(app, ...Array.from({ length: 7 }, (_, i): [Point, Point] => [[420 + i * 70, 260], [430 + i * 70, 480]]));
	// One more, far from the way: an empty drawing is not saved.
	await app.stroke([400, 560], [900, 560]);
	const before = await shapesOf(app, 'deprisa');
	await eraseBy(app, 'Elemento');
	await page.mouse.move(380, 370);
	await page.mouse.down();
	await page.mouse.move(960, 375);   // one single move
	await page.mouse.up();
	expect(await shapesOf(app)).toEqual(before.slice(7));
	await undo(page);
	expect(await shapesOf(app)).toEqual(before);
});

test('of two on top of each other only the upper one goes, until the next touch', async ({ app, page }) => {
	await app.startDrawing();
	await lines(app, [[400, 600], [900, 600]]);
	await blob(app, 450, 250, 850, 520);
	await blob(app, 500, 300, 800, 480);
	const [line, under] = await shapesOf(app, 'apilados');
	await eraseBy(app, 'Elemento');
	await page.mouse.move(650, 390);
	await page.mouse.down();
	await page.mouse.move(650.5, 390);
	await page.mouse.move(655, 392, { steps: 4 });
	await page.mouse.up();
	expect(await shapesOf(app)).toEqual([line, under]);
	await page.mouse.click(650, 390);
	expect(await shapesOf(app)).toEqual([line]);
});

test('where an eraser went over an element there is nothing to take', async ({ app, page }) => {
	await app.startDrawing();
	await blob(app, 450, 250, 850, 520);
	await eraseBy(app, 'Mancha');
	await page.mouse.move(600, 340);
	await page.mouse.down();
	for (const [x, y] of [[700, 340], [700, 430], [600, 430], [600, 345]]) await page.mouse.move(x, y, { steps: 10 });
	await page.mouse.up();
	const before = await shapesOf(app, 'hueco');
	expect(before.map(s => !!s.isEraser)).toEqual([false, true]);
	await eraseBy(app, 'Elemento');
	await page.mouse.click(650, 385);
	expect(await shapesOf(app)).toEqual(before);
	await page.mouse.click(500, 385);
	expect(await shapesOf(app)).toEqual([before[1]]);
});

test('with the symmetry on, the other half goes too', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await options(app);
	await option(app, 'symmetry').click();
	await app.stroke([420, 250], [560, 420]);
	await app.stroke([440, 480], [560, 500]);
	const before = await shapesOf(app, 'espejo');
	expect(before).toHaveLength(4);
	await eraseBy(app, 'Elemento');
	await expect(option(app, 'symmetry')).toHaveAttribute('aria-pressed', 'true');
	await page.mouse.click(490, 335);
	expect(await shapesOf(app)).toEqual(before.slice(2));
	await undo(page);
	await options(app);
	await option(app, 'symmetry').click();
	await page.mouse.click(490, 335);
	expect(await shapesOf(app)).toEqual(before.slice(1));
});

test('only from the layer in hand, and a second finger gives everything back', async ({ app, page }) => {
	await app.startDrawing();
	await lines(app, [[400, 300], [900, 300]]);
	await page.locator('.nu-layers [data-key=add]').click();
	const cdp = await page.context().newCDPSession(page);
	type Finger = { x: number; y: number; id: number };
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Finger[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
	await lines(app, [[500, 220], [500, 480]], [[600, 220], [600, 480]], [[700, 220], [700, 480]]);
	const before = await shapesOf(app, 'dedos');
	await eraseBy(app, 'Elemento');
	await touch('touchStart', [{ x: 460, y: 400, id: 1 }]);
	for (let x = 480; x <= 640; x += 20) await touch('touchMove', [{ x, y: 400, id: 1 }]);
	await page.waitForTimeout(100);
	await touch('touchStart', [{ x: 640, y: 400, id: 1 }, { x: 760, y: 420, id: 2 }]);
	await page.waitForTimeout(400);
	await touch('touchEnd', []);
	await page.waitForTimeout(500);
	expect(await shapesOf(app)).toEqual(before);
	// One sees the line of the other layer, and it is not for this one.
	await page.mouse.click(850, 300);
	expect(await shapesOf(app)).toEqual(before);
	// A tap of one finger, a little beside the line.
	await touch('touchStart', [{ x: 707, y: 400, id: 1 }]);
	await page.waitForTimeout(60);
	await touch('touchEnd', []);
	await expect.poll(async () => (await shapesOf(app)).length).toBe(before.length - 1);
});

// An iPad closes the app in the background without a word: what is recovered is what was kept as it went.
test('the app closed in the background with the hand down keeps what had not been let go', async ({ app, page }) => {
	await app.startDrawing();
	await lines(app, [[500, 220], [500, 480]], [[600, 220], [600, 480]], [[700, 220], [700, 480]]);
	await eraseBy(app, 'Elemento');
	await page.mouse.move(460, 400);
	await page.mouse.down();
	await page.mouse.move(640, 400, { steps: 8 });
	await page.evaluate(() => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
		document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
	});
	await page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	expect(await shapesOf(app, 'de fondo')).toHaveLength(3);
});

test('in a merged layer each stroke is still its own, and a text goes whole', async ({ app, page }) => {
	await app.startDrawing();
	await lines(app, [[400, 260], [900, 260]], [[400, 330], [900, 330]]);
	await app.button('Añadir capa').click();
	await lines(app, [[400, 400], [900, 400]], [[400, 470], [900, 470]]);
	await eraseBy(app, 'Mancha');
	await page.mouse.move(700, 380);
	await page.mouse.down();
	for (const [x, y] of [[800, 380], [800, 490], [700, 490], [700, 385]]) await page.mouse.move(x, y, { steps: 10 });
	await page.mouse.up();
	await page.locator('.nu-four [data-key=merge]').click();
	await app.button('Texto').click();
	await page.mouse.click(430, 580);
	await page.keyboard.type('Uno');
	await app.button('Listo').click();
	const before = await shapesOf(app, 'acoplada'), [a, b, , d, hole, text] = before;
	expect(before.map(s => !!s.isEraser)).toEqual([false, false, false, false, true, false]);
	expect(new Set(before.map(s => (s as unknown as { zIndex: number }).zIndex)).size).toBe(1);
	await eraseBy(app, 'Elemento');
	await page.mouse.click(750, 400);   // erased there
	expect(await shapesOf(app)).toEqual(before);
	await page.mouse.click(600, 400);
	expect(await shapesOf(app)).toEqual([a, b, d, hole, text]);
	await page.mouse.click(750, 330);
	expect(await shapesOf(app)).toEqual([a, d, hole, text]);
	const [at] = text.points, box = (await app.canvas.boundingBox())!;
	// Somewhere in the letters: a small sweep over them.
	await app.stroke([box.x + box.width / 2 + at.x - 10, box.y + box.height / 2 + at.y], [box.x + box.width / 2 + at.x + 60, box.y + box.height / 2 + at.y]);
	expect(await shapesOf(app)).toEqual([a, d, hole]);
	await undo(page);
	expect(await shapesOf(app)).toEqual([a, d, hole, text]);
});

test('its button stays where it is in the three ways, and the one beside it too; what would fall pales before the touch', async ({ app, page }) => {
	await app.startDrawing();
	await lines(app, [[400, 300], [900, 300]]);
	await eraseBy(app, 'Mancha');
	await page.waitForTimeout(700);
	const where = async () => [await option(app, 'way').boundingBox(), await option(app, 'symmetry').boundingBox()], first = await where();
	for (const way of ['Trazo', 'Elemento', 'Mancha']) {
		await option(app, 'way').click();
		await expect(option(app, 'way')).toHaveAttribute('aria-label', `Cómo borra: ${way}`);
		await page.waitForTimeout(700);
		expect(await where()).toEqual(first);
		for (const id of ['line', 'size']) await expect(option(app, id)).toHaveCount(way === 'Trazo' ? 1 : 0);
		for (const id of ['smooth', 'shapes']) await expect(option(app, id)).toHaveCount(way === 'Elemento' ? 0 : 1);
	}
	await eraseBy(app, 'Elemento');
	const mark = page.locator('.nu-going'), wide = () => mark.evaluate((c: HTMLCanvasElement) => c.width);
	await page.mouse.move(600, 420);
	expect(await wide()).toBe(0);
	await page.mouse.move(600, 301);
	await expect.poll(wide).toBeGreaterThan(450);
	await page.mouse.move(600, 420);
	await expect.poll(wide).toBe(0);
});
