import { test, expect, type App } from './app';

// Touching the drawing chooses a layer: with Move, and with Ctrl from any other tool. The gestures one by one, two and three
// fingers and the Pencil included, are in tests/helpers/layerTapScenarios.ts; here, what is really painted and what is saved.
test.use({ hasTouch: true });

const layers = (app: App, text: string) => expect(app.page.getByText(text, { exact: true })).toBeVisible();
const click = (app: App, x: number, y: number) => app.page.mouse.click(x, y);
const lit = (app: App) => app.page.locator('[data-layer-flash]');
/** The Move box, by the buttons under it: the canvas paints the rest. */
const chosen = (app: App, is: boolean) => expect(app.button('Centrar capa').locator('..')).toHaveCSS('opacity', is ? '1' : '0');
const box = async (app: App, x: number, y: number, w: number, h: number) => {
	const { mouse } = app.page;
	await mouse.move(x, y);
	await mouse.down();
	for (const [px, py] of [[x + w, y], [x + w, y + h], [x, y + h], [x, y + 8]]) await mouse.move(px, py, { steps: 8 });
	await mouse.up();
};
const addLayer = async (app: App) => {
	await app.button('Añadir capa').click();
	await app.canvasInReach();
};
/** 1: a box. 2: a smaller one over its corner. 3: a line that crosses both and goes on to the left. */
const three = async (app: App) => {
	await app.startDrawing();
	await app.button('Blob').click();
	await box(app, 450, 220, 380, 300);
	await addLayer(app);
	await box(app, 650, 380, 300, 260);
	await addLayer(app);
	await app.button('Pincel').click();
	await app.stroke([250, 450], [1000, 450]);
	await layers(app, '3/3');
};
type Xs = { type: string; zIndex: number; points: { x: number; y: number }[] };
const layerOf = (s: { zIndex: number }) => Math.round(Math.abs(s.zIndex) / 150);
const leftOf = (shapes: unknown[], layer: number) => Math.min(...(shapes as Xs[]).filter(s => layerOf(s) === layer).flatMap(s => s.points.map(p => p.x)));

test('a tap takes the layer on top, the next ones go down and round, and nothing there deselects; the brush stays in that layer', async ({ app }) => {
	await three(app);
	await app.button('Mover').click();
	for (const at of ['3/3', '2/3', '1/3', '3/3', '2/3']) {
		await click(app, 740, 450);
		await expect(lit(app)).toBeVisible();
		await layers(app, at);
	}
	await click(app, 500, 260);
	await layers(app, '1/3');
	await chosen(app, true);
	await click(app, 200, 700);
	await layers(app, '1/3');
	await chosen(app, false);
	await expect(lit(app)).toBeHidden();

	await click(app, 900, 600);
	await layers(app, '2/3');
	await app.button('Pincel').click();
	await app.stroke([300, 650], [500, 660]);
	const { shapes } = await app.save('tres');
	expect(shapes.map(layerOf).sort()).toEqual([0, 1, 1, 2]);
	// Choosing left no step behind: the first undo takes the stroke away, the second the line drawn before all the taps.
	await app.canvasInReach();
	await app.button('Deshacer').click();
	await app.button('Deshacer').click();
	expect((await app.save()).shapes.map(layerOf).sort()).toEqual([0, 1]);
});

test('a drag moves the chosen layer from anywhere; with none chosen, the one it touches', async ({ app }) => {
	await three(app);
	const before = (await app.save('tres')).shapes;
	await app.canvasInReach();
	await app.button('Mover').click();
	await app.stroke([900, 600], [960, 600]); // on the second layer, with the third one chosen
	let after = (await app.save()).shapes;
	expect(leftOf(after, 2) - leftOf(before, 2)).toBeCloseTo(60, 0);
	expect(leftOf(after, 1)).toBe(leftOf(before, 1));

	await click(app, 200, 700);
	await app.stroke([500, 260], [460, 260]);
	await layers(app, '1/3');
	after = (await app.save()).shapes;
	expect(leftOf(after, 0) - leftOf(before, 0)).toBeCloseTo(-40, 0);
	expect(leftOf(after, 2) - leftOf(before, 2)).toBeCloseTo(60, 0);
});

test('Ctrl and a click choose from the brush, the blob, the eraser and the text, without a point and with the same tool', async ({ app }) => {
	await three(app);
	const before = (await app.save('tres')).shapes;
	await app.canvasInReach();
	for (const tool of ['Blob', 'Borrador', 'Texto', 'Pincel']) {
		await app.button(tool).click();
		for (const [x, y, at] of [[500, 260, '1/3'], [900, 600, '2/3'], [300, 450, '3/3']] as const) {
			await app.canvas.click({ position: { x, y }, modifiers: ['Control'] });
			await layers(app, at);
		}
	}
	expect((await app.save()).shapes).toEqual(before);
	await app.canvasInReach();
	await app.stroke([300, 700], [500, 700]);
	expect((await app.save()).shapes).toHaveLength(before.length + 1);
});

test('what is erased and what a picture leaves clear are not there; a finger has more margin than the mouse', async ({ app }) => {
	await app.startDrawing();
	await app.button('Blob').click();
	await box(app, 300, 180, 760, 520);
	const png = await app.page.evaluate(async () => {
		const canvas = document.createElement('canvas');
		canvas.width = 1200; canvas.height = 800;
		const ctx = canvas.getContext('2d')!;
		ctx.fillStyle = '#cc3322';
		ctx.fillRect(500, 300, 200, 200);
		return canvas.toDataURL('image/png').split(',')[1];
	});
	const chooser = app.page.waitForEvent('filechooser');
	await app.button('Importar imagen o SVG').click();
	await (await chooser).setFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
	await layers(app, '2/2');
	await app.canvasInReach();
	await app.button('Mover').click();
	await click(app, 683, 450);
	await layers(app, '2/2');
	await click(app, 480, 300); // inside the picture's rectangle, where it is clear
	await layers(app, '1/2');

	await app.button('Borrador').click();
	await box(app, 380, 560, 120, 100);
	await app.button('Mover').click();
	await click(app, 440, 610);
	await chosen(app, false);
	await layers(app, '1/2');

	await click(app, 288, 400);
	await chosen(app, false);
	await app.page.touchscreen.tap(288, 400);
	await chosen(app, true);
});

test('the light on the layer keeps still for who asks for less motion, and in Cine a tap chooses nothing', async ({ app }) => {
	await app.page.emulateMedia({ reducedMotion: 'reduce' });
	await three(app);
	await app.button('Mover').click();
	await click(app, 500, 260);
	await expect(lit(app)).toBeVisible();
	expect(await lit(app).evaluate(e => getComputedStyle(e).animationName)).toBe('none');
	await expect(lit(app)).toBeHidden();
	await app.button('Cine').click();
	await click(app, 740, 450);
	await app.page.waitForTimeout(200);
	await expect(lit(app)).toBeHidden();
	await app.button('Dibujar').click();
	await layers(app, '1/3');
});
