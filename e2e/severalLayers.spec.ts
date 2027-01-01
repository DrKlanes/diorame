// Several layers at once in «Espacio», in the new interface (newui/layers/Several.tsx): chosen with Shift and a click, or with «Varias» where there is a
// screen to touch, and with them the one that is painted on; moved together, by any of their sheets or by the handle of the bracket, past one in their way
// and back, in one step; and the two ends of the bracket, that open and close them.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Saved = { totalLayers: number; currentLayerIndex: number; layerPositions?: number[]; layerRenderModes: Record<number, string>; shapes: { id: string; zIndex: number }[] };
const saved = async (app: App, name?: string) => (await app.save(name)) as unknown as Saved;
/** The strokes from the furthest layer to the nearest. There is one on each. */
const order = (s: Saved) => [...s.shapes].sort((a, b) => b.zIndex - a.zIndex).map(shape => shape.id);
const mark = (page: Page, n: number) => page.getByRole('slider', { name: `Capa ${n}`, exact: true });
const places = (page: Page) => page.locator('.nu-mark').evaluateAll(all => all.map(m => Number(m.getAttribute('aria-valuenow'))));
const chosen = (page: Page) => page.locator('.nu-mark').evaluateAll(all => all.flatMap((m, i) => (m.getAttribute('aria-valuetext')!.includes('elegida') ? [i + 1] : [])));
const middle = async (page: Page, n: number) => { const b = (await mark(page, n).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
const current = (page: Page) => page.locator('.nu-sheet[aria-pressed=true]').getAttribute('data-sheet');
const settled = (page: Page) => page.waitForTimeout(600);
const grip = (page: Page, end: 'front' | 'back') => page.locator(`.nu-clasp [data-end=${end}]`);

async function shift(page: Page, ...layers: number[]) {
	await page.keyboard.down('Shift');
	for (const n of layers) await page.mouse.click(...await middle(page, n));
	await page.keyboard.up('Shift');
}
/** Those and nobody else: the one that is painted on comes with the first, and is taken off again. */
async function pick(page: Page, ...layers: number[]) {
	const own = Number(await current(page)) + 1, others = layers.filter(n => n !== own);
	await shift(page, ...others, ...(layers.includes(own) ? [] : [own]));
	expect(await chosen(page)).toEqual([...new Set(layers)].filter(n => layers.filter(l => l === n).length % 2).sort());
}
const handle = (page: Page) => page.locator('.nu-grip');
/** What is seen of the handle and of the two dots, and the whole of the bracket. */
const claspNow = (page: Page) => page.evaluate(() => {
	const box = (s: string) => { const { left, right, top, bottom } = document.querySelector(s)!.getBoundingClientRect(); return { left, right, top, bottom }; };
	return { handle: box('.nu-grip path:nth-child(2)'), front: box('.nu-clasp [data-end=front] i'), back: box('.nu-clasp [data-end=back] i'), all: box('.nu-clasp'), reach: box('.nu-grip') };
});
type Clasped = Awaited<ReturnType<typeof claspNow>>;
const mid = (b: { top: number; bottom: number }) => (b.top + b.bottom) / 2;
/** In the middle of the two dots, and clear of both, also of the one under the mouse, that grows. */
function inPlace(c: Clasped) {
	expect(Math.abs(mid(c.handle) - (mid(c.front) + mid(c.back)) / 2)).toBeLessThan(.6);
	expect(c.handle.top - c.front.bottom).toBeGreaterThan(3);
	expect(c.back.top - c.handle.bottom).toBeGreaterThan(3);
}
const gripAt = async (page: Page) => { const b = (await handle(page).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
/** Where everything that can be pressed is. */
const still = (page: Page) => page.evaluate(() => [...document.querySelectorAll('.nu button')].map(b => { const { x, y, width, height } = b.getBoundingClientRect(); return [b.getAttribute('aria-label'), x, y, width, height]; }));
/** From one mark of the rail to the next, in px. */
const step = async (page: Page) => (await middle(page, 1))[1] - (await middle(page, 2))[1];
/** Pulls what is there so many px up, by way of others, and lets go. */
async function pull(page: Page, [x, y]: readonly [number, number], ...ups: number[]) {
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (const up of ups) await page.mouse.move(x, y - up, { steps: 10 });
	await page.waitForTimeout(60);
	await page.mouse.up();
	await settled(page);
}
async function sixLayers(app: App) {
	await app.page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	for (let i = 0; i < 6; i++) {
		if (i) await app.button('Añadir capa').click();
		await app.canvasInReach();
		await app.stroke([250, 180 + i * 50], [480, 180 + i * 50]);
	}
	await app.button('Espacio').click();
	await settled(app.page);
}

test('three apart from one another go past the one each has in front, and back; one step; saved and opened', async ({ app, page }) => {
	await sixLayers(app);
	const before = await saved(app, 'varias'), ids = order(before), u = await step(page);
	await pick(page, 1, 3, 5);
	expect(await chosen(page)).toEqual([1, 3, 5]);
	// The one that is painted on is the one it was.
	expect(await current(page)).toBe('5');

	// Going and coming back in the same gesture, nothing.
	await pull(page, await middle(page, 3), u * 2.5, u * 1.2, 0);
	expect(await places(page)).toEqual([0, 1, 2, 3, 4, 5]);
	expect(order(await saved(app))).toEqual(ids);

	await pull(page, await middle(page, 3), u * 1.9);
	const after = await saved(app), at = after.layerPositions!;
	expect(order(after)).toEqual([1, 0, 3, 2, 5, 4].map(i => ids[i]));
	expect([at[0], at[2], at[4]]).toEqual([1, 3, 5]);
	expect(at[3] - at[1]).toBeCloseTo(2, 3);
	expect(at[5] - at[3]).toBeCloseTo(2, 3);
	// Still chosen where they are now, and the one painted on goes with what it has.
	expect(await chosen(page)).toEqual([2, 4, 6]);
	expect(await current(page)).toBe('4');

	// One step back, with the same ones chosen, and forth.
	await page.keyboard.press('Control+z');
	const undone = await saved(app);
	expect(order(undone)).toEqual(ids);
	expect(undone.layerPositions).toBeUndefined();
	expect(await chosen(page)).toEqual([1, 3, 5]);
	// The one painted on is still the same one, and not whoever is now in its place.
	expect(await current(page)).toBe('5');
	await page.keyboard.press('Control+Shift+z');
	expect(await chosen(page)).toEqual([2, 4, 6]);
	expect(await current(page)).toBe('4');
	expect((await saved(app)).layerPositions).toEqual(at);

	await app.open();
	await app.openFile('varias.dior', after);
	const opened = await saved(app);
	expect(order(opened)).toEqual(order(after));
	expect(opened.layerPositions).toEqual(at);
	expect(app.errors).toEqual([]);
});

test('the end of the rail stops them all; Escape, a press anywhere else and a plain click let go of them', async ({ app, page }) => {
	await sixLayers(app);
	await pick(page, 5, 6);
	await pull(page, await middle(page, 5), 900);
	expect(await places(page)).toEqual([0, 1, 2, 3, 8, 9]);
	await page.keyboard.press('Escape');
	expect(await chosen(page)).toEqual([]);
	await expect(page.locator('.nu-layers')).toHaveAttribute('data-wide', 'true');

	await pick(page, 1, 2, 2, 3);
	expect(await chosen(page)).toEqual([1, 3]);
	await app.canvasInReach();
	await app.stroke([250, 560], [480, 560]);
	expect(await chosen(page)).toEqual([]);
	expect((await saved(app, 'varias')).shapes.length).toBe(7);

	await pick(page, 1, 3);
	await page.mouse.click(...await middle(page, 2));
	expect(await chosen(page)).toEqual([]);
	expect(await current(page)).toBe('1');
	// One alone, and one that is not of them, as always.
	await pick(page, 1, 3);
	const u = await step(page);
	await pull(page, await middle(page, 4), u * 2);
	expect(await chosen(page)).toEqual([]);
	expect(await places(page)).toEqual([0, 1, 2, 5, 8, 9]);
	expect(app.errors).toEqual([]);
});

test('the bracket opens and closes them in proportion, goes past no one, and each pull is a step', async ({ app, page }) => {
	await sixLayers(app);
	const u = await step(page);
	await expect(page.locator('.nu-clasp')).toHaveCount(0);
	await pick(page, 4);
	await expect(page.locator('.nu-clasp')).toHaveCount(0);
	await shift(page, 5, 6);
	const at = async (end: 'front' | 'back') => { const b = (await grip(page, end).locator('i').boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
	await pull(page, await at('front'), u * 4);
	expect(await places(page)).toEqual([0, 1, 2, 3, 6, 9]);
	// The other end: down to the one behind, and there it stops.
	await pull(page, await at('back'), -u * 3);
	const open = await places(page);
	expect(open[3]).toBe(2.1);
	expect(open[4]).toBeCloseTo((2.1 + 9) / 2, 2);
	expect(open[5]).toBe(9);
	await page.keyboard.press('Control+z');
	expect(await places(page)).toEqual([0, 1, 2, 3, 6, 9]);
	await page.keyboard.press('Control+z');
	expect(await places(page)).toEqual([0, 1, 2, 3, 4, 5]);
	// With the keyboard too: the end, and the whole of them.
	await grip(page, 'front').focus();
	for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp');
	expect(await places(page)).toEqual([0, 1, 2, 3, 4.2, 5.4]);
	await mark(page, 5).focus();
	await page.keyboard.press('Shift+ArrowUp');
	expect(await places(page)).toEqual([0, 1, 2, 3.8, 5, 6.2]);
	expect(order(await saved(app, 'varias')).length).toBe(6);
	expect(app.errors).toEqual([]);
});

test('in CINEMA the same, without touching the one that is chosen', async ({ app, page }) => {
	await sixLayers(app);
	const ids = order(await saved(app, 'varias'));
	await app.button('Cine').click();
	await settled(page);
	expect(await chosen(page)).toEqual([]);
	const u = await step(page);
	await pick(page, 2, 3);
	await pull(page, await middle(page, 2), u * 1.9);
	// The one in front has reached another; the one behind it has not yet.
	expect(order(await saved(app))).toEqual([0, 1, 3, 2, 4, 5].map(i => ids[i]));
	expect(await chosen(page)).toEqual([2, 4]);
	expect(await current(page)).toBe('5');
	await page.keyboard.press('Control+z');
	expect(order(await saved(app))).toEqual(ids);
	expect(app.errors).toEqual([]);
});

test('the layer that is painted on is the first of the group; choosing, and taking the handle, move nothing', async ({ app, page }) => {
	await sixLayers(app);
	await page.mouse.move(600, 500);
	const before = await still(page);
	await shift(page, 2, 4);
	expect(await chosen(page)).toEqual([2, 4, 6]);
	expect(await current(page)).toBe('5');
	await shift(page, 6);
	expect(await chosen(page)).toEqual([2, 4]);
	await page.keyboard.press('Escape');
	// On itself, it is left chosen.
	await shift(page, 6);
	expect(await chosen(page)).toEqual([6]);
	await page.keyboard.press('Escape');
	await mark(page, 3).focus();
	await page.keyboard.press('Shift+Enter');
	expect(await chosen(page)).toEqual([3, 6]);
	await page.mouse.move(...await gripAt(page));
	await page.mouse.down();
	await page.waitForTimeout(80);
	expect(await page.evaluate(() => getComputedStyle(document.querySelector('.nu-layers')!).cursor)).toBe('grabbing');
	expect(await still(page)).toEqual(before);
	await page.mouse.up();
	// Pressing it is not pressing anywhere else.
	expect(await chosen(page)).toEqual([3, 6]);
	expect(await current(page)).toBe('5');
	// Without a tip, however long the mouse stays.
	await page.waitForTimeout(900);
	await expect(page.locator('.nu-tip.nu-on')).toHaveCount(0);
	expect(app.errors).toEqual([]);
});

test('the handle takes them all as any of their sheets does, goes with the hand, and is one step', async ({ app, page }) => {
	await sixLayers(app);
	const ids = order(await saved(app, 'varias')), u = await step(page);
	await pick(page, 1, 3, 5);
	inPlace(await claspNow(page));
	await pull(page, await middle(page, 5), u * 1.9);
	const bySheet = await saved(app);
	await page.keyboard.press('Control+z');
	await pull(page, await gripAt(page), u * 1.9);
	const byHandle = await saved(app);
	expect(order(byHandle)).toEqual([1, 0, 3, 2, 5, 4].map(i => ids[i]));
	expect(order(byHandle)).toEqual(order(bySheet));
	expect(byHandle.layerPositions).toEqual(bySheet.layerPositions);
	expect(await chosen(page)).toEqual([2, 4, 6]);
	inPlace(await claspNow(page));
	await page.keyboard.press('Control+z');
	expect(order(await saved(app))).toEqual(ids);

	// Nobody in the way: wherever the hand goes, the handle is under it.
	await page.keyboard.press('Escape');
	await pick(page, 5, 6);
	// What was undone is still on its way.
	await settled(page);
	const [x, y] = await gripAt(page);
	await page.mouse.move(x, y + 4);
	await page.mouse.down();
	for (const up of [u * .5, u * 1.3, u * 2.4, u * 1.6]) {
		await page.mouse.move(x, y + 4 - up, { steps: 6 });
		await page.waitForTimeout(60);
		// But for what the marks of the rail hold.
		expect(Math.abs((await gripAt(page))[1] - (y - up))).toBeLessThan(.14 * u + .5);
		inPlace(await claspNow(page));
	}
	await page.mouse.up();
	await settled(page);

	// With the keyboard, as on the mark of one of them.
	const at = await places(page);
	await handle(page).focus();
	await expect(handle(page)).toHaveAttribute('aria-label', 'Mover juntas las 2 capas');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	const now = await places(page);
	expect(now[4]).toBeCloseTo(at[4] - .2, 1);
	expect(now[5] - now[4]).toBeCloseTo(at[5] - at[4], 3);
	for (const key of ['Enter', 'Backspace']) await page.keyboard.press(key);
	expect(await places(page)).toEqual(now);
	expect(await chosen(page)).toEqual([5, 6]);
	expect(app.errors).toEqual([]);
});

test('the handle covers no eye and no mark, and gives way as the bracket closes', async ({ app, page }) => {
	await sixLayers(app);
	await shift(page, 4, 5);
	const at = async (end: 'front' | 'back') => { const b = (await grip(page, end).locator('i').boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
	const u = await step(page), [x, y] = await at('front');
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (let i = 0; i <= 12; i++) { await page.mouse.move(x, y + u * 2 * i / 12); await page.waitForTimeout(30); inPlace(await claspNow(page)); }
	await page.mouse.up();
	await settled(page);
	expect(await places(page)).toEqual([0, 1, 2, 3, 3.1, 3.2]);
	const c = await claspNow(page);
	inPlace(c);
	expect(c.handle.bottom - c.handle.top).toBeCloseTo(24, 0);
	await expect(page.locator('.nu-grip circle:visible')).toHaveCount(2);
	// What is under each eye and each mark is still theirs, and the ends are theirs too.
	const under = await page.evaluate(() => {
		const of = (el: Element, x: number, y: number) => { const at = document.elementFromPoint(x, y); return at === el || el.contains(at); };
		const eyes = [...document.querySelectorAll('.nu-eye')].map(eye => { const b = eye.getBoundingClientRect(); return [.5, 2, b.width / 2].every(dx => of(eye, b.left + dx, b.top + b.height / 2)); });
		const marks = [...document.querySelectorAll('.nu-mark')].map(m => { const b = m.getBoundingClientRect(), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2; return [-6.8, 0, 6.8].every(dx => document.elementFromPoint(x + dx, y)?.matches('.nu-tower')); });
		const dots = [...document.querySelectorAll('.nu-clasp i')].map(i => { const b = i.getBoundingClientRect(); return [b.top + .5, b.bottom - .5].every(y => of(i.parentElement!, (b.left + b.right) / 2, y)); });
		return [...eyes, ...marks, ...dots];
	});
	expect(under).toEqual(under.map(() => true));
	expect(app.errors).toEqual([]);
});

test.describe('with a screen to touch', () => {
	test.use({ hasTouch: true, viewport: { width: 820, height: 1180 } });
	test('«Varias» chooses with the finger, and the buttons beside it do not move', async ({ app, page }) => {
		await sixLayers(app);
		const key = page.locator('[data-key=several]'), keys = async () => Promise.all(['[data-key=several]', '.nu-crown > span', '.nu-crown [data-key=pin]', '.nu-crown [data-key=up]'].map(async s => { const b = (await page.locator(s).boundingBox())!; return [Math.round(b.x), Math.round(b.y)]; }));
		const before = await keys(), tap = async (n: number) => { await page.touchscreen.tap(...await middle(page, n)); await page.waitForTimeout(80); };
		await expect(key).toBeVisible();
		await key.tap();
		await expect(key).toHaveAttribute('aria-pressed', 'true');
		// With the one that is painted on already in it.
		expect(await chosen(page)).toEqual([6]);
		for (const n of [2, 4, 5]) await tap(n);
		expect(await chosen(page)).toEqual([2, 4, 5, 6]);
		await tap(6);
		expect(await chosen(page)).toEqual([2, 4, 5]);
		// All of them off, and nobody comes back by itself.
		for (const n of [2, 4, 5]) await tap(n);
		expect(await chosen(page)).toEqual([]);
		for (const n of [2, 4, 5]) await tap(n);
		expect(await chosen(page)).toEqual([2, 4, 5]);
		expect(await current(page)).toBe('5');
		expect(await keys()).toEqual(before);
		const u = await step(page), cdp = await page.context().newCDPSession(page), [x, y] = await middle(page, 4);
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', up = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y - up, radiusX: 12, radiusY: 12 }] });
		await touch('touchStart');
		for (let i = 1; i <= 10; i++) { await touch('touchMove', u * 1.9 * i / 10); await page.waitForTimeout(16); }
		await touch('touchEnd');
		await settled(page);
		expect(await chosen(page)).toEqual([3, 4, 6]);
		// Undo is not anywhere else: it goes on choosing.
		await app.button('Deshacer').tap();
		expect(await chosen(page)).toEqual([2, 4, 5]);
		expect(await current(page)).toBe('5');
		// By the handle, the same.
		await settled(page);
		const [gx, gy] = await gripAt(page), drag = (type: 'touchStart' | 'touchMove' | 'touchEnd', up = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: gx, y: gy - up, radiusX: 12, radiusY: 12 }] });
		await drag('touchStart');
		for (let i = 1; i <= 10; i++) { await drag('touchMove', u * 1.9 * i / 10); await page.waitForTimeout(16); }
		await drag('touchEnd');
		await settled(page);
		expect(await chosen(page)).toEqual([3, 4, 6]);
		inPlace(await claspNow(page));
		await app.button('Deshacer').tap();
		expect(await chosen(page)).toEqual([2, 4, 5]);
		await expect(key).toHaveAttribute('aria-pressed', 'true');
		expect(await keys()).toEqual(before);
		await key.tap();
		expect(await chosen(page)).toEqual([]);
		await expect(key).toHaveAttribute('aria-pressed', 'false');
		expect(app.errors).toEqual([]);
	});
});
