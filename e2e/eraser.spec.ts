import { test, expect, type App } from './app';

/** One turn of an ellipse around (cx, cy), drawn by hand, and the pointer held still at its end. */
async function holdEllipse(app: App, cx: number, cy: number, rx: number, ry: number) {
	const { mouse } = app.page;
	const at = (i: number): [number, number] => {
		const t = -Math.PI / 2 + i * Math.PI / 20;
		return [cx + rx * Math.cos(t) + 2 * Math.sin(3 * t), cy + ry * Math.sin(t)];
	};
	await mouse.move(...at(0));
	await mouse.down();
	for (let i = 1; i <= 41; i++) await mouse.move(...at(i));
	await app.page.waitForTimeout(700);
}

/** A sheet of ink on the first layer, with Blob. */
async function sheet(app: App) {
	await app.button('Blob').click();
	const { mouse } = app.page;
	await mouse.move(400, 250);
	await mouse.down();
	for (const [x, y] of [[900, 250], [900, 600], [400, 600], [400, 255]]) await mouse.move(x, y, { steps: 12 });
	await mouse.up();
}

type Outline = { isEraser: boolean; points: { x: number; y: number }[] };
const sides = (points: Outline['points']) => {
	const span = (v: number[]) => Math.max(...v) - Math.min(...v);
	return [span(points.map(p => p.x)), span(points.map(p => p.y))];
};
/** How far the outline strays from the ellipse of its own box: 0 for a clean one. */
const offEllipse = (points: Outline['points']) => {
	const [w, h] = sides(points);
	const x0 = Math.min(...points.map(p => p.x)) + w / 2, y0 = Math.min(...points.map(p => p.y)) + h / 2;
	return Math.max(...points.map(p => Math.abs(Math.hypot((p.x - x0) / (w / 2), (p.y - y0) / (h / 2)) - 1)));
};

test('the eraser held still cuts a clean window; undo gives back the erasing by hand, then the ink', async ({ app }) => {
	await app.startDrawing();
	await sheet(app);
	await app.button('Borrador').click();
	await holdEllipse(app, 650, 425, 130, 80);
	await app.page.mouse.up();
	const window = (await app.save('ventana')).shapes as unknown as Outline[];
	expect(window.map(s => s.isEraser)).toEqual([false, true]);
	expect(offEllipse(window[1].points)).toBeLessThan(0.04);

	await app.button('Deshacer').click();
	const hand = (await app.save()).shapes as unknown as Outline[];
	expect(hand).toHaveLength(2);
	expect(hand[1].points).not.toEqual(window[1].points);
	await app.button('Deshacer').click();
	expect((await app.save()).shapes).toHaveLength(1);
});

test('the eraser has its own switches: a perfect window is round, and Orgánico can be seen and turned off', async ({ app }) => {
	await app.startDrawing();
	await sheet(app);
	await app.button('Orgánico').click();
	await app.button('Borrador').click();
	await expect(app.button('Orgánico')).toHaveAttribute('aria-pressed', 'true');
	await app.button('Orgánico').click();
	await app.button(/^Forma perfecta/).click();
	await holdEllipse(app, 650, 425, 130, 80);
	await app.page.mouse.up();
	const saved = await app.save('redonda');
	const [w, h] = sides((saved.shapes as unknown as Outline[])[1].points);
	expect(Math.abs(w - h)).toBeLessThan(2);

	// Opened again it is the same window.
	await app.open();
	await app.openFile('redonda.dior', saved);
	expect((await app.save()).shapes).toEqual(saved.shapes);
});

test('a new drawing starts with the Brush in Ink, the first of the line modes', async ({ app }) => {
	await app.startDrawing();
	await app.button('Pincel').click();
	await expect(app.page.getByRole('button', { name: 'Modo de trazo: Tinta', exact: true }).first()).toBeVisible();
	await app.stroke([500, 350], [800, 380]);
	expect(((await app.save('tinta')).shapes as unknown as { brushMode: string }[])[0].brushMode).toBe('ink');
});
