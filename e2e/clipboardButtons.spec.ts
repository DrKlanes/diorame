import { test as base, expect, type App } from './app';

// «Copiar» and «Pegar» in the Move bar: what Ctrl+C and Ctrl+V do, for who has no keyboard (docs/copiar-pegar.md).
const test = base.extend({
	context: async ({ context, browserName }, use) => {
		// WebKit has no such permission: it asks, and with no window to ask in it refuses every reading.
		if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await use(context);
	},
});

const REFUSED = 'only Chromium lets a test read the clipboard';

type Saved = { totalLayers: number; shapes: { type: string; zIndex: number; brushMode?: string; points: { x: number; y: number }[] }[] };
const saved = async (app: App, name?: string) => await app.save(name) as unknown as Saved;
const toasts = (app: App) => app.page.locator('[data-sonner-toast]');
const layers = (app: App, text: string) => expect(app.page.getByText(text, { exact: true })).toBeVisible();
const allLayers = (app: App) => app.page.getByRole('button').filter({ hasText: 'Todas las capas' });
/** The buttons under the box of the Move tool are on screen only while a layer is chosen. */
const framed = (app: App, is: boolean) => expect(app.button(/^Centrar (capa|escena)$/).locator('..')).toHaveCSS('opacity', is ? '1' : '0');
const drawLine = async (app: App, y: number) => {
	await app.button('Pincel').click();
	await app.stroke([400, y], [700, y + 90]);
};
const SQUARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#1d3557" d="M0 0h100v100H0z"/></svg>';
/** Every notice since it is called: its title and whatever else it says. */
const listen = (app: App) => app.page.evaluate(() => {
	const said: string[][] = (window as unknown as { said: string[][] }).said = [];
	new MutationObserver(() => {
		for (const t of document.querySelectorAll('[data-sonner-toast]')) {
			const now = ['title', 'description', 'button'].map(part => t.querySelector(`[data-${part}]`)?.textContent ?? '');
			if (!said.some(s => s.join() === now.join())) said.push(now);
		}
	}).observe(document.body, { childList: true, subtree: true, characterData: true });
});
const said = (app: App) => app.page.evaluate(() => (window as unknown as { said: string[][] }).said);

test('one layer, copied and pasted with the buttons: whole, on a layer of its own, framed and in one step', async ({ app, browserName }) => {
	test.skip(browserName !== 'chromium', REFUSED);
	await app.startDrawing();
	await app.button('Mover').click();
	await expect(app.button('Copiar')).toHaveAttribute('aria-disabled', 'true');
	await drawLine(app, 300);
	await app.button('Mover').click();
	await listen(app);
	await app.button('Copiar').click();
	await expect.poll(() => said(app)).toEqual([['Capa copiada como vector', '', '']]);
	// With nothing chosen.
	await app.page.mouse.click(200, 700);
	await framed(app, false);
	await app.button('Pegar').click();
	await layers(app, '2/2');
	await framed(app, true);
	expect(await said(app)).toHaveLength(1);
	const two = await saved(app, 'dos');
	expect(two.shapes.map(s => Math.round(Math.abs(s.zIndex) / 150))).toEqual([0, 1]);
	expect(two.shapes[1].brushMode).toBe(two.shapes[0].brushMode);
	expect(two.shapes[1].points).toHaveLength(two.shapes[0].points.length);
	await app.button('Deshacer').click();
	await layers(app, '1/1');
});

test('with «Todas las capas» on, the whole drawing; pasted in a blank one, ready to be moved as a block', async ({ app, browserName }) => {
	test.skip(browserName !== 'chromium', REFUSED);
	await app.startDrawing();
	await drawLine(app, 300);
	await app.button('Añadir capa').click();
	await drawLine(app, 500);
	await app.button('Mover').click();
	await allLayers(app).click();
	await listen(app);
	await app.button('Copiar').click();
	await expect.poll(() => said(app)).toEqual([['2 capas copiadas como vector', '', '']]);
	await saved(app, 'dos');
	await app.page.reload();
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	await listen(app);
	await app.button('Mover').click();
	await app.button('Pegar').click();
	await layers(app, '2/2');
	await expect(allLayers(app)).toHaveAttribute('aria-pressed', 'true');
	await framed(app, true);
	await expect.poll(async () => (await said(app)).at(-1)).toEqual(['2 capas pegadas', '«Todas las capas» está encendido.', '']);
});

/** What other apps would leave there. The browser is asked for it within the press, as Safari demands. */
const holding = (app: App, what: { text?: string; picture?: boolean; refuse?: string }) => app.page.evaluate(w => {
	const log: string[] = (window as unknown as { asked: string[] }).asked = [];
	navigator.clipboard.read = async () => {
		log.push(window.event?.type ?? 'late');
		if (w.refuse) throw new DOMException('no', w.refuse);
		const found: Record<string, Blob> = {};
		if (w.text) found['text/plain'] = new Blob([w.text], { type: 'text/plain' });
		if (w.picture) {
			const canvas = Object.assign(document.createElement('canvas'), { width: 300, height: 200 });
			const ctx = canvas.getContext('2d')!;
			ctx.fillStyle = '#cc3322';
			ctx.fillRect(50, 50, 200, 100);
			found['image/png'] = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/png'));
		}
		return [{ types: Object.keys(found), getType: async (type: string) => found[type] }] as unknown as ClipboardItem[];
	};
}, what);
const asked = (app: App) => app.page.evaluate(() => (window as unknown as { asked: string[] }).asked);

test('what other apps leave: a vector and a picture come in, framed; a refusal does nothing at all; what cannot come in, a notice', async ({ app }) => {
	await app.startDrawing();
	await app.button('Mover').click();
	await listen(app);
	for (const refuse of ['NotAllowedError', 'AbortError']) {
		await holding(app, { refuse });
		await app.button('Pegar').click();
		await expect.poll(() => asked(app)).toEqual(['click']);
	}
	await app.page.waitForTimeout(400);
	expect(await said(app)).toEqual([]);
	await expect(toasts(app)).toHaveCount(0);

	await holding(app, { text: SQUARE });
	await app.button('Pegar').click();
	await expect(app.button('Copiar')).not.toHaveAttribute('aria-disabled', 'true');
	await framed(app, true);
	await layers(app, '1/1');
	await expect.poll(async () => (await said(app)).at(-1)).toEqual(['SVG importado como dibujo', '', '']);

	await holding(app, { picture: true });
	await app.button('Pegar').click();
	await layers(app, '2/2');
	await framed(app, true);
	await expect.poll(async () => (await said(app)).at(-1)).toEqual(['Pegado como imagen', '¿Era un vector? Expórtalo como SVG y suéltalo aquí.', '']);

	await holding(app, { text: 'hola' });
	await app.button('Pegar').click();
	await expect.poll(async () => (await said(app)).at(-1)).toEqual(['Lo copiado es solo texto', 'Pégalo dentro de una caja de Texto.', '']);
	await holding(app, { refuse: 'DataError' });
	await app.button('Pegar').click();
	await expect.poll(async () => (await said(app)).at(-1)).toEqual(['No ha llegado nada que pegar', 'Cópialo otra vez o suelta aquí un PNG o SVG.', '']);
	expect((await saved(app, 'dos')).shapes.map(s => s.type === 'image')).toEqual([false, true]);
});

test('the browser says no by itself: nothing happens, and the keys still paste', async ({ app, context, browserName }) => {
	test.skip(browserName !== 'chromium', REFUSED);
	await app.startDrawing();
	await drawLine(app, 300);
	await app.button('Mover').click();
	await app.button('Copiar').click();
	await expect(toasts(app).filter({ hasText: 'Capa copiada como vector' })).toBeVisible();
	await expect(toasts(app)).toHaveCount(0, { timeout: 8000 });
	await context.clearPermissions();
	await app.button('Pegar').click();
	await app.page.waitForTimeout(600);
	await expect(toasts(app)).toHaveCount(0);
	await layers(app, '1/1');
	await app.page.keyboard.press('Control+v');
	await layers(app, '2/2');
});

test('pasted before the copy has finished, it is that copy, and the browser is not asked', async ({ app }) => {
	await app.startDrawing();
	await drawLine(app, 300);
	await app.button('Mover').click();
	await holding(app, { text: SQUARE });
	await app.page.evaluate(() => {
		const write = navigator.clipboard.write.bind(navigator.clipboard);
		navigator.clipboard.write = async items => { await new Promise(r => setTimeout(r, 900)); return write(items).catch(() => {}); };
	});
	await app.button('Copiar').click();
	await app.button('Pegar').click();
	await layers(app, '2/2');
	expect(await asked(app)).toEqual([]);
	const { shapes } = await saved(app, 'dos');
	expect(shapes[1].points).toHaveLength(shapes[0].points.length);
});

// Centred on the screen, the bar went under the palette on an upright tablet, and «Pegar» with it.
for (const [width, height] of [[768, 1024], [820, 1180], [1024, 1366]]) {
	test.describe(`at ${width} × ${height}`, () => {
		test.use({ viewport: { width, height } });

		test('no button of the bar is under the palette or the view pills, with any tool', async ({ app }) => {
			await app.startDrawing();
			await app.stroke([300, 300], [500, 420]); // an empty drawing leaves some of them off
			for (const [tool, last] of [['Pincel', 'Forma perfecta'], ['Blob', 'Forma perfecta'], ['Mover', 'Encajar']]) {
				await app.button(tool).click();
				if (tool === 'Mover') await allLayers(app).click();
				for (const name of ['Blob', 'Mover', last, ...(tool === 'Mover' ? ['Copiar', 'Pegar'] : [])]) {
					await expect.poll(() => app.page.getByRole('button', { name }).first().evaluate(el => {
						const r = el.getBoundingClientRect(), y = r.y + r.height / 2;
						return [r.x + 1, r.right - 1].every(x => el.contains(document.elementFromPoint(x, y)));
					}), `${tool}: ${name}`).toBe(true);
				}
			}
		});
	});
}
