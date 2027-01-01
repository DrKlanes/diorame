// Holding G and pulling sideways on the canvas, in the new interface: the thickness, as from its button (newui/sizeKey.ts). It paints nothing.
import type { CDPSession, Page } from '@playwright/test';
import { test, expect, type App } from './app';

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

type Saved = { shapes: { id: string; brushThickness?: number; points: unknown[] }[]; currentBrushThickness: number };
const saved = async (app: App, name?: string) => (await app.save(name)) as unknown as Saved;
const thick = (s: Saved) => s.shapes.map(x => Math.round(x.brushThickness ?? 0));
const option = (app: App, id: string) => app.page.locator(`[data-option=${id}]`);
const now = async (app: App) => Number(await option(app, 'size').getAttribute('aria-valuenow'));
const trace = (page: Page) => page.locator('.nu-trace.nu-on');
const AT = [640, 400] as const;

/** G, pulled from AT. */
async function pull(page: Page, dx: number, { first = 'pointer', lift = true } = {}) {
	await page.mouse.move(...AT);
	await page.keyboard.down('g');
	await page.mouse.down();
	await page.mouse.move(AT[0] + dx, AT[1] + 30, { steps: 8 });
	if (!lift) return;
	if (first === 'key') { await page.keyboard.up('g'); await page.mouse.move(AT[0] + dx, AT[1] + 60, { steps: 3 }); await page.mouse.up(); } else { await page.mouse.up(); await page.keyboard.up('g'); }
	await page.mouse.move(300, 200);
}

test('it does what the button does, with the dot where it began, in one step, and paints nothing', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.stroke([300, 250], [520, 300]);
	await app.stroke([300, 450], [520, 500]);
	const before = await saved(app, 'grosor');
	await app.canvasInReach();

	// The dot, in the middle of where it was pressed from the very first moment.
	await page.mouse.move(...AT);
	await page.keyboard.down('g');
	await page.mouse.down();
	await expect(trace(page)).toBeVisible();
	const dot = (await trace(page).boundingBox())!;
	expect(Math.abs(dot.x + dot.width / 2 - AT[0])).toBeLessThan(1);
	expect(Math.abs(dot.y + dot.height / 2 - AT[1])).toBeLessThan(1);
	await page.mouse.move(AT[0] + 60, AT[1], { steps: 6 });
	await expect.poll(async () => (await trace(page).boundingBox())!.width).toBeGreaterThan(dot.width + 5);
	await page.mouse.up();
	await page.keyboard.up('g');
	await expect(trace(page)).toHaveCount(0);
	const pulled = await saved(app);
	expect(pulled.shapes.length).toBe(2);
	expect(thick(pulled)[0]).toBeGreaterThan(thick(before)[0]);

	// One step; and the same pull on its button leaves the same.
	await page.keyboard.press('Control+z');
	expect((await saved(app)).shapes).toEqual(before.shapes);
	await page.locator('.nu-tool[aria-pressed=true]').hover();
	await expect(page.locator('.nu-tools')).toHaveAttribute('data-open', /.*/);
	const box = (await option(app, 'size').boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 60, y, { steps: 6 });
	await page.mouse.up();
	expect(thick(await saved(app))).toEqual(thick(pulled));
});

test('in any order of letting go; Escape and another window leave nothing behind', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.stroke([300, 250], [520, 300]);
	const from = await now(app);
	await pull(page, 50);
	const wide = await now(app);
	expect(wide).toBeGreaterThan(from);
	await pull(page, -50, { first: 'key' });
	expect(Math.abs(await now(app) - from)).toBeLessThanOrEqual(1);
	expect((await saved(app, 'grosor')).shapes.length).toBe(1);

	// Escape: as it was, and the rest of that contact does nothing either.
	const before = await saved(app), held = await now(app);
	await pull(page, 80, { lift: false });
	expect(await now(app)).toBeGreaterThan(held);
	await page.keyboard.press('b');
	await page.keyboard.press('Escape');
	await page.mouse.move(AT[0] + 200, AT[1] + 90, { steps: 4 });
	await page.mouse.up();
	await page.keyboard.up('g');
	expect(await now(app)).toBe(held);
	expect((await saved(app)).shapes).toEqual(before.shapes);
	await expect(app.button('Pincel')).toHaveAttribute('aria-pressed', 'true');

	// The window loses the focus with G down: afterwards, the pen paints.
	await page.keyboard.down('g');
	await page.evaluate(() => window.dispatchEvent(new Event('blur')));
	await app.stroke([700, 250], [900, 300]);
	await page.keyboard.up('g');
	expect((await saved(app)).shapes.length).toBe(2);
});

test('a layer of several thicknesses: all of them come back with Escape', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.stroke([300, 250], [520, 300]);
	await app.stroke([300, 450], [520, 500]);
	const file = await saved(app, 'mixto');
	await app.open();
	await app.openFile('mixto.dior', { ...file, shapes: file.shapes.map((s, i) => (i ? { ...s, brushThickness: 70 } : s)) });
	await app.button('Pincel').click();
	await app.canvasInReach();
	const before = await saved(app);
	for (const lock of [false, true]) {
		if (await option(app, 'scale').getAttribute('aria-pressed') !== String(lock)) {
			await page.locator('.nu-tool[aria-pressed=true]').hover();
			await option(app, 'scale').click();
			await page.mouse.move(300, 120);
			await app.canvasInReach();
		}
		await pull(page, 60, { lift: false });
		await page.keyboard.press('Escape');
		await page.mouse.up();
		await page.keyboard.up('g');
		expect((await saved(app)).shapes).toEqual(before.shapes);
		await pull(page, 60);
		const [a, b] = thick(await saved(app));
		if (lock) expect(b).toBeGreaterThan(a * 1.5); else expect(a).toBe(b);
		await page.keyboard.press('Control+z');
		expect((await saved(app)).shapes).toEqual(before.shapes);
	}
});

test('the Eraser with a stroke has it; with no thickness, or while writing, G is nothing', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Blob').click();
	await pull(page, 120);
	expect((await saved(app, 'grosor')).shapes.length).toBe(1);   // it painted, as without G

	await app.button('Borrador').click();
	if (!(await option(app, 'size').count())) {
		await page.locator('.nu-tool[aria-pressed=true]').hover();
		await option(app, 'way').click();
	}
	await expect(option(app, 'size')).toHaveCount(1);
	await page.mouse.move(300, 120);
	await app.canvasInReach();
	const from = await now(app);
	await pull(page, 70);
	expect(await now(app)).toBeGreaterThan(from);
	expect((await saved(app)).shapes.length).toBe(1);
	await pull(page, 40, { lift: false });
	const wide = await now(app);
	await page.keyboard.press('Escape');
	await page.mouse.up();
	await page.keyboard.up('g');
	expect(await now(app)).toBeLessThan(wide);

	// Writing a text, it is a letter.
	await app.button('Texto').click();
	await page.mouse.click(600, 300);
	await page.keyboard.type('gigante');
	await expect(page.locator('textarea')).toHaveValue('gigante');
	expect(app.errors).toEqual([]);
});

test('with the Pencil it does not paint either, however long it is held', async ({ app, page }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.stroke([300, 250], [520, 300]);
	const cdp: CDPSession = await page.context().newCDPSession(page), from = await now(app);
	const pen = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x: number, y: number) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
	await page.keyboard.down('g');
	await pen('mousePressed', ...AT);
	for (let i = 1; i <= 8; i++) await pen('mouseMoved', AT[0] + i * 8, AT[1]);
	await page.waitForTimeout(600);   // held still: the eyedropper does not want it
	await pen('mouseReleased', AT[0] + 64, AT[1]);
	await page.keyboard.up('g');
	expect(await now(app)).toBeGreaterThan(from);
	expect((await saved(app, 'grosor')).shapes.length).toBe(1);
	expect(app.errors).toEqual([]);
});
