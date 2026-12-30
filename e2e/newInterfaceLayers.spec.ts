// The layers of the new interface: duplicate, merge, order and delete, from over the strip and from the options of a layer.
import type { Page } from '@playwright/test';
import { BASE_DEPTH_STEP } from '../src/constants/layers';
import { test, expect } from './app';

const layerOf = (s: { zIndex: number }) => Math.round(Math.abs(s.zIndex) / BASE_DEPTH_STEP);

/** The sheets with nothing painted on them, from the lowest one up, right after pressing: in the very next frame. */
const blankAfter = (page: Page, press: string) => page.evaluate(async selector => {
	document.querySelector<HTMLButtonElement>(selector)!.click();
	await new Promise(requestAnimationFrame);
	return [...document.querySelectorAll<HTMLCanvasElement>('.nu-sheet canvas')].flatMap((c, i) => {
		const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
		return data.some((v, k) => k % 4 === 3 && v > 40) ? [] : [i];
	});
}, press);
const UNDO = '[aria-label^="Deshacer"]', REDO = '[aria-label^="Rehacer"]';

test.beforeEach(async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.button('Pincel').click();
	for (const [i, colour] of ['Rojo', 'Azul', 'Negro'].entries()) {
		if (i) await app.button('Añadir capa').click();
		await app.button(colour).click();
		await app.canvasInReach();
		await app.stroke([300, 250 + i * 60], [600, 250 + i * 60]);
	}
	// The first one asks for the name.
	await app.save('capas');
	await page.mouse.move(400, 600);
	await expect.poll(() => page.locator('.nu-sheet canvas').evaluateAll(all => all.every(c => (c as HTMLCanvasElement).width > 1)), { timeout: 8000 }).toBe(true);
});

test('no layer looks empty, not even one frame: duplicate, merge, order and delete, with undo and redo', async ({ app, page }) => {
	const colours = async () => [...(await app.save()).shapes].sort((a, b) => layerOf(a) - layerOf(b)).map(s => `${layerOf(s)} ${(s as unknown as { color: string }).color}`);
	const before = await colours();
	const [red, blue, black] = before.map(c => c.slice(2));
	// The next one starts from whatever the last one left: also before its pictures have been painted again.
	const steps: [string, string[]][] = [
		['.nu-four [data-key=duplicate]', [...before, `3 ${black}`]],
		['.nu-four [data-key=merge]', before.concat(`2 ${black}`)],
		['.nu-tab [data-key=down]', [`0 ${red}`, `1 ${black}`, `1 ${black}`, `2 ${blue}`]],
		['.nu-tab [data-key=delete]', [`0 ${red}`, `1 ${blue}`]],
	];
	for (const [press, after] of steps) {
		expect(await blankAfter(page, press), press).toEqual([]);
		expect(await colours(), press).toEqual(after);
	}
	for (const { after } of [...steps.slice(0, -1).map(([, after]) => ({ after })).reverse(), { after: before }]) {
		expect(await blankAfter(page, UNDO)).toEqual([]);
		expect(await colours()).toEqual(after);
	}
	for (const [press, after] of steps) {
		expect(await blankAfter(page, REDO), press).toEqual([]);
		expect(await colours(), press).toEqual(after);
	}
});

test('the options of a layer: opened by pressing the chosen one, they stay under the hand while it goes up, and drawing closes them without losing the stroke', async ({ app, page }) => {
	const tab = page.locator('.nu-tab'), sheet = (n: number) => page.getByRole('button', { name: `Ir a capa ${n}`, exact: true });
	const isOpen = (is: boolean) => is ? expect(tab).toHaveAttribute('data-open', 'true') : expect(tab).not.toHaveAttribute('data-open');
	const middle = async (n: number) => { const b = (await sheet(n).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
	await page.mouse.move(...await middle(2));
	await page.waitForTimeout(500);

	await sheet(2).click();
	await isOpen(false);
	await sheet(2).click();
	await isOpen(true);
	await page.waitForTimeout(400);
	const at = (await tab.boundingBox())!;
	await tab.getByRole('button', { name: 'Subir capa' }).click();
	await page.waitForTimeout(500);
	await isOpen(true);
	await expect(sheet(3)).toHaveAttribute('aria-pressed', 'true');
	expect((await tab.boundingBox())!).toEqual(at);
	await expect(tab.getByRole('button', { name: 'Subir capa' })).toBeDisabled();
	// The eye hides that layer, which stays in the strip, and says what it would do now.
	await tab.getByRole('button', { name: 'Ocultar capa' }).click();
	await expect(tab.getByRole('button', { name: 'Mostrar capa' })).toBeVisible();
	expect((await app.save()).hiddenLayers).toEqual([2]);
	await isOpen(true);
	await tab.getByRole('button', { name: 'Mostrar capa' }).click();
	await expect(tab.getByRole('button', { name: 'Ocultar capa' })).toBeVisible();
	expect((await app.save()).hiddenLayers).toEqual([]);
	await sheet(3).click();
	await isOpen(false);

	// Dragging never opens them, not even the chosen one.
	const [x, y] = await middle(3);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(...await middle(1), { steps: 10 });
	await page.mouse.up();
	await isOpen(false);
	await expect(sheet(1)).toHaveAttribute('aria-pressed', 'true');

	await page.waitForTimeout(500);
	await sheet(1).focus();
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await isOpen(true);
	await expect(tab.getByRole('button', { name: 'Subir capa' })).toBeFocused();
	await page.keyboard.press('Escape');
	await isOpen(false);
	await expect(sheet(1)).toBeFocused();

	await sheet(1).click();
	await isOpen(true);
	const had = (await app.save()).shapes.length;
	await app.stroke([300, 500], [600, 540]);
	await isOpen(false);
	expect((await app.save()).shapes).toHaveLength(had + 1);
});

test('the options of a layer with the finger and with the Pencil, and the first stroke after them', async ({ app, page }) => {
	const cdp = await page.context().newCDPSession(page);
	const tab = page.locator('.nu-tab');
	const chosen = async () => { const b = (await page.locator('.nu-sheet[aria-pressed=true]').boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
	const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0, r = 15) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, radiusX: r, radiusY: r }] });
	const pen = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x: number, y: number) =>
		cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: .5 });

	const [x, y] = await chosen();
	// A palm on it opens nothing.
	await touch('touchStart', x, y, 60);
	await page.waitForTimeout(100);
	await touch('touchEnd');
	await expect(tab).not.toHaveAttribute('data-open');
	await touch('touchStart', x, y);
	await page.waitForTimeout(100);
	await touch('touchEnd');
	await expect(tab).toHaveAttribute('data-open', 'true');
	await touch('touchStart', 300, 500);
	for (let i = 1; i <= 12; i++) await touch('touchMove', 300 + i * 25, 500 + i * 3);
	await touch('touchEnd');
	await expect(tab).not.toHaveAttribute('data-open');
	expect((await app.save()).shapes).toHaveLength(4);

	await app.canvasInReach();
	await page.waitForTimeout(800);
	const p = await chosen();
	await pen('mousePressed', ...p);
	await pen('mouseReleased', ...p);
	await expect(tab).toHaveAttribute('data-open', 'true');
	await pen('mousePressed', 300, 560);
	for (let i = 1; i <= 12; i++) await pen('mouseMoved', 300 + i * 25, 560 + i * 3);
	await pen('mouseReleased', 600, 596);
	await expect(tab).not.toHaveAttribute('data-open');
	expect((await app.save()).shapes).toHaveLength(5);
});
