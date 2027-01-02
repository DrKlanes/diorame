// The help of the new interface is tried on the drawing itself: whatever is done in it, and however it ends, the drawing, its history and whether it
// was saved are those of before; and nobody downloads it without asking for it.
import type { Page } from '@playwright/test';
import { test, expect, contentOf, interfaceBefore, onDay, type App } from './app';

const isHelp = (url: string) => /\/assets\/(Help-|help\/)/.test(url);
const card = (page: Page) => page.locator('.nu-help-card');
const heading = (page: Page) => card(page).getByRole('heading');
const file = (page: Page, id: string) => page.locator(`.nu-file [data-key=${id}]`);

async function enter(app: App, page: Page) {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
}
async function openMap(page: Page) {
	await file(page, 'file').click();
	await file(page, 'help').click();
	await expect(heading(page)).toHaveText('Ayuda');
}
async function openRound(page: Page, first = 'Blob') {
	await openMap(page);
	await card(page).getByRole('button', { name: /^Recorrido/ }).click();
	await expect(heading(page)).toHaveText(first);
	// A step takes up what it finds a moment after it is there: no hand is as fast as these.
	await page.waitForTimeout(200);
}
/** Where there is no card. */
const TRIED = [[900, 300], [1080, 320]] as [[number, number], [number, number]];
const ROUND = ['Blob', 'Sus opciones', 'Cambiar una tinta', 'La luz', 'Capas', 'Espacio', 'Y ahora, Cine', 'Cámaras', 'El visor'];
/** What there is to keep, as it can be seen from outside: the file, how much can be undone and redone, and the mark of saved. */
async function kept(page: Page) {
	return { saved: await file(page, 'save').getAttribute('data-saved'), undo: await file(page, 'undo').isEnabled(), redo: await file(page, 'redo').isEnabled() };
}
/** What the autosave holds: how many shapes, 0 with none. */
const autosaved = (page: Page) => page.evaluate(() => new Promise<number>(resolve => {
	const request = indexedDB.open('keyval-store');
	request.onsuccess = () => {
		const db = request.result;
		if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(0); return; }
		const get = db.transaction('keyval').objectStore('keyval').getAll(IDBKeyRange.bound('diorame-copy:', 'diorame-copy:\uffff'));
		get.onsuccess = () => { db.close(); resolve(get.result[0]?.shapes.length ?? 0); };
	};
}));
const same = (dior: { shapes: unknown[]; totalLayers: number; postProcessingEnabled: object }) => JSON.stringify([dior.shapes, dior.totalLayers, dior.postProcessingEnabled]);

for (const unsaved of [false, true]) test(`left halfway in DRAW, all is as it was, ${unsaved ? 'with' : 'without'} changes to save`, async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes');
	if (unsaved) await app.stroke([500, 450], [760, 480]);
	const before = await kept(page);
	expect(before.saved).toBe(unsaved ? 'unsaved' : 'saved');

	await openRound(page);
	await app.stroke(...TRIED);
	await expect(heading(page)).toHaveText('Sus opciones');
	await page.locator('[data-option=symmetry]').click();
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);

	expect(await kept(page)).toEqual(before);
	const after = await app.save();
	expect(after.shapes).toHaveLength(unsaved ? 2 : 1);
	if (!unsaved) expect(same(after)).toBe(same(first));
	// Undoing goes back over what was drawn before the help, and no further.
	for (let i = 0; i < after.shapes.length; i++) await file(page, 'undo').click();
	await expect(file(page, 'undo')).toBeDisabled();
});

for (const stays of [true, false]) test(`the whole round, ${stays ? 'staying in CINEMA' : 'and back to DRAW'}`, async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes'), before = await kept(page);
	await openRound(page);
	await app.stroke(...TRIED);
	for (const name of ROUND.slice(1)) {
		await expect(heading(page)).toHaveText(name);
		await page.keyboard.press('ArrowRight');
	}
	for (let i = ROUND.length + 1; i <= 13; i++) {
		await expect(card(page).getByRole('img', { name: `${i}/13` })).toBeVisible();
		await page.keyboard.press('ArrowRight');
	}
	await expect(heading(page)).toHaveText('Hasta aquí');
	await app.button(stays ? 'Seguir en Cine' : 'Volver a Dibujar').click();
	await expect(card(page)).toHaveCount(0);
	await expect(page.locator(`.nu-modes [data-key=${stays ? 'cinematic' : 'drawing'}]`)).toHaveAttribute('aria-pressed', 'true');
	expect((await kept(page)).saved).toBe(before.saved);
	expect(same(await app.save())).toBe(same(first));
});

test('left halfway in CINEMA, what was turned on goes', async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes');
	await page.locator('.nu-modes [data-key=cinematic]').click();
	await openRound(page, 'Cámaras');
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('ArrowRight');
	await page.locator('[data-fx=vignette]').click();
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);
	await expect(file(page, 'save')).toHaveAttribute('data-saved', 'saved');
	expect(same(await app.save())).toBe(same(first));
});

test('reloading in the middle brings back the drawing from before, with what was not saved', async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	await app.stroke([500, 450], [760, 480]);
	await openRound(page);
	await app.stroke(...TRIED);
	await expect(heading(page)).toHaveText('Sus opciones');
	// Written while the stroke of the help is there: the two of before.
	await expect.poll(() => autosaved(page), { timeout: 15_000 }).toBe(2);
	await page.reload();
	await app.button('Continuar trabajo anterior').click();
	await app.canvasInReach();
	expect((await app.save('recuperado')).shapes).toHaveLength(2);
});

test('nothing is saved, opened or exported in the middle, and a file from outside closes the help first', async ({ app, page }) => {
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	const first = await app.save('antes');
	await openRound(page);
	await app.stroke(...TRIED);
	const downloads: string[] = [];
	page.on('download', d => downloads.push(d.suggestedFilename()));
	for (const keys of ['Control+s', 'Control+Shift+s', 'Control+o', 'Control+e', 'Control+Shift+e', 'Shift+?']) await page.keyboard.press(keys);
	await page.waitForTimeout(600);
	await expect(page.getByRole('dialog')).toHaveCount(1);
	await expect(card(page)).toBeVisible();
	expect(downloads).toEqual([]);

	const other = { ...first, projectName: 'otro', shapes: [...first.shapes, ...first.shapes, ...first.shapes] };
	await page.evaluate(content => {
		const data = new DataTransfer();
		data.items.add(new File([content], 'otro.dior'));
		for (const kind of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(kind, { dataTransfer: data, bubbles: true, cancelable: true }));
	}, JSON.stringify(other));
	await expect(card(page)).toHaveCount(0);
	await expect(page.locator('.nu-name input')).toHaveValue('otro');
	expect((await app.save()).shapes).toHaveLength(3);
});

test('on an empty sheet the round brings a scene, and takes it away', async ({ app, page }) => {
	await enter(app, page);
	const before = await kept(page), picture = () => app.canvas.evaluate(c => (c as HTMLCanvasElement).toDataURL()), blank = await picture();
	await openRound(page);
	await expect.poll(() => app.colours()).toBeGreaterThan(3);
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);
	await expect.poll(async () => await picture() === blank).toBe(true);
	expect(await kept(page)).toEqual(before);
	await app.stroke([500, 300], [760, 330]);
	const dior = await app.save('mio');
	expect([dior.shapes.length, dior.totalLayers]).toEqual([1, 1]);
});

/** The sheet that is chosen, of how many: '8/8' is the one in front. */
const chosenOf = (page: Page) => page.evaluate(() => `${Number(document.querySelector<HTMLElement>('.nu-sheet[aria-pressed=true]')?.dataset.sheet) + 1}/${document.querySelectorAll('.nu-sheet').length}`);
/** What the canvas shows at a point of the screen. */
const inkAt = (page: Page, x: number, y: number) => page.evaluate(([x, y]) => {
	const c = document.elementsFromPoint(x, y).find(el => el.matches('[data-drawing-canvas]')) as HTMLCanvasElement, r = c.getBoundingClientRect(), dot = new OffscreenCanvas(1, 1).getContext('2d')!;
	dot.drawImage(c, -(x - r.left) * c.width / r.width, -(y - r.top) * c.height / r.height);
	return [...dot.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}, [x, y]);
async function patch(page: Page, x: number, y: number, r: number) {
	await page.mouse.move(x + r, y);
	await page.mouse.down();
	for (let i = 1; i <= 24; i++) await page.mouse.move(x + r * Math.cos(i / 24 * 2 * Math.PI), y + r * Math.sin(i / 24 * 2 * Math.PI));
	await page.mouse.up();
}

test('what is drawn in the round is seen: on a layer of its own, in front, that each step works with and that goes with it', async ({ app, page }) => {
	await enter(app, page);
	const picture = () => app.canvas.evaluate(c => (c as HTMLCanvasElement).toDataURL()), blank = await picture();
	await openRound(page);
	await expect.poll(() => chosenOf(page)).toBe('8/8');
	// To have made it is not to have done anything.
	await page.waitForTimeout(1500);
	await expect(heading(page)).toHaveText('Blob');
	await patch(page, 1000, 300, 90);
	expect(Math.max(...await inkAt(page, 1000, 300))).toBeLessThan(40);
	await expect(heading(page)).toHaveText('Sus opciones');
	await page.keyboard.press('ArrowRight');

	await expect(heading(page)).toHaveText('Cambiar una tinta');
	await page.waitForTimeout(200);
	await page.mouse.move(page.viewportSize()!.width - 40, page.viewportSize()!.height - 30);
	await page.waitForTimeout(500);
	const red = (await app.button('Rojo').boundingBox())!;
	await page.mouse.move(red.x + red.width / 2, red.y + red.height / 2);
	await page.mouse.down();
	for (const [x, y] of [[1100, 450], [1000, 300]]) await page.mouse.move(x, y, { steps: 8 });
	await page.waitForTimeout(100);
	await page.mouse.up();
	await expect(heading(page)).toHaveText('La luz');
	const [r, g] = await inkAt(page, 1000, 300);
	expect(r - g).toBeGreaterThan(80);
	await page.keyboard.press('ArrowRight');
	await expect(heading(page)).toHaveText('Capas');
	await page.keyboard.press('ArrowRight');

	await expect(heading(page)).toHaveText('Espacio');
	await page.waitForTimeout(600);
	const mark = (i: number) => page.locator('.nu-mark').nth(i).boundingBox().then(b => b!.y + b!.height / 2), from = (await page.locator('.nu-mark').nth(7).boundingBox())!;
	expect(await mark(6) - await mark(7)).toBeGreaterThan(12);
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
	await page.mouse.down();
	await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 - 30, { steps: 8 });
	await page.mouse.up();
	await expect(heading(page)).toHaveText('Y ahora, Cine');
	await page.waitForTimeout(200);
	await app.button('Ir a Cine').click();
	for (let i = 8; i <= 12; i++) {
		await expect(card(page).getByRole('img', { name: `${i}/13` })).toBeVisible({ timeout: 8000 });
		await page.keyboard.press('ArrowRight');
	}
	// In CINEMA, next to the one behind: raised as it was, it would fill the screen.
	await expect(heading(page)).toHaveText('Fijar una capa');
	await page.waitForTimeout(600);
	expect(await chosenOf(page)).toBe('8/8');
	expect(await mark(6) - await mark(7)).toBeLessThan(5);
	await page.locator('.nu-crown [data-key=pin]').click();
	await expect(heading(page)).toHaveText('Hasta aquí');
	await app.button('Volver a Dibujar').click();
	await expect(card(page)).toHaveCount(0);
	expect(await chosenOf(page)).toBe('1/1');
	await expect.poll(async () => await picture() === blank).toBe(true);
	expect(await autosaved(page)).toBe(0);
});

test('with no room for one more layer, the round is drawn on the front one, and it ends where one was', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.open();
	const patchAt = (layer: number) => ({ id: `p${layer}`, color: '#387fba', zIndex: layer * -150, isEraser: false, isDrawInside: false, isDrawBehind: false, points: [[-300, -200], [300, -200], [300, 200], [-300, 200]].map(([x, y]) => ({ x: x + layer * 8, y: y + layer * 8, pressure: .5 })) });
	await app.openFile('diez.dior', { version: '3.0', projectName: 'diez', totalLayers: 10, shapes: Array.from({ length: 10 }, (_, i) => patchAt(i)) });
	await expect.poll(() => chosenOf(page)).toBe('1/10');
	const first = await app.save();
	await openRound(page);
	expect(await chosenOf(page)).toBe('10/10');
	await patch(page, 1000, 300, 90);
	expect(Math.max(...await inkAt(page, 1000, 300))).toBeLessThan(40);
	await expect(heading(page)).toHaveText('Sus opciones');
	await page.keyboard.press('Escape');
	await expect(card(page)).toHaveCount(0);
	expect(await chosenOf(page)).toBe('1/10');
	expect(same(await app.save())).toBe(same(first));
});

test('without the scene, it is done on what there is; and with Animation on there is only the map', async ({ app, page }) => {
	await page.route('**/diorame_onboarding.dior', route => route.abort());
	await enter(app, page);
	await openRound(page);
	await page.keyboard.press('Escape');
	await file(page, 'file').click();
	await file(page, 'animation').click();
	await openMap(page);
	await expect(card(page).getByRole('button', { name: /^Recorrido/ })).toHaveCount(0);
});

// Until its day, the letter goes in the place of the offer (newInterfaceLetter.spec.ts).
const AFTER_THE_LETTER = '2027-03-01T10:00';

test('it is offered once, after «Empezar a dibujar», and leaves the sheet to draw on', async ({ app, page }) => {
	await onDay(page, AFTER_THE_LETTER);
	await page.addInitScript(() => { if (!sessionStorage.getItem('again')) for (const key of ['diorame-letter-seen', 'diorame-help-offered', 'diorame-onboarding-seen', 'diorame-tour-seen']) localStorage.removeItem(key); sessionStorage.setItem('again', '1'); });
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(heading(page)).toHaveText('Una vuelta por Diorame');
	await expect(page.locator('video')).toHaveCount(0);
	// The welcome takes a moment to fade out, and until then it is what takes the pointer
	await expect.poll(() => page.evaluate(() => document.elementFromPoint(400, 200)?.tagName)).toBe('CANVAS');
	await app.stroke([400, 200], [440, 230]);
	// The first stroke answers for it
	await expect(card(page)).toHaveCount(0);
	const download = page.waitForEvent('download');
	await page.keyboard.press('Control+s');
	await page.getByRole('dialog').getByRole('textbox').fill('primero');
	await page.getByRole('button', { name: 'Guardar', exact: true }).last().click();
	expect(JSON.parse((await contentOf(await download)).toString('utf8')).shapes).toHaveLength(1);
	await page.reload();
	await app.button('Empezar a dibujar').click();
	await app.canvasInReach();
	await page.waitForTimeout(800);
	await expect(card(page)).toHaveCount(0);
});

test('it can also be said no to', async ({ app, page }) => {
	await onDay(page, AFTER_THE_LETTER);
	await page.addInitScript(() => { localStorage.setItem('diorame-interfaz', 'nueva'); localStorage.removeItem('diorame-help-offered'); localStorage.removeItem('diorame-letter-seen'); });
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(heading(page)).toHaveText('Una vuelta por Diorame');
	await app.button('Ahora no').click();
	await expect(card(page)).toHaveCount(0);
});

test('the round begins from the offer, on an empty sheet', async ({ app, page }) => {
	await onDay(page, AFTER_THE_LETTER);
	await page.addInitScript(() => { localStorage.setItem('diorame-interfaz', 'nueva'); localStorage.removeItem('diorame-help-offered'); localStorage.removeItem('diorame-letter-seen'); });
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(heading(page)).toHaveText('Una vuelta por Diorame');
	await card(page).getByRole('button', { name: 'Empezar', exact: true }).click();
	// The scene it brings is not the first stroke, that would put the offer away and the round with it
	await expect(heading(page)).toHaveText('Blob');
});

test('who does not open it downloads nothing of it, and the effects wait for CINEMA', async ({ app, page }) => {
	const asked: string[] = [];
	page.on('request', r => { if (isHelp(r.url())) asked.push(r.url()); });
	await enter(app, page);
	await app.stroke([500, 300], [760, 330]);
	await page.locator('.nu-modes [data-key=cinematic]').click();
	await page.waitForTimeout(3000);
	expect(asked).toEqual([]);
	await page.locator('.nu-modes [data-key=drawing]').click();
	await openMap(page);
	await page.waitForTimeout(500);
	expect(asked.length).toBeGreaterThan(1);
	expect(asked.filter(url => /vignette|grunge|glow/.test(url))).toEqual([]);
});

test('with ?interfaz=actual, all is as it was before and nothing of the help is asked for', async ({ app, page }) => {
	const asked: string[] = [];
	page.on('request', r => { if (isHelp(r.url()) || /NewInterface/.test(r.url())) asked.push(r.url()); });
	await onDay(page, '2027-02-28T10:00');
	await page.addInitScript(() => { for (const key of ['diorame-tour-seen', 'diorame-help-offered', 'diorame-letter-seen']) localStorage.removeItem(key); });
	await interfaceBefore(page);
	await app.open();
	await app.button('Empezar a dibujar').click();
	await expect(page.locator('video[src*="tour"], [aria-label*="Tour"], [role=dialog]').first()).toBeVisible();
	await page.waitForTimeout(2000);
	expect(asked).toEqual([]);
	await expect(card(page)).toHaveCount(0);
});
