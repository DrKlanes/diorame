import { test, expect, type App } from './app';

// «Espacio»: the window that places each layer in depth. Opened by its button, used with the pointer and the keyboard.
const OPEN = 'Espacio: coloca cada capa en profundidad';

const layer = (app: App, n: number) => app.page.getByRole('slider', { name: `Capa ${n}`, exact: true });
const positionOf = async (app: App, n: number) => Number(await layer(app, n).getAttribute('aria-valuenow'));

/** Drags a layer's number along the rail: one position is 12 px across and 20 px down. */
async function dragLayer(app: App, n: number, positions: number) {
	const box = (await layer(app, n).boundingBox())!;
	const x = box.x + box.width / 2, y = box.y + box.height / 2;
	await app.page.mouse.move(x, y);
	await app.page.mouse.down();
	await app.page.mouse.move(x + positions * 12, y + positions * 20, { steps: 10 });
	await app.page.mouse.up();
}

test('a layer dragged in Espacio keeps its place through undo, save and reopen', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([520, 450], [820, 480]);

	await expect(app.page.getByRole('group', { name: 'Espacio' })).toBeHidden();
	await app.button(OPEN).click();
	await expect(layer(app, 2)).toBeVisible();
	expect([await positionOf(app, 1), await positionOf(app, 2)]).toEqual([0, 1]);
	await expect(app.button('Repartir')).toHaveAttribute('aria-disabled', 'true');

	// To the far end, and no further.
	await dragLayer(app, 2, 12);
	expect(await positionOf(app, 2)).toBe(9);
	// The layer behind cannot pass it: it stops a gap short.
	await dragLayer(app, 1, 12);
	expect(await positionOf(app, 1)).toBe(8.9);

	// One drag, one step of undo.
	await app.page.keyboard.press('Control+z');
	expect([await positionOf(app, 1), await positionOf(app, 2)]).toEqual([0, 9]);
	await app.page.keyboard.press('Control+z');
	expect(await positionOf(app, 2)).toBe(1);
	await app.page.keyboard.press('Control+Shift+z');
	expect(await positionOf(app, 2)).toBe(9);

	const saved = await app.save('espacio') as unknown as { layerPositions?: number[]; shapes: unknown[] };
	expect(saved.layerPositions).toEqual([0, 9]);
	expect(saved.shapes).toHaveLength(2);

	// A new visit: the window starts closed, and the file brings the positions back.
	await app.open();
	await app.openFile('espacio.dior', saved);
	await expect(app.page.getByRole('group', { name: 'Espacio' })).toBeHidden();
	await app.button(OPEN).click();
	expect([await positionOf(app, 1), await positionOf(app, 2)]).toEqual([0, 9]);

	// The double tap puts a layer back, «Repartir» all of them; the keyboard moves them too.
	await layer(app, 2).dblclick();
	expect(await positionOf(app, 2)).toBe(1);
	await layer(app, 2).focus();
	await app.page.keyboard.press('ArrowDown');
	await app.page.keyboard.press('ArrowDown');
	expect(await positionOf(app, 2)).toBe(1.2);
	await app.button('Repartir').click();
	expect(await positionOf(app, 2)).toBe(1);
	await app.button('Cerrar Espacio').click();
	await expect(app.page.getByRole('group', { name: 'Espacio' })).toBeHidden();
});

test('drawing with Espacio open: no stroke starts on the window, and one that crosses it is whole', async ({ app }) => {
	await app.startDrawing();
	await app.button(OPEN).click();
	const panel = (await app.page.getByRole('group', { name: 'Espacio' }).boundingBox())!;
	const inside: [number, number] = [panel.x + panel.width / 2, panel.y + panel.height - 60];

	// Starts on the window: nothing is drawn, on the window or past it.
	await app.stroke(inside, [700, 400]);
	// Starts on the canvas and runs over the window: one stroke.
	await app.stroke([700, 500], inside);
	await app.stroke([500, 250], [800, 280]);

	const saved = await app.save('trazos') as unknown as { shapes: { points: { x: number }[] }[]; layerPositions?: number[] };
	expect(saved.shapes).toHaveLength(2);
	// The one that ran over the window reaches as far as the pointer went.
	const xs = saved.shapes[0].points.map(p => p.x);
	expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(700 - inside[0] - 2);
	expect(saved.layerPositions).toBeUndefined();
});

test('in Cine the camera keeps running while a layer is dragged in Espacio', async ({ app }) => {
	await app.open();
	await app.button('Cargar escena de ejemplo').click();
	await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
	await app.button('Cine').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(4);
	await app.button(OPEN).click();
	await expect(layer(app, 7)).toBeVisible();

	const box = (await layer(app, 7).boundingBox())!;
	const x = box.x + box.width / 2, y = box.y + box.height / 2;
	await app.page.mouse.move(x, y);
	await app.page.mouse.down();
	await app.page.mouse.move(x + 24, y + 40, { steps: 8 });
	expect(await positionOf(app, 7)).toBe(8);
	// Still held: the picture goes on changing by itself.
	const held = await app.canvas.screenshot();
	await expect.poll(async () => (await app.canvas.screenshot()).equals(held), { timeout: 15_000 }).toBe(false);
	await app.page.mouse.up();
	expect(await positionOf(app, 7)).toBe(8);
});

test('a new file with Espacio open leaves no picture of the drawing before', async ({ app }) => {
	await app.open();
	await app.button('Cargar escena de ejemplo').click();
	await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
	await app.button('Cine').click();
	await app.button(OPEN).click();
	const pictures = app.page.locator('[data-espacio-sheet] canvas');
	await expect(pictures).toHaveCount(7);

	await app.button('Nuevo').click();
	await app.page.getByRole('alertdialog').getByRole('button', { name: 'Borrar', exact: true }).click();
	await expect(app.page.locator('[data-espacio-layer]')).toHaveCount(1);
	await expect(pictures).toHaveCount(0);
});

test.describe('with a finger or a Pencil', () => {
	test.use({ hasTouch: true });

	test('a tap that wanders a little is still a tap: two of them put the layer back', async ({ app }) => {
		await app.startDrawing();
		await app.stroke([500, 350], [800, 380]);
		await app.button('Añadir capa').click();
		await app.stroke([520, 450], [820, 480]);
		await app.button(OPEN).click();
		await dragLayer(app, 2, 3);
		expect(await positionOf(app, 2)).toBe(4);

		// A real finger or Pencil never lands and lifts on the same pixel.
		const cdp = await app.page.context().newCDPSession(app.page);
		const touch = (type: string, x?: number, y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: y!, id: 1 }] } as never);
		const tap = async () => {
			const box = (await layer(app, 2).boundingBox())!;
			const x = box.x + box.width / 2, y = box.y + box.height / 2;
			await touch('touchStart', x, y);
			await touch('touchMove', x + 3, y + 2);
			await touch('touchMove', x + 5, y + 4);
			await touch('touchEnd');
		};
		await tap();
		expect(await positionOf(app, 2)).toBe(4);
		await app.page.waitForTimeout(120);
		await tap();
		expect(await positionOf(app, 2)).toBe(1);
	});
});
