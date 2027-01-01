// The gradient under the pen, in the new interface: what is seen while drawing is what stays.
import type { Page } from '@playwright/test';
import { atRelease, test, expect, type App } from './app';

const picture = (app: App) => app.canvas.evaluate((c: HTMLCanvasElement) => { const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; s.getContext('2d')!.drawImage(c, 0, 0); return s.toDataURL(); });
/** Pixels that differ between two pictures, by more than what the two ways of adding up a gradient round to. */
const apart = (page: Page, a: string, b: string) => page.evaluate(async urls => {
	const [p, q] = await Promise.all(urls.map(async url => {
		const image = await createImageBitmap(await (await fetch(url)).blob()), s = new OffscreenCanvas(image.width, image.height), g = s.getContext('2d')!;
		g.drawImage(image, 0, 0);
		return g.getImageData(0, 0, s.width, s.height).data;
	}));
	let n = 0;
	for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 10) n++;
	return n;
}, [a, b]);
const still = (page: Page) => page.waitForTimeout(400);

async function begin(app: App, page: Page) {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.button('Rojo').click();
}
const finish = (page: Page, name: string) => page.locator(`[data-station=${name}]`).evaluate(g => (g as unknown as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));

/** Round and round from (300, 300), and what was seen just before letting go. */
async function loop(page: Page, samples: number, hold: number) {
	await page.mouse.move(300, 300);
	const live = await atRelease(page);
	await page.mouse.down();
	for (let i = 1; i <= samples; i++) await page.mouse.move(300 + (70 + i / 12) * Math.sin(i / 6), 300 + (70 + i / 9) * (1 - Math.cos(i / 6)));
	await page.waitForTimeout(hold);
	await page.mouse.up();
	await still(page);
	return live();
}

for (const tool of ['Pincel', 'Blob']) for (const look of ['gradient', 'fade']) for (const symmetry of [false, true]) test(`${tool}, ${look}${symmetry ? ', with symmetry' : ''}: short, held into a shape and long, it is painted as it stays`, async ({ app, page }) => {
	await begin(app, page);
	await app.button(tool).click();
	await finish(page, look);
	await expect(page.locator(`[data-station=${look}]`)).toHaveAttribute('aria-pressed', 'true');
	if (symmetry) await page.getByRole('button', { name: /^Simetría/ }).evaluate(b => (b as HTMLElement).click());
	for (const [samples, hold] of [[38, 100], [38, 1000], [420, 100]]) {
		await page.mouse.move(300, 300);
		await app.canvasInReach();
		await still(page);
		const before = await picture(app), live = await loop(page, samples, hold), left = await picture(app);
		expect(await apart(page, before, left), `${samples} ${hold}`).toBeGreaterThan(1500);
		// A long one is painted by stretches: here and there, a soft px of its edge where two of them meet. On each side.
		expect(await apart(page, live, left), `${samples} ${hold}`).toBeLessThan(symmetry ? 80 : 40);
		await page.keyboard.press('Control+z');
		if (hold > 500) await page.keyboard.press('Control+z');
	}
});

const DIAL = { x: 1366 - 216, y: 900 - 216 };
const SAMPLE = [1320, 854] as const;
const isOut = (page: Page) => page.locator('.nu-dial').evaluate(d => d.hasAttribute('data-open'));
/** The palette opens under the mouse, and its dial when the loaded colour is pressed. */
const openDial = async (page: Page) => { await page.mouse.move(...SAMPLE); await page.waitForTimeout(300); if (!(await isOut(page))) await page.mouse.click(...SAMPLE); await expect(page.locator('.nu-dial')).toHaveAttribute('data-open'); await page.waitForTimeout(300); };
const press = async (page: Page, id: string) => { await openDial(page); await page.locator(`[data-spread=${id}]`).click(); await expect(page.locator(`[data-spread=${id}]`)).toHaveAttribute('aria-pressed', 'true'); };
const dragDial = async (page: Page, from: [number, number], to: [number, number]) => {
	await openDial(page);
	await page.mouse.move(DIAL.x + from[0], DIAL.y + from[1]);
	await page.mouse.down();
	await page.mouse.move(DIAL.x + to[0], DIAL.y + to[1], { steps: 8 });
	await page.mouse.up();
};
const away = async (app: App, page: Page) => { await page.mouse.move(300, 300); await app.canvasInReach(); await still(page); };
/** The part of the paper with the first shape. */
const corner = (app: App) => app.canvas.evaluate((c: HTMLCanvasElement) => { const s = document.createElement('canvas'), k = c.width / c.clientWidth; s.width = 260 * k; s.height = 200 * k; s.getContext('2d')!.drawImage(c, -100 * k, -80 * k); return s.toDataURL(); });

for (const [name, keys] of [['radial', ['radial']], ['the whole layer', ['layer']], ['the whole layer, radial', ['layer', 'radial']]] as const) for (const tool of ['Pincel', 'Blob']) test(`${tool}, ${name}: painted as it stays, and nothing of what is there moves until it is let go`, async ({ app, page }) => {
	await begin(app, page);
	await app.button(tool).click();
	await finish(page, tool === 'Blob' ? 'fade' : 'gradient');
	for (const key of keys) await press(page, key);
	if (keys[keys.length - 1] === 'radial') await dragDial(page, [0, 0], [-24, -18]);
	// The first of the layer has only its own light, on both sides of the symmetry.
	const symmetry = () => page.getByRole('button', { name: /^Simetría/ }).evaluate(b => (b as HTMLElement).click());
	await symmetry();
	for (const samples of [38, 420]) {
		await away(app, page);
		const live = await loop(page, samples, 100), left = await picture(app);
		expect(await apart(page, live, left), `alone, ${samples}`).toBeLessThan(80);
		await page.keyboard.press('Control+z');
	}
	await symmetry();
	// Between two that are there already: no end moves.
	await app.stroke([140, 120], [330, 240]);
	await app.stroke([820, 640], [980, 700]);
	await away(app, page);
	const live = await loop(page, 60, 100);
	expect(await apart(page, live, await picture(app)), 'between').toBeLessThan(40);
	// And past them: they stay as they are until it is let go. Then, over the whole layer, the light is another.
	const before = await corner(app);
	await page.mouse.move(700, 100);
	await page.mouse.down();
	await page.mouse.move(1290, 90, { steps: 30 });
	await page.waitForTimeout(100);
	expect(await corner(app)).toBe(before);
	await page.mouse.up();
	await still(page);
	if (keys[0] === 'layer') expect(await corner(app)).not.toBe(before); else expect(await corner(app)).toBe(before);
});

test('the switches and the dial: only with a gradient, one undo step each, for every layer, saved and opened again in either interface', async ({ app, page }) => {
	await begin(app, page);
	await app.stroke([200, 200], [420, 330]);
	await app.stroke([600, 300], [900, 520]);
	await page.mouse.move(1300, 840);
	await expect(app.button('Toda la capa')).toBeHidden();
	await finish(page, 'gradient');
	await openDial(page);
	for (const name of ['Por forma', 'Toda la capa', 'Lineal', 'Radial']) await expect(app.button(name)).toBeVisible();
	await expect(app.button('Por forma')).toHaveAttribute('aria-pressed', 'true');
	await expect(app.button('Lineal')).toHaveAttribute('aria-pressed', 'true');

	const seen: string[] = [], look = async () => { await away(app, page); const now = await picture(app); for (const old of seen) expect(await apart(page, old, now)).toBeGreaterThan(300); seen.push(now); };
	await look();
	await press(page, 'layer');
	await look();
	await press(page, 'radial');
	await look();
	// The ball is the light; the rim, the intensity, and not the ball.
	await dragDial(page, [0, 0], [30, -20]);
	await look();
	await dragDial(page, [-65, 0], [0, -65]);
	await look();
	const saved = await app.save('Luz'), light = saved.layerGradParams[0];
	expect(light).toMatchObject({ whole: true, radial: true, intensity: .5, lightX: .52, lightY: -.34 });
	for (let i = seen.length - 2; i >= 0; i--) {
		await page.keyboard.press('Control+z');
		await still(page);
		expect(await picture(app), `undone to ${i}`).toBe(seen[i]);
	}
	for (let i = 1; i < seen.length; i++) await page.keyboard.press('Control+Shift+z');
	await still(page);
	expect(await picture(app)).toBe(seen[seen.length - 1]);

	for (const way of ['nueva', 'actual']) {
		const other = await app.tab();
		await other.page.addInitScript(to => localStorage.setItem('diorame-interfaz', to), way);
		await other.open();
		await other.openFile('Luz.dior', saved);
		await still(other.page);
		await other.page.waitForTimeout(600);
		await expect(other.page.locator('[data-spread]')).toHaveCount(way === 'nueva' ? 4 : 0);
		// The file keeps the outlines to a thousandth: with any gradient, a px or two of an edge.
		expect(await apart(page, seen[seen.length - 1], await picture(other)), way).toBeLessThan(10);
		expect((await other.save()).layerGradParams).toEqual(saved.layerGradParams);
		await other.page.close();
	}

	// «Aplicar a todas»: the light of the layer in hand, and each change after it, in every layer.
	await app.button('Añadir capa').first().click();
	await app.button('Ir a capa 1').first().click();
	await openDial(page);
	await page.locator('[data-station=all]').click();
	const both = async () => { const all = (await app.save()).layerGradParams; expect(all[1]).toEqual(all[0]); return all[0]; };
	expect(await both()).toEqual(light);
	await press(page, 'shape');
	expect(await both()).toEqual({ ...light, whole: undefined });
	await press(page, 'linear');
	expect(await both()).toEqual({ ...light, whole: undefined, radial: undefined });
	await page.keyboard.press('Control+z');
	expect(await both()).toEqual({ ...light, whole: undefined });
});

test('the finish is chosen with its signs, and the dial comes out when it is asked for', async ({ app, page }) => {
	await begin(app, page);
	const sign = (id: string) => page.locator(`[data-station=${id}]`), sample = page.locator('.nu-palette [data-loaded]'), dial = page.locator('.nu-dial');
	const chosen = async (id: string) => { for (const other of ['flat', 'gradient', 'fade']) await expect(sign(other)).toHaveAttribute('aria-pressed', String(other === id)); };
	const pull = async (x: number, y: number) => { await page.mouse.move(...SAMPLE); await page.mouse.down(); await page.mouse.move(SAMPLE[0] + x, SAMPLE[1] + y, { steps: 6 }); };
	const light = async () => (await app.save()).layerGradParams[0] as { angle: number };
	await app.stroke([200, 200], [420, 330]);
	await app.save('Luz');

	// Flat: the loaded colour is only a sample.
	await page.mouse.move(...SAMPLE);
	await page.waitForTimeout(400);
	await expect(sample).not.toHaveAttribute('role', 'button');
	await page.mouse.click(...SAMPLE);
	await chosen('flat');
	await pull(-80, -60);
	await page.mouse.up();
	await chosen('flat');
	await expect(dial).not.toHaveAttribute('data-open');

	// A sign brings it out, the one that was chosen too; the sample puts it away and brings it back, and changes nothing.
	await page.mouse.move(...SAMPLE);
	await page.waitForTimeout(400);
	await sign('gradient').click();
	await chosen('gradient');
	await expect(dial).toBeVisible();
	const before = await light();
	await expect(sample).toHaveAttribute('aria-expanded', 'true');
	await page.mouse.click(...SAMPLE);
	await expect(dial).toBeHidden();
	await expect(sample).toHaveAttribute('aria-expanded', 'false');
	await expect(page.locator('.nu-keys')).toHaveCount(0);
	await sign('gradient').click();
	await expect(dial).toBeVisible();
	await sign('fade').click();
	await chosen('fade');
	await expect(dial).toBeVisible();
	await page.mouse.click(...SAMPLE);
	await chosen('fade');
	await sign('gradient').click();
	expect(await light()).toEqual(before);

	// It goes with the palette, and does not come back with it. Pulled, the sample shows it.
	await away(app, page);
	await expect(dial).toBeHidden();
	await page.mouse.move(...SAMPLE);
	await page.waitForTimeout(400);
	await expect(dial).toBeHidden();
	await pull(-80, 10);
	await expect(dial).toBeVisible();
	await page.mouse.up();
	expect((await light()).angle).not.toBe(before.angle);
	await sign('flat').click();
	await expect(dial).toBeHidden();

	// The same with the keyboard. What the signs are painted with is not the ink's.
	const signs = () => page.evaluate(() => ['flat', 'gradient', 'fade'].map(id => document.querySelector(`[data-station=${id}]`)!.innerHTML).join());
	const drawn = await signs();
	await sign('fade').focus();
	await page.keyboard.press('Enter');
	await expect(dial).toBeVisible();
	await app.button('Azul').evaluate(b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
	expect(await signs()).toBe(drawn);
	await sample.focus();
	await page.keyboard.press('Enter');
	await expect(dial).toBeHidden();
	await page.keyboard.press(' ');
	await expect(dial).toBeVisible();
	await page.keyboard.press('Tab');
	await expect(page.getByRole('slider', { name: 'Ángulo' })).toBeFocused();
});

test('the dots of the dial have their place: turning the light and back leaves it as it was, and no colour changes it', async ({ app, page }) => {
	await begin(app, page);
	await finish(page, 'gradient');
	await openDial(page);
	const face = () => page.locator('.nu-dial canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL()), was = await face();
	const turn = (to: number) => page.getByRole('slider', { name: 'Ángulo' }).evaluate((i: HTMLInputElement, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, String(v)); i.dispatchEvent(new Event('input', { bubbles: true })); }, to);
	const at = Number(await page.getByRole('slider', { name: 'Ángulo' }).inputValue());
	await turn((at + 90) % 360);
	expect(await face()).not.toBe(was);
	await turn(at);
	expect(await face()).toBe(was);
	await app.button('Azul').evaluate(b => b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
	expect(await face()).toBe(was);
});

test('the heads of the blob and the brush have the ink that is loaded: its colour, its finish and its light', async ({ app, page }) => {
	await begin(app, page);
	const seen = new Set<string>();
	/** What the two are painted with, unlike everything before. */
	const changes = async (what: string) => {
		const heads = () => page.evaluate(() => [...document.querySelectorAll<HTMLCanvasElement>('[data-head]')].map(c => c.toDataURL()));
		await expect.poll(async () => { const now = await heads(); return now.length === 2 && now.every(url => !seen.has(url)); }, { message: what }).toBe(true);
		for (const url of await heads()) seen.add(url);
	};
	await changes('flat');
	await finish(page, 'gradient');
	await changes('gradient');
	await app.button('Azul').click();
	await changes('another colour');
	await page.getByRole('slider', { name: 'Ángulo' }).press('ArrowRight');
	await changes('its direction');
	await page.getByRole('slider', { name: 'Intensidad' }).press('ArrowRight');
	await changes('its intensity');
	await finish(page, 'fade');
	await changes('fade');
});
