// What is drawn over the picture in the new interface: the Move box with its buttons, the handles of the format, and a colour changed
// in every layer from the button that stays beside it.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Spot = [x: number, y: number];
type Box = { x0: number; y0: number; x1: number; y1: number };
const WIDTH = 1366, HEIGHT = 900;

test.beforeEach(async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.button('Pincel').click();
});

const drag = async (page: Page, from: Spot, to: Spot) => {
	await page.mouse.move(...from);
	await page.mouse.down();
	await page.mouse.move(...to, { steps: 10 });
	await page.mouse.up();
	await page.waitForTimeout(300);
};
/** Where a shape is on the screen, without a zoom. */
const boxOf = (points: unknown[]): Box => {
	const all = points as { x: number; y: number }[], xs = all.map(p => p.x + WIDTH / 2), ys = all.map(p => p.y + HEIGHT / 2);
	return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};
const middle = (b: Box): Spot => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];

test('one layer is moved, scaled, turned, flipped and centred, each in one undo step', async ({ app, page }) => {
	await app.stroke([450, 300], [750, 420]);
	const first = (await app.save('mover')).shapes[0].points, box = boxOf(first), [mx, my] = middle(box);
	await app.button('Mover').click();
	const keys = page.locator('.nu-mover');
	await expect(keys).toHaveCSS('opacity', '1');
	/** What it did, and that one undo leaves it as it was. */
	const does = async (act: () => Promise<void>) => {
		await page.mouse.move(300, 650);
		await act();
		const after = boxOf((await app.save()).shapes[0].points);
		await page.keyboard.press('Control+z');
		await page.waitForTimeout(200);
		expect((await app.save()).shapes[0].points).toEqual(first);
		return after;
	};
	const wide = box.x1 - box.x0, tall = box.y1 - box.y0;

	const moved = await does(() => drag(page, [mx, my], [mx + 90, my + 40]));
	expect(moved.x0 - box.x0).toBeCloseTo(90, 0);
	expect(moved.y0 - box.y0).toBeCloseTo(40, 0);

	const scaled = await does(() => drag(page, [box.x1, box.y1], [box.x1 + 120, box.y1 + 48]));
	expect(scaled.x1 - scaled.x0).toBeGreaterThan(wide + 60);

	const turned = await does(() => drag(page, [mx, box.y0 - 120], [mx + 200, my]));
	expect(turned.y1 - turned.y0).toBeGreaterThan(tall * 1.5);

	const mirrored = await does(async () => { await keys.locator('[data-key=flipH]').click(); });
	expect(Math.abs(mirrored.x0 - box.x0)).toBeLessThan(3);
	const upside = await does(async () => { await keys.locator('[data-key=flipV]').click(); });
	expect(Math.abs(upside.y0 - box.y0)).toBeLessThan(3);
	const centred = middle(await does(async () => { await keys.locator('[data-key=middle]').click(); }));
	expect(Math.abs(centred[0] - WIDTH / 2) + Math.abs(centred[1] - HEIGHT / 2)).toBeLessThan(40);
});

test('all the layers are moved as one, and one undo gives them back', async ({ app, page }) => {
	await app.stroke([450, 300], [750, 420]);
	await app.button('Añadir capa').first().click();
	await app.button('Pincel').click();
	await app.stroke([600, 250], [700, 500]);
	const first = (await app.save('todas')).shapes;
	expect(first).toHaveLength(2);
	await app.button('Mover').click();
	await page.locator('[data-option=allLayers]').click();
	await page.mouse.move(300, 650);
	await drag(page, [640, 380], [720, 420]);
	const moved = (await app.save()).shapes;
	for (const i of [0, 1]) expect(boxOf(moved[i].points).x0 - boxOf(first[i].points).x0).toBeGreaterThan(60);
	await page.keyboard.press('Control+z');
	expect((await app.save()).shapes).toEqual(first);
});

test('the frame is adjusted by its handles in Dibujar and in Cine, each in one undo step', async ({ app, page }) => {
	type Framed = { rect: { x: number; w: number } };
	await app.stroke([500, 250], [800, 300]);
	await app.save('marco');
	for (const mode of ['Dibujar', 'Cine']) {
		// Each mode keeps its own.
		const rect = async () => { const saved = await app.save() as object as { format: Framed; cinemaFormat: Framed }; return (mode === 'Cine' ? saved.cinemaFormat : saved.format).rect; };
		if (mode === 'Cine') { await app.button('Cine').click(); await page.waitForTimeout(800); }
		await page.locator('.nu-piece [data-key=format]').click();
		await page.locator('.nu-piece [data-key="1:1"]').click();
		await page.locator('.nu-piece [data-key=handles]').click();
		const handle = async (name: string): Promise<Spot> => { const b = (await page.getByRole('button', { name, exact: true }).boundingBox())!; expect(b.width).toBeGreaterThanOrEqual(44); return [b.x + b.width / 2, b.y + b.height / 2]; };
		const first = await rect(), side = await handle('Lado izquierdo del marco');
		await drag(page, side, [side[0] + 80, side[1]]);
		expect((await rect()).w).toBeLessThan(first.w - 20);
		await page.keyboard.press('Control+z');
		expect(await rect()).toEqual(first);
		const centre = await handle('Mover el marco');
		await drag(page, centre, [centre[0] + 60, centre[1]]);
		expect((await rect()).x).toBeGreaterThan(first.x + 20);
		await page.keyboard.press('Control+z');
		expect(await rect()).toEqual(first);
		await app.button('Listo').click();
	}
});

test.describe('a colour dropped on an ink that other layers have', () => {
	const RED = '#e73d3d', LIME = '#6fd452';
	const swatch = async (app: App, page: Page, name: string): Promise<Spot> => {
		await page.mouse.move(WIDTH - 40, HEIGHT - 30);
		await page.waitForTimeout(500);
		const b = (await app.button(name).boundingBox())!;
		return [b.x + b.width / 2, b.y + b.height / 2];
	};
	const drop = async (app: App, page: Page, name: string, at: Spot) => {
		await page.mouse.move(...await swatch(app, page, name));
		await page.mouse.down();
		await page.mouse.move(...at, { steps: 8 });
		await page.waitForTimeout(100);
		await page.mouse.up();
	};
	const colours = async (app: App, name?: string) => (await app.save(name)).shapes.map(s => (s as unknown as { color: string }).color.toLowerCase());
	const every = (app: App) => app.button('En todas las capas');

	/** Three layers in red, the last one hidden, and the middle one in hand. */
	const begin = async (app: App, page: Page) => {
		await page.mouse.click(...await swatch(app, page, 'Rojo'));
		await page.mouse.move(600, 120);
		await page.waitForTimeout(500);
		await app.stroke([400, 200], [800, 200]);
		for (const y of [350, 500]) {
			await app.button('Añadir capa').first().click();
			await app.button('Pincel').click();
			await app.stroke([400, y], [800, y]);
		}
		await page.locator('[data-key=wide]').click();
		await page.locator('[data-eye="2"]').click();
		await page.locator('[data-key=wide]').click();
		await page.waitForTimeout(400);
		await app.button('Ir a capa 2').first().click();
		await page.mouse.move(600, 650);
		expect(await colours(app, 'tinta')).toEqual([RED, RED, RED]);
	};

	test('is changed in all the ones one sees from the button beside it, and one undo takes back both', async ({ app, page }) => {
		await begin(app, page);
		await drop(app, page, 'Lima', [600, 350]);
		await expect(every(app)).toBeVisible();
		const b = (await every(app).boundingBox())!;
		expect(b.y + b.height).toBeLessThan(350);
		expect(await colours(app)).toEqual([RED, LIME, RED]);
		await expect(page.locator('.nu-every-light')).not.toHaveClass(/nu-lit/);
		await every(app).hover();
		await expect(page.locator('.nu-every-light')).toHaveClass(/nu-lit/);
		await page.mouse.down();
		await page.mouse.up();
		await expect(every(app)).toHaveCount(0);
		expect(await colours(app)).toEqual([LIME, LIME, RED]);
		await app.button('Deshacer').click();
		expect(await colours(app)).toEqual([RED, RED, RED]);
		await app.button('Rehacer').click();
		expect(await colours(app)).toEqual([LIME, LIME, RED]);
	});

	test('is changed with a finger; and drawing, choosing a layer or waiting takes the button away', async ({ app, page }) => {
		await begin(app, page);
		const cdp = await page.context().newCDPSession(page);
		await drop(app, page, 'Lima', [600, 350]);
		const b = (await every(app).boundingBox())!, touchPoints = [{ x: b.x + b.width / 2, y: b.y + b.height / 2, id: 1, radiusX: 15, radiusY: 15 }];
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
		await page.waitForTimeout(80);
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		await expect(every(app)).toHaveCount(0);
		expect(await colours(app)).toEqual([LIME, LIME, RED]);
		await page.keyboard.press('Control+z');

		for (const leave of [() => app.stroke([300, 600], [500, 620]), () => app.button('Ir a capa 1').first().click(), () => page.waitForTimeout(5500)]) {
			await app.button('Ir a capa 2').first().click();
			await page.mouse.move(600, 650);
			await drop(app, page, 'Lima', [600, 350]);
			await expect(every(app)).toBeVisible();
			await leave();
			await expect(every(app)).toHaveCount(0);
			expect((await colours(app)).slice(0, 3)).toEqual([RED, LIME, RED]);
			while ((await colours(app))[1] !== RED) await page.keyboard.press('Control+z');
		}
	});

	test('of another layer is not changed, and it says so', async ({ app, page }) => {
		await begin(app, page);
		await drop(app, page, 'Lima', [600, 200]);
		await expect(page.getByText('Esa tinta está en otra capa')).toBeVisible();
		await drop(app, page, 'Lima', [600, 640]);
		await expect(every(app)).toHaveCount(0);
		expect(await colours(app)).toEqual([RED, RED, RED]);
	});
});
