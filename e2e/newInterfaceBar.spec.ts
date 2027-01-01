// The bar of the new DRAW interface, on trial (?interfaz=nueva): the file, undo, export and view pieces.
import type { CDPSession, Page } from '@playwright/test';
import { test, expect, contentOf } from './app';

test.beforeEach(async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await expect(key(page, 'save')).toBeVisible();
});

const key = (page: Page, name: string) => page.locator(`.nu-piece [data-key="${name}"]`);
const middleOf = async (page: Page, name: string) => { const b = (await key(page, name).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
/** What the drawing holds, read from a file the shortcut saves: the buttons have nothing to do with it. */
const shapes = async (app: { save(): Promise<{ shapes: unknown[] }> }) => (await app.save()).shapes;

test('save, undo, redo, new and open from the bar, and what is not saved shows', async ({ app, page }) => {
	const saved = (is: string) => expect(key(page, 'save')).toHaveAttribute('data-saved', is);
	await expect(key(page, 'undo')).toBeDisabled();
	await expect(key(page, 'save')).not.toHaveAttribute('data-saved');
	await app.stroke([400, 250], [700, 300]);
	await app.stroke([400, 350], [700, 400]);
	await saved('unsaved');

	const first = page.waitForEvent('download');
	await key(page, 'save').click();
	await app.nameIt('barra');
	const file = await contentOf(await first);
	expect(JSON.parse(file.toString('utf8')).shapes).toHaveLength(2);
	await saved('saved');

	await key(page, 'undo').click();
	await saved('unsaved');
	await key(page, 'undo').click();
	await expect(key(page, 'undo')).toBeDisabled();
	await key(page, 'redo').click();
	// The second save asks nothing.
	const second = page.waitForEvent('download');
	await key(page, 'save').click();
	const one = JSON.parse((await contentOf(await second)).toString('utf8'));
	expect(one.shapes).toEqual(JSON.parse(file.toString('utf8')).shapes.slice(0, 1));

	await key(page, 'file').click();
	await key(page, 'new').click();
	await page.getByRole('alertdialog').getByRole('button').last().click();
	await app.canvasInReach();
	await expect(key(page, 'undo')).toBeDisabled();
	await expect(key(page, 'save')).not.toHaveAttribute('data-saved');

	await key(page, 'file').click();
	await expect(page.getByRole('textbox', { name: 'Nombre del dibujo' })).toHaveValue('Proyecto sin título');
	await key(page, 'open').click();
	const chooser = page.waitForEvent('filechooser');
	await app.button('Abrir archivo…').click();
	await (await chooser).setFiles({ name: 'barra.dior', mimeType: 'application/octet-stream', buffer: file });
	await app.canvasInReach();
	await saved('saved');
	await expect(page.getByRole('textbox', { name: 'Nombre del dibujo' })).toBeHidden();
	const back = await app.save();
	expect(back.projectName).toBe('barra');
	expect(back.shapes).toEqual(JSON.parse(file.toString('utf8')).shapes);
});

test('the name is written in the sheet, also when it is left by drawing, and the keyboard goes through it', async ({ app, page }) => {
	const field = page.getByRole('textbox', { name: 'Nombre del dibujo' });
	await key(page, 'file').click();
	await field.click();
	await page.keyboard.type('Faro con niebla');
	await app.stroke([500, 250], [800, 300]);
	await expect(field).toBeHidden();
	const saved = await app.save();
	expect(saved.projectName).toBe('Faro con niebla');
	expect(saved.shapes).toHaveLength(1);

	// Escape leaves the name as it was, and the next one closes the sheet.
	await page.waitForTimeout(700);
	await key(page, 'file').click();
	await field.click();
	await page.keyboard.type('Otro');
	await page.keyboard.press('Escape');
	await expect(field).toHaveValue('Faro con niebla');
	await page.keyboard.press('Escape');
	await expect(field).toBeHidden();
	expect((await app.save()).projectName).toBe('Faro con niebla');
	await key(page, 'file').focus();
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Enter');
	await expect(key(page, 'new')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(key(page, 'file')).toBeFocused();
	await expect(key(page, 'new')).toBeHidden();
	await page.keyboard.press('Control+z');
	await expect(key(page, 'undo')).toBeDisabled();
});

const by = {
	dedo: (cdp: CDPSession) => async (type: 'down' | 'move' | 'up', x: number, y: number) => {
		await cdp.send('Input.dispatchTouchEvent', { type: ({ down: 'touchStart', move: 'touchMove', up: 'touchEnd' } as const)[type], touchPoints: type === 'up' ? [] : [{ x, y, radiusX: 15, radiusY: 15 }] });
	},
	Pencil: (cdp: CDPSession) => async (type: 'down' | 'move' | 'up', x: number, y: number) => {
		await cdp.send('Input.dispatchMouseEvent', { type: ({ down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' } as const)[type], x, y, button: 'left', buttons: type === 'up' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: .5 });
	},
};
for (const [name, make] of Object.entries(by)) {
	test(`the stroke right after each button is drawn: ${name}`, async ({ app, page }) => {
		const contact = make(await page.context().newCDPSession(page));
		let row = 0;
		const stroke = async () => {
			const y = 200 + 26 * row++;
			await contact('down', 420, y);
			for (let i = 1; i <= 10; i++) await contact('move', 420 + i * 24, y + i);
			await contact('up', 660, y + 10);
		};
		await stroke();
		await app.save('trazos');
		let count = 1;
		for (const [button, change] of [['undo', -1], ['redo', 0], ['file', 0], ['export', 0], ['centre', 0], ['format', 0], ['guide', 0], ['save', 0]] as const) {
			await page.waitForTimeout(750);   // the interface is back, and the finger is listened to again
			const [x, y] = await middleOf(page, button);
			if (button === 'redo') { await contact('down', ...await middleOf(page, 'undo')); await contact('up', ...await middleOf(page, 'undo')); }
			const file = button === 'save' ? page.waitForEvent('download') : null;
			await contact('down', x, y);
			await contact('up', x, y);
			await stroke();
			await file;
			count += change + 1;
			expect(await shapes(app), button).toHaveLength(count);
			await expect(key(page, 'new')).toBeHidden();
			await expect(key(page, 'A')).toBeHidden();
			await expect(page.getByRole('listbox')).toBeHidden();
		}
		await expect(key(page, 'guide')).toHaveAttribute('aria-pressed', 'true');
	});
}

test('the format, its handles, the guide and the centre, from the bottom left', async ({ app, page }) => {
	const format = async () => (await app.save() as object as { format?: { type: string; orientation: string } }).format ?? null;
	await app.stroke([500, 250], [800, 300]);
	await app.save('formato');
	await key(page, 'format').click();
	await key(page, '16:9').click();
	await key(page, 'portrait').click();
	expect(await format()).toMatchObject({ type: '16:9', orientation: 'portrait' });
	await key(page, 'handles').click();
	await expect(key(page, 'handles')).toBeHidden();
	await expect(page.getByRole('button', { name: 'Mover el marco' })).toBeVisible();
	await app.button('Listo').click();
	await expect(page.getByRole('button', { name: 'Mover el marco' })).toHaveCount(0);
	await expect(key(page, 'centre')).toHaveAttribute('aria-label', 'Centrar en el formato');
	await key(page, 'format').click();
	await key(page, 'free').click();
	expect(await format()).toBeNull();
	await key(page, 'guide').click();
	await expect(key(page, 'guide')).toHaveAttribute('aria-pressed', 'true');
});

for (const mode of ['drawing', 'cinematic']) test(`the sheet of the format is apart from the column, and no format moves anything, in ${mode}`, async ({ app, page }) => {
	await app.stroke([500, 250], [800, 300]);
	if (mode === 'cinematic') { await key(page, 'cinematic').click(); await expect(key(page, 'effects')).toBeVisible(); await page.waitForTimeout(600); }
	type Places = Record<string, number[]>;
	const places = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>('.nu-look [data-key]')].map(el => { const { x, y, width, height } = el.getBoundingClientRect(); return [el.dataset.key!, [x, y, width, height].map(Math.round)]; }))) as Promise<Places>;
	const column = Object.keys(await places()).filter(k => ['centre', 'format', 'paper', 'guide', 'effects', 'spacing'].includes(k));
	const closed = await places();
	await key(page, 'format').click();
	await page.waitForTimeout(400);
	await expect(key(page, 'fit')).toBeDisabled();
	await expect(key(page, 'handles')).toBeDisabled();
	const free = await places();
	for (const k of column) expect(free[k], k).toEqual(closed[k]);
	const same = async (format: string) => { await page.waitForTimeout(300); const now = await places(); for (const k in free) expect(now[k], `${k}, in ${format}`).toEqual(free[k]); };
	for (const format of ['A', '1:1']) { await key(page, format).click(); await same(format); }
	// What adjusts the frame is beside no button of the column.
	const middle = ([, y, , h]: number[]) => y + h / 2;
	for (const row of ['fit', 'handles']) for (const k of column) expect(Math.abs(middle(free[row]) - middle(free[k])), `${row} / ${k}`).toBeGreaterThan(9);

	await key(page, 'handles').click();
	if (await key(page, 'ratio').getAttribute('aria-pressed') === 'true') await key(page, 'ratio').click();
	const side = (await page.getByRole('button', { name: 'Lado superior del marco' }).boundingBox())!, at = [side.x + side.width / 2, side.y + side.height / 2] as const;
	await page.mouse.move(...at); await page.mouse.down(); await page.mouse.move(at[0], at[1] + 60, { steps: 6 }); await page.mouse.up();
	await key(page, 'done').click();
	await key(page, 'format').click();
	await expect(key(page, 'custom')).toBeVisible();
	await same('custom');
});

test('a word has its own room at the sides: 12 in the modes, 14 in the formats', async ({ page }) => {
	const sides = (name: string) => key(page, name).evaluate(el => { const { paddingLeft, paddingRight } = getComputedStyle(el); return [paddingLeft, paddingRight]; });
	for (const mode of ['drawing', 'cinematic']) expect(await sides(mode), mode).toEqual(['12px', '12px']);
	await key(page, 'format').click();
	for (const format of ['free', 'A', '16:9', '4:3', '4:5', '1:1']) expect(await sides(format), format).toEqual(['14px', '14px']);
});

for (const [width, height] of [[768, 1024], [820, 1180], [1180, 820], [1366, 900]]) {
	test(`at ${width} × ${height} the pieces do not touch one another, and step aside for a stroke`, async ({ app, page }) => {
		await page.setViewportSize({ width, height });
		await page.waitForTimeout(400);
		const apart = () => page.evaluate(() => {
			const all = ['.nu-file > .nu-plate', '.nu-export > .nu-plate', '.nu-modes > .nu-plate', '.nu-look > .nu-plate', '.nu-slab', '.nu-base', '.nu-tool'].flatMap(s => [...document.querySelectorAll(s)].map(el => ({ s, r: el.getBoundingClientRect() })));
			return all.flatMap(({ s, r }, i) => [
				...(r.left < 0 || r.right > innerWidth || r.top < 0 ? [`${s} out`] : []),
				...all.slice(i + 1).filter(o => o.s !== s && r.left < o.r.right && o.r.left < r.right && r.top < o.r.bottom && o.r.top < r.bottom).map(o => `${s} / ${o.s}`),
			]);
		});
		expect(await apart()).toEqual([]);
		await key(page, 'file').click();
		await page.waitForTimeout(400);
		expect(await apart()).toEqual([]);
		await page.keyboard.press('Escape');
		await key(page, 'format').click();
		await key(page, 'A').click();
		await page.waitForTimeout(400);
		expect(await apart()).toEqual([]);

		await page.mouse.move(400, 300);
		await page.mouse.down();
		await page.mouse.move(600, 350, { steps: 8 });
		for (const name of ['save', 'export', 'centre']) await expect(key(page, name)).toBeHidden();
		await page.mouse.up();
		for (const name of ['save', 'export', 'centre']) await expect(key(page, name)).toBeVisible();
		await app.canvasInReach();
	});
}

test('the animation from the sheet brings its controls, and Cine has the same bar', async ({ app, page }) => {
	await key(page, 'file').click();
	await page.locator('.nu-file [data-key=animation]').click();
	await expect(app.button('Fotograma siguiente')).toBeVisible();
	await expect(key(page, 'save')).toBeVisible();
	await expect(page.locator('.nu-file [data-key=animation]')).toBeHidden();
	await app.button('Modo animación').click();
	await expect(app.button('Fotograma siguiente')).toHaveCount(0);
	await app.button('Cine').click();
	for (const name of ['save', 'undo', 'export']) await expect(key(page, name)).toBeVisible();
	await expect(app.button('Nuevo')).toHaveCount(0);
	await app.button('Dibujar').click();
	await expect(key(page, 'save')).toBeVisible();
	await expect(app.button('Nuevo')).toHaveCount(0);
});

test('the diorama is one of the places the drawing is taken to, in Dibujar and in Cine', async ({ app, page }) => {
	const to = page.locator('[data-to=diorama]'), open = page.getByRole('button', { name: 'Ver como diorama' });
	await expect(app.button('Diorama')).toHaveCount(0);
	await key(page, 'export').click();
	await to.click();
	await expect(open).toBeDisabled();
	await page.keyboard.press('Escape');
	await app.stroke([400, 250], [700, 300]);
	for (const mode of ['Dibujar', 'Cine']) {
		await app.button(mode).click();
		await key(page, 'export').click();
		await to.click();
		await open.click();
		await page.getByRole('button', { name: 'Cerrar', exact: true }).last().click();
		await expect(key(page, 'export')).toBeVisible();
	}
});

test('dark paper is the third button of the view, in Dibujar and in Cine, and a row of the file', async ({ app, page }) => {
	const paper = page.locator('.nu-look [data-key=paper]'), row = page.locator('.nu-file [data-key=paper]');
	for (const mode of ['Dibujar', 'Cine']) {
		await app.button(mode).click();
		await expect(page.locator('.nu-look [data-key]').nth(2)).toHaveAttribute('data-key', 'paper');
		await expect(paper).toHaveAccessibleName('Papel oscuro');
		await paper.click();
		await expect(paper).toHaveAttribute('aria-pressed', 'true');
		await page.keyboard.press('Shift+D');
		await expect(paper).toHaveAttribute('aria-pressed', 'false');
	}
	await key(page, 'file').click();
	await row.click();
	await expect(row).toHaveAttribute('aria-pressed', 'true');
	await expect(row).toContainText('Papel oscuro');
	await expect(paper).toHaveAttribute('aria-pressed', 'true');
});

test('a notice has its pictogram at the left and what closes it inside, at the right', async ({ app, page }) => {
	await app.stroke([400, 250], [700, 300]);
	await app.save('aviso');
	const notice = page.locator('[data-sonner-toast][data-type=success]').first();
	await expect(notice.locator('[data-icon] .nu-icon')).toBeVisible();
	const box = (await notice.boundingBox())!, close = (await notice.locator('[data-close-button]').boundingBox())!;
	expect(close.width).toBeGreaterThanOrEqual(43.5);
	expect(close.height).toBeGreaterThanOrEqual(43.5);
	expect(close.x + close.width).toBeLessThanOrEqual(box.x + box.width + .5);
});
