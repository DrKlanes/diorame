import { test, expect, interfaceBefore, type App } from './app';

// «Espacio», where each layer is placed in depth, with the pointer and the keyboard. First, what it may not do to a drawing, in the
// interface that everybody has: there it is the strip of the layers, widened, with one button in both modes (how it is used: newInterfaceCinemaLayers.spec.ts and
// severalLayers.spec.ts). Then the window that it is in the interface before: in Dibujar, the layer panel unfolded (the arrow of the
// layer pill opens it); in Cine its button is in the view pill, bottom left.
const OPEN = 'Expandir panel de capas';
const OPEN_IN_CINE = 'Espacio';
const isWide = (app: App, is: boolean) => is ? expect(app.page.locator('.nu-layers')).toHaveAttribute('data-wide', 'true') : expect(app.page.locator('.nu-layers')).not.toHaveAttribute('data-wide');
/** The button of the strip, and the sheets in their places. */
const turn = async (app: App, to: boolean) => { await app.button('Espacio').click(); await isWide(app, to); await app.page.waitForTimeout(700); };
/** Pulls a layer along the rail of the strip, so many px up: farther. */
async function pull(app: App, n: number, up: number, letGo = true) {
	const box = (await layer(app, n).boundingBox())!, x = box.x + box.width / 2, y = box.y + box.height / 2;
	await app.page.mouse.move(x, y);
	await app.page.mouse.down();
	await app.page.mouse.move(x, y - up, { steps: 10 });
	if (letGo) { await app.page.mouse.up(); await app.page.waitForTimeout(700); }
}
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

	await isWide(app, false);
	await turn(app, true);
	expect([await positionOf(app, 1), await positionOf(app, 2)]).toEqual([0, 1]);
	await expect(app.button('Restablecer posiciones')).toHaveCount(0);

	// To the far end, and no further.
	await pull(app, 2, 700);
	expect(await positionOf(app, 2)).toBe(9);
	// The one behind, to half way.
	await pull(app, 1, 120);
	const half = await positionOf(app, 1);
	expect(half).toBeGreaterThan(1);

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

	// A new visit: it starts closed, and the file brings the positions back.
	await app.open();
	await app.openFile('espacio.dior', saved);
	await isWide(app, false);
	await turn(app, true);
	expect([await positionOf(app, 1), await positionOf(app, 2)]).toEqual([0, 9]);

	// The double tap puts a layer back, «Restablecer posiciones» all of them; the keyboard moves them too.
	const mark = (await layer(app, 2).boundingBox())!; // it is the picture under it that takes the pointer
	await app.page.mouse.dblclick(mark.x + mark.width / 2, mark.y + mark.height / 2);
	expect(await positionOf(app, 2)).toBe(1);
	await layer(app, 2).focus();
	await app.page.keyboard.press('ArrowUp');
	await app.page.keyboard.press('ArrowUp');
	expect(await positionOf(app, 2)).toBe(1.2);
	await app.button('Restablecer posiciones').click();
	expect(await positionOf(app, 2)).toBe(1);
	await turn(app, false);
});

test('drawing with Espacio open: no stroke starts on its rail, and one that crosses it is whole', async ({ app }) => {
	await app.startDrawing();
	await turn(app, true);
	const panel = (await app.page.locator('.nu-tower').boundingBox())!;
	const inside: [number, number] = [panel.x + panel.width / 2, panel.y + panel.height / 2];

	// Starts on it: nothing is drawn, on it or past it.
	await app.stroke(inside, [700, 400]);
	// Starts on the canvas and runs over it: one stroke.
	await app.stroke([700, 500], inside);
	await app.stroke([500, 250], [800, 280]);

	const saved = await app.save('trazos') as unknown as { shapes: { points: { x: number }[] }[]; layerPositions?: number[] };
	expect(saved.shapes).toHaveLength(2);
	// The one that ran over it reaches as far as the pointer went.
	const xs = saved.shapes[0].points.map(p => p.x);
	expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(Math.abs(inside[0] - 700) - 2);
	expect(saved.layerPositions).toBeUndefined();
});

test('in Cine the camera keeps running while a layer is dragged in Espacio', async ({ app }) => {
	await app.open();
	await app.example();
	await app.button('Cine').click();
	await expect.poll(() => app.colours()).toBeGreaterThan(4);
	await turn(app, true);
	const first = await positionOf(app, 7);
	await pull(app, 7, 60, false);
	const now = await positionOf(app, 7);
	expect(now).toBeGreaterThan(first);
	// Still held: the picture goes on changing by itself.
	const held = await app.canvas.screenshot();
	await expect.poll(async () => (await app.canvas.screenshot()).equals(held), { timeout: 15_000 }).toBe(false);
	await app.page.mouse.up();
	expect(await positionOf(app, 7)).toBe(now);
});

test('a new file with Espacio open leaves no picture of the drawing before', async ({ app }) => {
	await app.open();
	await app.example();
	await app.button('Cine').click();
	await turn(app, true);
	const ink = () => app.page.locator('.nu-sheet canvas, .nu-tower').evaluateAll(all => all.map(c => {
		const { width, height } = c as HTMLCanvasElement, copy = new OffscreenCanvas(width, height), ctx = copy.getContext('2d')!;
		ctx.drawImage(c as HTMLCanvasElement, 0, 0);
		const { data } = ctx.getImageData(0, 0, width, height), seen = new Set<number>();
		// Its colours: the drawing has many; the paper, the ink and what lies between the two, none.
		for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) seen.add((data[i] >> 5) << 6 | (data[i + 1] >> 5) << 3 | data[i + 2] >> 5);
		return Math.max(0, [...seen].filter(c => Math.max(c >> 6, c >> 3 & 7, c & 7) - Math.min(c >> 6, c >> 3 & 7, c & 7) > 1).length);
	}));
	await expect.poll(async () => Math.max(...await ink())).toBeGreaterThan(3);
	await expect(app.page.locator('.nu-sheet')).toHaveCount(7);

	await app.startNew();
	await app.page.getByRole('alertdialog').getByRole('button', { name: 'Borrar', exact: true }).click();
	await expect(app.page.locator('.nu-sheet')).toHaveCount(1);
	await expect.poll(async () => Math.max(...await ink())).toBe(0);
});

test('in Dibujar Espacio is the layer panel unfolded: beside the pill, whose buttons act on the layer chosen in it', async ({ app }) => {
	await interfaceBefore(app.page);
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
	await interfaceBefore(app.page);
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
	await interfaceBefore(app.page);
	await app.startDrawing();
	await app.stroke([300, 350], [500, 380]);
	await app.button('Modo animación').click();
	await app.button(OPEN).click();
	await expect(app.page.getByRole('listbox')).toBeVisible();
	await expect(window_(app)).toBeHidden();
});

test('the frame list stands where Espacio does and keeps its work: order, eye, pin and choosing', async ({ app }) => {
	await interfaceBefore(app.page);
	await app.startDrawing();
	await app.stroke([300, 300], [500, 330]);
	await app.button('Añadir capa').click();
	await app.stroke([320, 400], [520, 430]);
	await app.button('Añadir capa').click();
	await app.stroke([340, 500], [540, 530]);
	await app.button('Modo animación').click();
	await app.button(OPEN).click();

	const list = app.page.getByRole('listbox', { name: 'Fotogramas' });
	const row = (n: number, says: string) => list.getByRole('option', { name: `Capa ${n}, ${says}`, exact: true });
	const panel = await boxOf(list), arrow = await boxOf(app.button('Contraer')), palette = await boxOf(app.page.locator('[data-color-palette]'));
	expect(panel.x + panel.width).toBeLessThan(arrow.x);
	expect(panel.y + panel.height).toBeLessThan(palette.y);
	await expect(list.locator('canvas')).toHaveCount(3);

	await row(1, 'Fotograma 1').click();
	await expect(row(1, 'Fotograma 1')).toHaveAttribute('aria-selected', 'true');
	// The pinned layer is the background, and the frames are counted without it.
	await row(1, 'Fotograma 1').getByRole('button', { name: /^Fijar como fondo/ }).click();
	await expect(row(1, 'Fondo')).toBeVisible();
	await expect(row(2, 'Fotograma 1')).toBeVisible();
	await row(3, 'Fotograma 2').getByRole('button', { name: 'Ocultar capa', exact: true }).click();
	await expect(row(3, 'Oculta')).toBeVisible();

	// The handle of the top row, dragged to the bottom: its drawing is now the first.
	const from = await boxOf(row(3, 'Oculta')), to = await boxOf(row(1, 'Fondo'));
	await app.page.mouse.move(from.x + 11, from.y + from.height / 2);
	await app.page.mouse.down();
	await app.page.mouse.move(to.x + 11, to.y + to.height / 2 + 4, { steps: 12 });
	await app.page.mouse.up();
	await expect(row(1, 'Oculta')).toBeVisible();
	await app.button('Cerrar Fotogramas').click();
	await expect(list).toBeHidden();
});

test('in Cine the frames of an animation are placed in Espacio, playing or not; played flat, there is nothing to place', async ({ app }) => {
	await interfaceBefore(app.page);
	await app.startDrawing();
	await app.stroke([300, 300], [600, 330]);
	for (const y of [380, 460]) {
		await app.button('Añadir capa').click();
		await app.stroke([320, y], [620, y + 30]);
	}
	await app.button('Modo animación').click();
	await app.button('Cine').click();
	await app.button(/^Adelante/).click();
	const open = app.button('Espacio');
	await open.click();
	await expect(window_(app)).toBeVisible();

	// Paused, one frame is seen: moving another goes to it. Pinned, a layer is no frame.
	await layer(app, 1).click();
	await dragLayer(app, 3, 4);
	expect(await positionOf(app, 3)).toBe(6);
	await expect(layer(app, 3)).toHaveAttribute('aria-current', 'true');
	await expect(app.page.getByText('3 / 3', { exact: true })).toBeVisible();

	// Playing: the window follows the frames, a layer can still be placed, and the pin waits.
	await app.button('Reproducir').click();
	await expect(layer(app, 2)).toHaveAttribute('aria-current', 'true');
	await expect(window_(app).getByRole('button', { name: /^Fijar como fondo/ })).toHaveAttribute('aria-disabled', 'true');
	await dragLayer(app, 3, 2);
	expect(await positionOf(app, 3)).toBe(8);
	await app.button('Pausar').click();
	await app.page.keyboard.press('Control+z');
	expect(await positionOf(app, 3)).toBe(6);

	// «Animación plana»: no window, its button off, and the place is kept.
	const flat = app.button('Animación plana');
	await flat.click();
	await expect(window_(app)).toBeHidden();
	await expect(open).toHaveAttribute('aria-disabled', 'true');
	const at = await boxOf(open);
	await app.page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
	await expect(app.page.getByRole('tooltip')).toContainText('Quita «Animación plana»');
	await flat.click();
	expect(await positionOf(app, 3)).toBe(6);

	// The Plana camera has no depth: both are off there, and say so.
	await app.button(/^Plana/).click();
	await expect(open).toHaveAttribute('aria-disabled', 'true');
	await expect(flat).toHaveAttribute('aria-disabled', 'true');
	const toggle = await boxOf(flat);
	// Plana's own toast slides in over the top bar just then: until it has settled, it is what takes the pointer.
	await expect(async () => {
		await app.page.mouse.move(700, 450);
		await app.page.mouse.move(toggle.x + toggle.width / 2, toggle.y + toggle.height / 2);
		await expect(app.page.getByRole('tooltip')).toContainText('No disponible en cámara Plana', { timeout: 1500 });
	}).toPass();
	// Without the animation, Plana's fog and DoF read the place of each layer: Espacio is there.
	await app.button('Modo animación').click();
	await expect(window_(app)).toBeVisible();

	const saved = await app.save('animada') as unknown as { layerPositions?: number[] };
	expect(saved.layerPositions).toEqual([0, 1, 6]);
});

test('in Cine undo and redo cross only what is placed there, and «Centrar vista» takes the framing away', async ({ app }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	await app.button('Añadir capa').click();
	await app.stroke([520, 450], [820, 480]);
	await app.button('Cine').click();

	// The next step back is a stroke: not CINEMA's to undo.
	await expect(app.button('Deshacer')).toBeDisabled();
	await turn(app, true);
	await pull(app, 2, 90);
	const placed = await positionOf(app, 2);
	expect(placed).toBeGreaterThan(2);
	await expect(app.button('Deshacer')).toBeEnabled();
	await app.button('Deshacer').click();
	expect(await positionOf(app, 2)).toBe(1);
	await expect(app.button('Deshacer')).toBeDisabled();
	// The keyboard follows the same rule: the stroke stays.
	await app.page.keyboard.press('Control+z');
	await app.button('Rehacer').click();
	expect(await positionOf(app, 2)).toBe(placed);
	await app.page.keyboard.press('Control+z');
	expect(await positionOf(app, 2)).toBe(1);
	await app.page.keyboard.press('Control+Shift+z');
	expect(await positionOf(app, 2)).toBe(placed);

	// «Centrar vista» is off until a drag moves the framing.
	const centre = app.button('Centrar vista');
	await expect(centre).toBeDisabled();
	await app.page.mouse.move(700, 400);
	await app.page.mouse.down();
	await app.page.mouse.move(760, 430, { steps: 6 });
	await app.page.mouse.up();
	await expect(centre).toBeEnabled();
	await centre.click();
	await expect(centre).toBeDisabled();

	const saved = await app.save('cine') as unknown as { shapes: unknown[]; layerPositions?: number[] };
	expect(saved.shapes).toHaveLength(2);
	expect(saved.layerPositions).toEqual([0, placed]);
	// In Dibujar every step is crossed, as always.
	await app.button('Dibujar').click();
	await app.page.keyboard.press('Control+z');
	await app.page.keyboard.press('Control+z');
	expect((await app.save() as unknown as { shapes: unknown[] }).shapes).toHaveLength(1);
});

test('the window closed with a layer still in hand: the move is a step of its own', async ({ app }) => {
	await interfaceBefore(app.page);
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
		await turn(app, true);
		await pull(app, 2, 90);
		const placed = await positionOf(app, 2);
		expect(placed).toBeGreaterThan(2);

		// A real finger or Pencil never lands and lifts on the same pixel.
		const cdp = await app.page.context().newCDPSession(app.page);
		const touch = (type: string, x?: number, y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: y!, id: 1 }] } as never);
		const box = (await layer(app, 2).boundingBox())!;
		const x = box.x + box.width / 2, y = box.y + box.height / 2;
		// Sent without waiting for each answer: on a slow machine the round trips alone outlast a double tap.
		const tap = () => [touch('touchStart', x, y), touch('touchMove', x + 3, y + 2), touch('touchMove', x + 5, y + 4), touch('touchEnd')];
		await Promise.all(tap());
		expect(await positionOf(app, 2)).toBe(placed);
		await app.page.waitForTimeout(600);
		await Promise.all([...tap(), ...tap()]);
		await expect.poll(() => positionOf(app, 2)).toBe(1);
	});
});
