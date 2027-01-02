// The new DRAW interface, and the one before it, that ?interfaz=actual brings back (src/utils/newInterface.ts).
import type { Page } from '@playwright/test';
import { test, expect, interfaceBefore } from './app';

/** A contact on the palette, with a radius: 15 px is a fingertip, 60 a palm. */
async function touch(page: Page, colour: string, radius: number) {
	const cdp = await page.context().newCDPSession(page);
	const box = (await page.getByRole('button', { name: colour, exact: true }).boundingBox())!;
	const at = { x: box.x + box.width / 2, y: box.y + box.height / 2, radiusX: radius, radiusY: radius };
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
	await page.waitForTimeout(100);
	await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	await cdp.detach();
}

test('with the new interface on: choose, draw and undo; a palm on the palette chooses nothing', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	const pressed = (name: string) => expect(app.button(name)).toHaveAttribute('aria-pressed', 'true');

	await app.button('Pincel').click();
	await pressed('Pincel');
	await touch(page, 'Rojo', 60);
	await pressed('Negro');
	await touch(page, 'Rojo', 15);
	await pressed('Rojo');

	await app.canvasInReach();
	await app.stroke([400, 250], [800, 300]);
	await app.stroke([400, 350], [800, 400]);
	await app.button('Deshacer').click();
	const saved = await app.save('nueva');
	expect(saved.shapes).toHaveLength(1);
	expect(saved.shapes[0]).toMatchObject({ color: '#e73d3d' });
});

test('with the new interface on: a stroke right after an option is drawn, also with the finger', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.canvasInReach();
	await app.button('Pincel').click();
	const option = page.getByRole('button', { name: 'Suavizado' }).first();
	const before = await option.getAttribute('aria-pressed');
	const box = (await option.boundingBox())!;
	const cdp = await page.context().newCDPSession(page);
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
		cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, radiusX: 15, radiusY: 15 }] });
	// The browser must not be left with a tap of its own to wait for.
	await page.evaluate(() => window.addEventListener('touchstart', e => { document.title = String(e.defaultPrevented); }, { once: true }));
	await send('touchStart', box.x + box.width / 2, box.y + box.height / 2);
	await send('touchEnd');
	await send('touchStart', 400, 250);
	for (let i = 1; i <= 12; i++) await send('touchMove', 400 + i * 25, 250 + i * 5);
	await send('touchEnd');
	await expect(page).toHaveTitle('true');
	expect(await option.getAttribute('aria-pressed')).not.toBe(before);
	expect((await app.save('primer trazo')).shapes).toHaveLength(1);
});

test('with the new interface on: the name of the tool in hand covers none of its options', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	for (const [tool, name] of Object.entries({ blob: 'Blob', brush: 'Pincel', eraser: 'Borrador', move: 'Mover' })) {
		const el = page.locator(`[data-tool=${tool}]`), { x, width } = (await el.boundingBox())!, foot = page.viewportSize()!.height - 20;
		await page.mouse.move(x + width / 2, foot);
		await page.mouse.click(x + width / 2, foot);
		await page.waitForTimeout(700);
		await page.mouse.move(x + width / 2 + 2, foot, { steps: 2 });
		// Away until the arc folds: it is still opening when the name comes up, and what counts is where its buttons end.
		await page.mouse.move(x - 300, 300);
		await page.waitForTimeout(900);
		await page.mouse.move(x + width / 2, foot, { steps: 3 });
		await expect(page.locator('.nu-tip.nu-on')).toContainText(name);
		await page.waitForTimeout(900);
		expect(await page.evaluate(() => {
			const a = document.querySelector('.nu-tip')!.getBoundingClientRect();
			return [...document.querySelectorAll('.nu-option')].filter(o => { const b = o.querySelector('.nu-body')!.getBoundingClientRect(); return b.width > 20 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; }).map(o => o.ariaLabel);
		}), name).toEqual([]);
	}
});

test('with the new interface on: layers reordered on the strip and in depth, each in one undo step, saved and opened again', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	for (const [i, colour] of ['Rojo', 'Azul', 'Negro'].entries()) {
		if (i) await app.button('Añadir capa').click();
		await app.button(colour).click();
		await app.canvasInReach();
		await app.stroke([400, 250 + i * 60], [700, 250 + i * 60]);
	}
	const middle = async (name: string, role: 'button' | 'slider' = 'button') => {
		const box = (await page.getByRole(role, { name, exact: true }).boundingBox())!;
		return [box.x + box.width / 2, box.y + box.height / 2] as const;
	};
	const drag = async (from: readonly [number, number], to: readonly [number, number]) => {
		await page.mouse.move(...from);
		await page.mouse.down();
		await page.mouse.move(...to, { steps: 12 });
		await page.mouse.up();
	};
	const colours = async (name?: string) => {
		const saved = await app.save(name);
		return { saved, order: [...saved.shapes].sort((a, b) => Math.abs(a.zIndex) - Math.abs(b.zIndex)).map(s => (s as unknown as { color: string }).color) };
	};
	const { order: before } = await colours('capas');

	const [x, y] = await middle('Ir a capa 1');
	await page.mouse.move(x, y);
	await page.waitForTimeout(600);
	await drag(await middle('Ir a capa 1'), await middle('Ir a capa 3'));
	await expect.poll(async () => (await colours()).order).toEqual([before[1], before[2], before[0]]);
	await app.button('Deshacer').click();
	await expect.poll(async () => (await colours()).order).toEqual(before);

	await app.button('Espacio').click();
	await page.waitForTimeout(900);
	const mark = await middle('Capa 1', 'slider');
	await drag(mark, [mark[0], mark[1] - 200]);
	const { saved, order } = await colours();
	expect(order).toEqual([before[1], before[2], before[0]]);
	await app.button('Deshacer').click();
	expect((await colours()).order).toEqual(before);
	expect((await colours()).saved).not.toHaveProperty('layerPositions');

	// The same drawing with the interface before this one.
	const today = await app.tab();
	await today.page.goto('/?interfaz=actual');
	await today.openFile('capas.dior', saved);
	const again = await today.save();
	expect(again.shapes).toEqual(saved.shapes);
	expect(again).toMatchObject({ layerPositions: (saved as unknown as { layerPositions: number[] }).layerPositions });
});

test('with the new interface on: the size of a text, without losing the cursor, and the next one is born with it', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.button('Texto').click();
	await app.canvasInReach();
	await page.mouse.click(400, 250);
	await page.keyboard.type('Uno');
	const slider = page.getByRole('slider', { name: 'Tamaño del texto' }), box = (await slider.boundingBox())!;
	await page.mouse.click(box.x + box.width * .7, box.y + box.height / 2);
	const size = Number(await slider.getAttribute('aria-valuenow'));
	expect(size).toBeGreaterThan(60);
	await page.keyboard.type(' dos');
	await app.button('Listo').click();
	await page.mouse.click(400, 450);
	await expect(slider).toHaveAttribute('aria-valuenow', String(size));
	await page.keyboard.press('Escape');
	expect((await app.save('texto')).shapes).toMatchObject([{ text: 'Uno dos', fontSize: size }]);
});

test('with the new interface on: a colour dropped on another changes it in that layer, in one undo step, saved and opened again', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.button('Pincel').click();
	const swatch = async (name: string): Promise<[number, number]> => {
		await page.mouse.move(page.viewportSize()!.width - 40, page.viewportSize()!.height - 30);
		await page.waitForTimeout(500);
		const box = (await app.button(name).boundingBox())!;
		return [box.x + box.width / 2, box.y + box.height / 2];
	};
	const choose = async (name: string) => { await page.mouse.click(...await swatch(name)); await page.mouse.move(600, 150); await page.waitForTimeout(500); };
	/** Whether something was lit before letting go. */
	const drop = async (name: string, ...way: [number, number][]) => {
		await page.mouse.move(...await swatch(name));
		await page.mouse.down();
		for (const at of way) await page.mouse.move(...at, { steps: 8 });
		await page.waitForTimeout(100);
		const isLit = await page.locator('.nu-carry canvas').evaluate(el => el.classList.contains('nu-lit'));
		await page.mouse.up();
		return isLit;
	};
	const colours = async (name?: string) => (await app.save(name)).shapes.map(s => (s as unknown as { color: string }).color.toLowerCase());

	await choose('Rojo');
	await app.stroke([400, 250], [800, 250]);
	await choose('Azul');
	await app.stroke([400, 350], [800, 350]);
	const RED = '#e73d3d', BLUE = '#387fba', LIME = '#6fd452';
	expect(await colours('tinta')).toEqual([RED, BLUE]);

	expect(await drop('Lima', [600, 450])).toBe(false);
	expect(await drop('Lima', [600, 250], await swatch('Negro'))).toBe(false);
	await choose('Azul');
	expect(await colours()).toEqual([RED, BLUE]);

	expect(await drop('Lima', [600, 250])).toBe(true);
	expect(await colours()).toEqual([LIME, BLUE]);
	await expect(app.button('Azul')).toHaveAttribute('aria-pressed', 'true');
	await app.button('Deshacer').click();
	expect(await colours()).toEqual([RED, BLUE]);
	await app.button('Rehacer').click();
	const saved = await app.save();
	expect(saved.shapes).toMatchObject([{ color: '#6FD452' }, { color: BLUE }]);

	const again = await app.tab();
	await again.page.goto('/?interfaz=actual');
	await again.openFile('tinta.dior', saved);
	expect((await again.save()).shapes).toEqual(saved.shapes);
});

test('with ?interfaz=actual, the palette and the toolbar of before, and nothing of the new one is downloaded', async ({ app, page }) => {
	await interfaceBefore(page);
	const asked: string[] = [];
	page.on('request', r => { if (/NewInterface|parkinsans|new-tools/.test(r.url())) asked.push(r.url()); });
	await app.startDrawing();
	await expect(page.getByText('Principal', { exact: true })).toBeVisible();
	await app.stroke([400, 250], [800, 300]);
	await page.waitForLoadState('networkidle');
	expect(asked).toEqual([]);
});
