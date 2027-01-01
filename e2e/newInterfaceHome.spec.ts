// The welcome and the gallery of the new interface: they open and carry on with a drawing, as today's, and never write in it.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

// Without the owl of its logo floating (newInterfaceOwl.spec.ts).
test.use({ contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva')));

const files = (drawings: Record<string, object>) => Object.entries(drawings)
	.map(([name, content]) => ({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) }));

async function pick(page: Page, act: () => Promise<void>, drawings: Record<string, object>) {
	const chooser = page.waitForEvent('filechooser');
	await act();
	await (await chooser).setFiles(files(drawings));
}

/** Two drawings of one and two strokes. */
async function twoDrawings(app: App) {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const one = await app.save('uno');
	await app.stroke([500, 450], [800, 480]);
	const two = await app.save();
	expect([one.shapes.length, two.shapes.length]).toEqual([1, 2]);
	return { one, two };
}

test('the welcome offers to carry on first, and does', async ({ app, page }) => {
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
	const autosaved = () => page.evaluate(() => new Promise<number>(resolve => {
		const request = indexedDB.open('keyval-store');
		request.onsuccess = () => {
			const db = request.result;
			if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
			const get = db.transaction('keyval').objectStore('keyval').getAllKeys(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
			get.onsuccess = () => { db.close(); resolve(get.result.length); };
		};
	}));
	await expect.poll(autosaved, { timeout: 15_000 }).toBeGreaterThan(0);

	await page.reload();
	const home = page.getByRole('dialog');
	await expect(home.locator('.nu-first')).toHaveText('Continuar trabajo anterior');
	await expect(home.getByRole('button', { name: 'Empezar a dibujar', exact: true })).toBeVisible();
	await app.button('Continuar trabajo anterior').click();
	await expect(home).toHaveCount(0);
	expect((await app.save('seguido')).shapes).toHaveLength(1);
});

test('the gallery shows the drawings chosen, finds one by its name and opens it; opening another loses nothing of the first', async ({ app, page }) => {
	const { one, two } = await twoDrawings(app);
	await page.reload();
	await app.button('Cargar archivo').click();
	const gallery = page.getByRole('dialog');
	await pick(page, () => app.button('Elegir varios .dior').click(), { 'uno.dior': one, 'dos.dior': two });
	await expect(gallery.locator('.nu-sheet-key')).toHaveCount(2);

	await gallery.getByRole('searchbox').fill('dos');
	await expect(gallery.locator('.nu-sheet-key')).toHaveCount(1);
	await app.button('dos').click();
	await expect(gallery).toHaveCount(0);
	await app.canvasInReach();
	const again = await app.save();
	expect(again.shapes).toEqual(two.shapes);

	// the other one, from the same gallery
	await page.keyboard.press('Control+o');
	await expect(gallery.locator('.nu-sheet-key')).toHaveCount(2);
	await app.button('uno').click();
	await expect(gallery).toHaveCount(0);
	await app.canvasInReach();
	expect((await app.save()).shapes).toEqual(one.shapes);
});

for (const [name, viewport] of Object.entries({ 'lying down': { width: 1180, height: 820 }, upright: { width: 820, height: 1180 } })) test.describe(`on an iPad ${name}`, () => {
	test.use({ viewport });
	for (const isExample of [true, false]) test(isExample ? 'the example scene is seen whole' : 'a drawing of anybody opens as always, at its own size', async ({ app, page }) => {
		/** How far the coat of the witch is from the right edge (px): only she wears that colour. */
		const room = () => app.canvas.evaluate(c => {
			const { width, height, clientWidth } = c as HTMLCanvasElement, copy = document.createElement('canvas'), ctx = copy.getContext('2d')!;
			copy.width = width; copy.height = height; ctx.drawImage(c as HTMLCanvasElement, 0, 0);
			const { data } = ctx.getImageData(0, 0, width, height);
			let last = -1;
			for (let i = 0; i < data.length; i += 4) if (data[i] > 90 && data[i] < 150 && data[i + 1] < 70 && data[i + 2] > 60 && data[i + 2] < 110 && data[i] - data[i + 2] > 15) last = Math.max(last, (i / 4) % width);
			return last < 0 ? null : Math.round((width - last) * clientWidth / width);
		});
		await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
		await app.open();
		if (isExample) await app.button('Escena de ejemplo').click();
		else await app.openFile('mio.dior', { ...await (await page.request.get('/examples/diorame_onboarding.dior')).json(), projectName: 'mio' });
		await app.canvasInReach();
		if (isExample) await expect.poll(room).toBeGreaterThan(30);
		// The same scene, cut by the edge
		else await expect.poll(async () => await app.colours() > 3 && ((await room()) ?? 0) < 3).toBe(true);
	});
});

test('the frame of the format is not seen behind the gallery, and comes back', async ({ app, page }) => {
	await app.startDrawing();
	await page.locator('.nu [data-key=format]').first().click();
	await app.button('1:1').click();
	await page.keyboard.press('Escape');
	/** The ink there is across the middle of an empty sheet: only the two sides of the frame. */
	const sides = () => app.canvas.evaluate(c => {
		const { width, height } = c as HTMLCanvasElement, copy = document.createElement('canvas'), ctx = copy.getContext('2d')!;
		copy.width = width; copy.height = height; ctx.drawImage(c as HTMLCanvasElement, 0, 0);
		const { data } = ctx.getImageData(0, Math.round(height / 3), width, 1);
		let n = 0;
		for (let i = 0; i < data.length; i += 4) if (data[i] < 90) n++;
		return n;
	});
	await expect.poll(sides).toBeGreaterThan(0);
	await page.keyboard.press('Control+o');
	await expect.poll(sides).toBe(0);
	await page.keyboard.press('Escape');
	await expect.poll(sides).toBeGreaterThan(0);
});

test('Escape closes the gallery and leaves the welcome; Más goes and comes back', async ({ app, page }) => {
	await app.open();
	await app.button('Más').click();
	await app.button('Créditos de sonido').click();
	await expect(page.getByText('Pixabay')).toBeVisible();
	await app.button('Volver').click();
	await app.button('Cargar archivo').click();
	await expect(page.getByRole('searchbox')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('searchbox')).toHaveCount(0);
	await expect(app.button('Empezar a dibujar')).toBeVisible();
	await app.button('English').click();
	await expect(app.button('Start drawing')).toBeVisible();
});

/** A real folder, the browser's own, in the place of the one the system's dialog would give. */
async function folder(page: Page, drawings: Record<string, object>) {
	await page.evaluate(async drawings => {
		const top = await (await navigator.storage.getDirectory()).getDirectoryHandle('Dibujos', { create: true });
		for (const [path, content] of Object.entries(drawings)) {
			const names = path.split('/');
			let dir = top;
			for (const name of names.slice(0, -1)) dir = await dir.getDirectoryHandle(name, { create: true });
			const file = await (await dir.getFileHandle(names[names.length - 1], { create: true })).createWritable();
			await file.write(JSON.stringify(content));
			await file.close();
		}
		Object.assign(window, { showDirectoryPicker: async () => top });
	}, drawings);
}
const inFolder = (page: Page, path: string) => page.evaluate(async path => {
	let dir = await navigator.storage.getDirectory();
	for (const name of path.split('/')) dir = await dir.getDirectoryHandle(name);
	const names: string[] = [];
	for await (const name of (dir as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
	return names.sort();
}, path);

test('a folder shows its own drawings, and the ones inside it as folders; what is renamed or discarded stays in the folder it is in', async ({ app, page }) => {
	const { one, two } = await twoDrawings(app);
	await folder(page, { 'faro.dior': one, 'Bocetos/mano.dior': one, 'Bocetos/perro.dior': two, 'Bocetos/Viejos/casa.dior': one, '_descartados/fuera.dior': one });
	await page.keyboard.press('Control+o');
	const gallery = page.getByRole('dialog'), names = gallery.locator('.nu-sheet-name b'), folders = gallery.locator('.nu-gallery-subs');
	const tall = () => gallery.evaluate((e: HTMLElement) => e.offsetHeight), first = await tall();
	await app.button('Elegir carpeta').click();
	await expect(names).toHaveText(['faro']);
	await expect(folders).toHaveText('Bocetos');

	await app.button('Carpeta Bocetos').click();
	await expect(names).toHaveText([/^(mano|perro)$/, /^(mano|perro)$/]);
	await expect(folders).toHaveText('Viejos');
	await gallery.getByRole('searchbox').fill('casa');
	await expect(gallery.getByText('Nada coincide con «casa»')).toBeVisible();
	await gallery.getByRole('searchbox').fill('mano');
	await expect(names).toHaveText(['mano']);
	expect(await tall()).toBe(first);

	await app.button('Más acciones').click();
	await gallery.getByRole('menuitem', { name: 'Renombrar' }).click();
	await gallery.getByRole('textbox', { name: 'mano' }).fill('guante');
	await page.keyboard.press('Enter');
	await gallery.getByRole('searchbox').fill('');
	await expect(names.filter({ hasText: 'guante' })).toHaveCount(1);
	await gallery.locator('.nu-sheet-key', { hasText: 'guante' }).getByRole('button', { name: 'Más acciones' }).click();
	await gallery.getByRole('menuitem', { name: 'Mover a descartados' }).click();
	await expect(names).toHaveText(['perro']);
	expect(await inFolder(page, 'Dibujos/Bocetos')).toEqual(['Viejos', '_descartados', 'perro.dior']);
	expect(await inFolder(page, 'Dibujos/Bocetos/_descartados')).toEqual(['guante.dior']);

	await app.button('Volver a Dibujos').click();
	await expect(names).toHaveText(['faro']);
	await app.button('Carpeta Bocetos').click();
	await expect(names).toHaveText(['perro']);
	// opened again, by the chosen one
	await page.keyboard.press('Escape');
	await expect(gallery).toHaveCount(0);
	await page.keyboard.press('Control+o');
	await expect(names).toHaveText(['faro']);
	await app.button('Carpeta Bocetos').click();
	await app.button('perro').click();
	await expect(gallery).toHaveCount(0);
	expect((await app.save()).shapes).toEqual(two.shapes);
});

test('the gallery stays until the drawing has been read; while that takes long it is aside, and back if the file is no good', async ({ app, page }) => {
	const { one } = await twoDrawings(app);
	let hold = 700;
	await page.route(/diorLoad\.worker/, async route => { await new Promise(resolve => setTimeout(resolve, hold)); await route.continue(); });
	await page.keyboard.press('Control+o');
	const gallery = page.getByRole('dialog');
	await pick(page, () => app.button('Elegir varios .dior').click(), { 'uno.dior': one, 'roto.dior': { nothing: true } });
	await app.button('uno').click();
	await page.waitForTimeout(300);
	await expect(app.button('uno')).toBeVisible();
	await expect(gallery).toHaveCount(0);
	expect((await app.save()).shapes).toEqual(one.shapes);

	hold = 2500;
	await page.keyboard.press('Control+o');
	await app.button('roto').click();
	await expect(gallery).toHaveCount(0);
	await expect(app.button('roto')).toBeVisible();
	await expect(page.getByText('Este archivo no es un proyecto de Diorame')).toBeVisible();
});
