import { test, expect, type App } from './app';

// «Espacio»: the window that places each layer in depth. In Dibujar it is the layer panel unfolded (the arrow of the
// layer pill opens it); in Cine its button is in the view pill, bottom left. Used with the pointer and the keyboard.
const OPEN = 'Expandir panel de capas';
const OPEN_IN_CINE = 'Espacio: coloca cada capa en profundidad';
const window_ = (app: App) => app.page.getByRole('group', { name: 'Espacio' });
const boxOf = async (l: import('@playwright/test').Locator) => (await l.boundingBox())!;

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
	expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(Math.abs(inside[0] - 700) - 2);
	expect(saved.layerPositions).toBeUndefined();
});

test('in Cine the camera keeps running while a layer is dragged in Espacio', async ({ app }) => {
	await app.open();
	await app.button('Cargar escena de ejemplo').click();
	await expect(app.button('Cargar escena de ejemplo')).toBeHidden({ timeout: 20_000 });
	await app.button('Cine').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(4);
	await app.button(OPEN_IN_CINE).click();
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
	await app.button(OPEN_IN_CINE).click();
	const pictures = app.page.locator('[data-espacio-sheet] canvas');
	await expect(pictures).toHaveCount(7);

	await app.button('Nuevo').click();
	await app.page.getByRole('alertdialog').getByRole('button', { name: 'Borrar', exact: true }).click();
	await expect(app.page.locator('[data-espacio-layer]')).toHaveCount(1);
	await expect(pictures).toHaveCount(0);
});

test('in Dibujar Espacio is the layer panel unfolded: beside the pill, whose buttons act on the layer chosen in it', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 350], [500, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([320, 450], [520, 480]);
	await app.stroke([320, 520], [520, 550]);

	await app.button(OPEN).click();
	// Docked to the pill's left, clear of the top bar and of the palette.
	const panel = await boxOf(window_(app)), arrow = await boxOf(app.button('Contraer'));
	const palette = await boxOf(app.page.locator('[data-color-palette]')), top = await boxOf(app.button('Deshacer'));
	expect(arrow.x - (panel.x + panel.width)).toBeGreaterThan(0);
	expect(arrow.x - (panel.x + panel.width)).toBeLessThan(40);
	expect(panel.y).toBeGreaterThan(top.y + top.height);
	expect(panel.y + panel.height).toBeLessThan(palette.y);

	// The layer chosen in the window is the one the pill's buttons act on, and the pin is the window's.
	await layer(app, 1).click();
	await expect(layer(app, 1)).toHaveAttribute('aria-current', 'true');
	const pin = window_(app).getByRole('button', { name: /^Fijar capa/ });
	await expect(pin).toHaveAttribute('aria-pressed', 'false');
	await pin.click();
	await expect(window_(app).getByRole('button', { name: 'Soltar capa', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await window_(app).getByRole('button', { name: 'Soltar capa', exact: true }).click();

	// The order is the pill's arrows': the drawing goes up a place, and the window shows the two sheets crossing.
	await app.page.evaluate(() => {
		const animate = Element.prototype.animate;
		const crossed: string[] = [];
		(window as unknown as { crossed: string[] }).crossed = crossed;
		Element.prototype.animate = function (...args) {
			const sheet = (this as HTMLElement).dataset?.espacioSheet;
			if (sheet !== undefined) crossed.push(sheet);
			return animate.apply(this, args);
		};
	});
	await app.button('Subir capa').click();
	await expect(layer(app, 2)).toHaveAttribute('aria-current', 'true');
	expect(await app.page.evaluate(() => (window as unknown as { crossed: string[] }).crossed.sort())).toEqual(['0', '1']);
	const saved = await app.save('orden') as unknown as { shapes: { zIndex: number }[]; layerPositions?: number[] };
	expect(saved.shapes.map(s => Math.abs(s.zIndex) / 150).sort()).toEqual([0, 0, 1]);
	expect(saved.layerPositions).toBeUndefined();

	// The same window in the other mode, in that mode's place: above the view pill, bottom left. And back.
	await app.button('Cine').click();
	await expect(window_(app)).toBeVisible();
	const inCine = await boxOf(window_(app)), viewPill = await boxOf(app.button(OPEN_IN_CINE));
	expect(inCine.x).toBeLessThan(40);
	expect(inCine.y + inCine.height).toBeLessThan(viewPill.y);
	await expect(app.button(OPEN_IN_CINE)).toHaveAttribute('aria-pressed', 'true');
	await expect(app.button('Subir capa')).toBeHidden();
	await app.button('Dibujar').click();
	await expect(window_(app)).toBeVisible();
	await app.button('Contraer').click();
	await expect(window_(app)).toBeHidden();
});

test('the eye beside a number hides that layer without going to it, and a gradient or a fade carries its letter on the number', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 350], [500, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([320, 450], [520, 480]);
	await app.button(OPEN).click();
	const hide = window_(app).getByRole('button', { name: 'Ocultar capa 1', exact: true });
	const show = window_(app).getByRole('button', { name: 'Mostrar capa 1', exact: true });
	const marks = app.page.locator('[data-espacio-kind]');

	// The eye of a layer that is not the chosen one: it goes off, the chosen layer and its place stay.
	const lit = await app.canvas.screenshot();
	await hide.click();
	await expect(show).toBeVisible();
	await expect(layer(app, 2)).toHaveAttribute('aria-current', 'true');
	await expect(layer(app, 1)).toHaveAttribute('aria-valuetext', /oculta/);
	expect(await positionOf(app, 1)).toBe(0);
	await expect.poll(async () => (await app.canvas.screenshot()).equals(lit)).toBe(false);
	await show.click();
	await expect(hide).toBeVisible();
	await expect(layer(app, 1)).not.toHaveAttribute('aria-valuetext', /oculta/);

	// Flat colour is the rule and carries nothing; a gradient and a fade carry the initial of their name.
	await expect(marks).toHaveCount(0);
	await app.page.getByText('Degradado', { exact: true }).click();
	await expect(marks).toHaveText(['D']);
	await expect(layer(app, 2)).toHaveAttribute('aria-valuetext', /Degradado/);
	await app.page.getByText('Fade', { exact: true }).click();
	await expect(marks).toHaveText(['F']);
	await app.page.getByText('Plano', { exact: true }).click();
	await expect(marks).toHaveCount(0);

	// In Cine too, where there is no layer pill to do it.
	await app.button('Cine').click();
	await window_(app).getByRole('button', { name: 'Ocultar capa 2', exact: true }).click();
	await expect(window_(app).getByRole('button', { name: 'Mostrar capa 2', exact: true })).toBeVisible();
});

test('in animation mode the layer panel unfolds into its list, not into Espacio', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([300, 350], [500, 380]);
	await app.button('Modo animación').click();
	await app.button(OPEN).click();
	await expect(app.page.getByRole('listbox')).toBeVisible();
	await expect(window_(app)).toBeHidden();
});

test('in Cine undo and redo cross only what is placed there, and «Centrar vista» takes the framing away', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([520, 450], [820, 480]);
	await app.button('Cine').click();

	// The next step back is a stroke: not CINEMA's to undo.
	await expect(app.button('Deshacer')).toHaveAttribute('aria-disabled', 'true');
	await app.button(OPEN_IN_CINE).click();
	await dragLayer(app, 2, 3);
	expect(await positionOf(app, 2)).toBe(4);
	await expect(app.button('Deshacer')).not.toHaveAttribute('aria-disabled', 'true');
	await app.button('Deshacer').click();
	expect(await positionOf(app, 2)).toBe(1);
	await expect(app.button('Deshacer')).toHaveAttribute('aria-disabled', 'true');
	// The keyboard follows the same rule: the stroke stays.
	await app.page.keyboard.press('Control+z');
	await app.button('Rehacer').click();
	expect(await positionOf(app, 2)).toBe(4);
	await app.page.keyboard.press('Control+z');
	expect(await positionOf(app, 2)).toBe(1);
	await app.page.keyboard.press('Control+Shift+z');
	expect(await positionOf(app, 2)).toBe(4);

	// «Centrar vista» is off until a drag moves the framing.
	const centre = app.button('Centrar vista');
	await expect(centre).toHaveAttribute('aria-disabled', 'true');
	await app.page.mouse.move(700, 400);
	await app.page.mouse.down();
	await app.page.mouse.move(760, 430, { steps: 6 });
	await app.page.mouse.up();
	await expect(centre).not.toHaveAttribute('aria-disabled', 'true');
	await centre.click();
	await expect(centre).toHaveAttribute('aria-disabled', 'true');

	const saved = await app.save('cine') as unknown as { shapes: unknown[]; layerPositions?: number[] };
	expect(saved.shapes).toHaveLength(2);
	expect(saved.layerPositions).toEqual([0, 4]);
	// In Dibujar every step is crossed, as always.
	await app.button('Dibujar').click();
	await app.page.keyboard.press('Control+z');
	await app.page.keyboard.press('Control+z');
	expect((await app.save() as unknown as { shapes: unknown[] }).shapes).toHaveLength(1);
});

test('the window closed with a layer still in hand: the move is a step of its own', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([520, 450], [820, 480]);
	await app.button(OPEN).click();
	const box = (await layer(app, 2).boundingBox())!;
	const x = box.x + box.width / 2, y = box.y + box.height / 2;
	await app.page.mouse.move(x, y);
	await app.page.mouse.down();
	await app.page.mouse.move(x + 3 * 12, y + 3 * 20, { steps: 10 });
	await app.button('Cerrar Espacio').focus();
	await app.page.keyboard.press('Enter');
	await expect(window_(app)).toBeHidden();
	await app.page.mouse.up();
	await app.page.keyboard.press('Control+z');
	await app.button(OPEN).click();
	expect(await positionOf(app, 2)).toBe(1);
	expect((await app.save('en-mano')).shapes).toHaveLength(2);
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
		const box = (await layer(app, 2).boundingBox())!;
		const x = box.x + box.width / 2, y = box.y + box.height / 2;
		// Sent without waiting for each answer: on a slow machine the round trips alone outlast a double tap.
		const tap = () => [touch('touchStart', x, y), touch('touchMove', x + 3, y + 2), touch('touchMove', x + 5, y + 4), touch('touchEnd')];
		await Promise.all(tap());
		expect(await positionOf(app, 2)).toBe(4);
		await app.page.waitForTimeout(600);
		await Promise.all([...tap(), ...tap()]);
		await expect.poll(() => positionOf(app, 2)).toBe(1);
	});
});
