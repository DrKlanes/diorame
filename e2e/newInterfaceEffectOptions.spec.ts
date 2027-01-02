// The effects with options in CINEMA's row, in the new interface: two round buttons over the column of the last one touched.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
type Saved = { postProcessing: Record<string, number | string>; postProcessingEnabled: Record<string, boolean> };
const settings = async (app: App) => (await app.save()) as unknown as Saved;

async function openCine(app: App, on: string[] = [], values: object = {}) {
	await app.page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.open();
	// The example is older than some of the effects: what it does not bring is off.
	const enabled = { ...Object.fromEntries(Object.keys(example.postProcessingEnabled).map(k => [k, false])), ...Object.fromEntries(on.map(k => [k, true])) };
	// A few strokes are enough here, and without a graphics card every picture counts.
	await app.openFile('opciones.dior', { ...example, shapes: example.shapes.slice(0, 20), projectName: 'opciones', cinematicType: 'orbit', postProcessing: { ...example.postProcessing, ...values }, postProcessingEnabled: enabled });
	await app.button('Cine').click();
	await expect(effect(app.page, 'grain')).toBeVisible({ timeout: 60_000 });
}
/** The controls of Super Riso without what prints, that here, with no graphics card, takes seconds for each picture. */
const withoutTheEngine = (page: Page) => page.route(/applySuperRiso/, () => {});
const effect = (page: Page, key: string) => page.locator(`[data-fx=${key}]`);
const more = (page: Page, key: string) => page.locator(`[data-more=${key}]`);
const option = (page: Page, id: string) => page.locator(`[data-opt=${id}]`);
const options = (page: Page) => page.locator('[data-opt]');
const tip = (page: Page) => page.locator('.nu-tip.nu-on');
const isOn = (page: Page, key: string, is: boolean) => expect(effect(page, key)).toHaveAttribute('aria-pressed', String(is));

async function drag(page: Page, x: number, y: number, up: number) {
	await page.mouse.move(x, y);
	await page.mouse.down();
	if (up) await page.mouse.move(x, y - up, { steps: 10 });
	await page.mouse.up();
}
async function press(page: Page, key: string, up = 0) {
	const b = (await effect(page, key).boundingBox())!;
	await drag(page, b.x + b.width / 2, b.y + b.height - 28, up);
}
async function pull(page: Page, id: string, up = 0) {
	const b = (await option(page, id).boundingBox())!;
	await drag(page, b.x + 20, b.y + 20, up);
}

// Long on purpose: the machine of GitHub is several times slower than a desk computer.
test.beforeEach(() => test.setTimeout(240_000));

test('they come with the tap that turns it on, go with a press on the drawing, and come back without turning it off', async ({ app, page }) => {
	await openCine(app, ['fog']);
	await press(page, 'particles');
	await isOn(page, 'particles', true);
	await expect(options(page)).toHaveCount(2);
	await page.mouse.click(600, 250);
	await expect(options(page)).toHaveCount(0);
	await isOn(page, 'particles', true);
	await more(page, 'particles').click();
	await expect(option(page, 'form')).toBeVisible();
	// Only the ones of the last one touched.
	await press(page, 'dof', 40);
	await isOn(page, 'dof', true);
	await expect(option(page, 'mode')).toBeVisible();
	await expect(options(page)).toHaveCount(2);
	await press(page, 'dof');
	await isOn(page, 'dof', false);
	await expect(options(page)).toHaveCount(0);
	await isOn(page, 'particles', true);
	await expect(more(page, 'dof')).toBeHidden();
	await expect(more(page, 'fog')).toHaveCount(0);
});

test('depth of field: the three ways of focusing, each with its own, up to its limits', async ({ app, page }) => {
	await openCine(app, [], { dof: .5, focusTargetLayer: -1, focusSweep: 0, focusDist: 800 });
	await press(page, 'dof');
	await pull(page, 'plane', 400);
	await expect(tip(page)).toHaveText('Plano Z +5000 px');
	await pull(page, 'plane', -500);
	await expect(tip(page)).toHaveText('Plano Z -5000 px');
	await pull(page, 'mode');
	await expect(tip(page)).toHaveText('Enfoque Fija');
	await pull(page, 'layer');
	const locked = await settings(app);
	await pull(page, 'mode');
	await expect(tip(page)).toHaveText('Enfoque Barrido');
	await pull(page, 'hold', 400);
	await expect(tip(page)).toHaveText('Tiempo por capa 8 s');
	const swept = await settings(app);
	expect(locked.postProcessing).toMatchObject({ focusDist: -5000, focusSweep: 0 });
	expect(locked.postProcessing.focusTargetLayer).toBeGreaterThanOrEqual(0);
	expect(swept.postProcessing).toMatchObject({ focusSweep: 1, focusSweepHold: 8, focusTargetLayer: locked.postProcessing.focusTargetLayer });
	await pull(page, 'hold', -400);
	await expect(tip(page)).toHaveText('Tiempo por capa 1,5 s');
	await pull(page, 'mode');
	await expect(tip(page)).toHaveText('Enfoque Libre');
	expect((await settings(app)).postProcessing).toMatchObject({ focusSweep: 0, focusSweepHold: 1.5, focusTargetLayer: -1, focusDist: -5000 });
});

test('particles, living ink and pixels: every one of today\'s, up to its limits', async ({ app, page }) => {
	await openCine(app, [], { particleType: 'circle', particleSize: 1, livingInk: 1.9, livingInkMark: .65, livingInkRate: 12, pixelArtSize: 4, pixelArtDepth: 4, pixelArtDither: 0 });
	await press(page, 'particles');
	for (const name of ['Cuadrado', 'Trazo']) { await pull(page, 'form'); await expect(tip(page)).toHaveText(`Forma ${name}`); }
	for (const name of ['Grande', 'Fino', 'Chico']) { await pull(page, 'size'); await expect(tip(page)).toHaveText(`Tamaño ${name}`); }

	await press(page, 'livingInk', 200);
	await expect(tip(page)).toHaveText('Tinta viva 3,5');
	await expect(page.getByText('Este dibujo no tiene trazos de Tinta')).toBeVisible();
	await pull(page, 'mark', 300);
	await expect(tip(page)).toHaveText('Tamaño de la mancha 1,50');
	await pull(page, 'mark', -300);
	await expect(tip(page)).toHaveText('Tamaño de la mancha 0,05');
	for (const name of ['4 por segundo', 'Continua']) { await pull(page, 'rhythm'); await expect(tip(page)).toHaveText(`Ritmo ${name}`); }

	await press(page, 'pixelArt', 200);
	await expect(tip(page)).toHaveText('Pixel Art 12px');
	await pull(page, 'depth', 300);
	await expect(tip(page)).toHaveText('Profundidad Original');
	await pull(page, 'depth');
	await expect(tip(page)).toHaveText('Profundidad 1-bit');
	await pull(page, 'dither', 300);
	await expect(tip(page)).toHaveText('Dither 100%');
	expect((await settings(app)).postProcessing).toMatchObject({ particleType: 'stroke', particleSize: .65, livingInk: 3.5, livingInkMark: .05, livingInkRate: 0, pixelArtSize: 12, pixelArtDepth: 2, pixelArtDither: 1 });

	// Their lowest is still something: the first place of the column. Under it they are off, and keep what they had.
	const { height } = (await effect(page, 'pixelArt').locator('i').boundingBox())!;
	expect(height).toBeGreaterThan(100);
	await press(page, 'pixelArt', -300);
	await isOn(page, 'pixelArt', false);
	expect((await settings(app)).postProcessing.pixelArtSize).toBe(12);
});

test('with the keyboard', async ({ app, page }) => {
	await openCine(app, ['pixelArt'], { pixelArtDepth: 4, pixelArtDither: 0 });
	await more(page, 'pixelArt').press('Enter');
	await expect(page.getByRole('slider', { name: 'Profundidad' })).toBeFocused();
	await page.keyboard.press('ArrowRight');
	await page.getByRole('slider', { name: 'Dither' }).press('ArrowUp');
	expect((await settings(app)).postProcessing).toMatchObject({ pixelArtDepth: 6, pixelArtDither: .1 });
	await page.getByRole('slider', { name: 'Dither' }).press('Escape');
	await expect(options(page)).toHaveCount(0);
	await isOn(page, 'pixelArt', true);
});

test('all the effects at once, from the view column, and back as they were', async ({ app, page }) => {
	await openCine(app, ['grain', 'dof', 'pixelArt']);
	const all = page.locator('.nu-look').getByRole('button', { name: 'Activar/desactivar todos los FX' });
	await expect(all).toHaveAttribute('aria-pressed', 'true');
	await all.click();
	for (const key of ['grain', 'dof', 'pixelArt']) await isOn(page, key, false);
	await expect(all).toHaveAttribute('aria-pressed', 'false');
	await all.click();
	for (const key of ['grain', 'dof', 'pixelArt']) await isOn(page, key, true);
	await isOn(page, 'fog', false);
	await expect(options(page)).toHaveCount(0);
});

test.describe('with fingers', () => {
	test.use({ hasTouch: true });

	test('a tap and a drag on an option, and open them again', async ({ app, page }) => {
		await openCine(app, [], { particleType: 'circle', particleSize: .4 });
		const middle = async (at: ReturnType<typeof option>) => { const b = (await at.boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
		const foot = (await effect(page, 'particles').boundingBox())!;
		await page.touchscreen.tap(foot.x + foot.width / 2, foot.y + foot.height - 28);
		await page.waitForTimeout(500);
		await page.touchscreen.tap(...await middle(option(page, 'form')));
		await expect(tip(page)).toHaveText('Forma Cuadrado');
		const [x, y] = await middle(option(page, 'size')), cdp = await page.context().newCDPSession(page);
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: dy === undefined ? [] : [{ x, y: y + dy }] });
		await touch('touchStart', 0);
		for (let i = 1; i <= 12; i++) { await touch('touchMove', -10 * i); await page.waitForTimeout(16); }
		await touch('touchEnd');
		await expect(tip(page)).toHaveText('Tamaño Grande');
		await page.touchscreen.tap(600, 250);
		await expect(options(page)).toHaveCount(0);
		await page.waitForTimeout(400);
		await page.touchscreen.tap(...await middle(more(page, 'particles')));
		await expect(options(page)).toHaveCount(2);
		await isOn(page, 'particles', true);
		expect((await settings(app)).postProcessing).toMatchObject({ particleType: 'square', particleSize: 1.5 });
	});
});

for (const [name, viewport] of Object.entries({ 'lying down': { width: 1180, height: 820 }, 'lying down in Safari': { width: 1180, height: 746 }, upright: { width: 820, height: 1180 }, 'a small iPad upright': { width: 768, height: 1024 } })) {
	test.describe(name, () => {
		test.use({ viewport });

		test('the options cover nothing of the interface, with every effect at its highest and the settings of Super Riso open', async ({ app, page }) => {
			const every = ['grain', 'grunge', 'riso', 'vignette', 'chromaticAberration', 'distortion', 'glow', 'dof', 'fog', 'particles', 'wiggle', 'livingInk', 'pixelArt', 'superRiso'];
			await withoutTheEngine(page);
			await openCine(app, every, { grain: 1, grungeIntensity: 1, glow: 1, dof: 1, fog: 1, particles: 1, wiggle: 1, livingInk: 3.5, pixelArtSize: 12, distortion: 1 });
			await more(page, 'superRiso').click();
			await option(page, 'settings').click();
			await expect(page.locator('.nu-print section')).toBeVisible();
			for (const key of ['dof', 'particles', 'livingInk', 'pixelArt', 'superRiso']) {
				await more(page, key).click();
				await expect(options(page)).toHaveCount(key === 'superRiso' ? 3 : 2);
				await page.waitForTimeout(500);
				const problems = await page.evaluate(() => {
					const at = (el: Element) => el.getBoundingClientRect(), all = (s: string) => [...document.querySelectorAll(s)];
					const mine = all('.nu-fx-options > *').map(at), others = [...all('.nu-effects [data-fx][aria-pressed=true]'), ...all('.nu-look, .nu-file, .nu-export, .nu-print section')].map(at);
					const out: string[] = [];
					for (const a of mine) {
						if (a.left < 0 || a.right > innerWidth || a.top < 0) out.push('off the screen');
						for (const b of others) if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${JSON.stringify(a)} over ${JSON.stringify(b)}`);
					}
					for (const el of all('[data-opt], [data-more]')) { const b = at(el), top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (top !== el) out.push(`${el.outerHTML.slice(0, 40)} is under ${top?.outerHTML.slice(0, 120)}`); }
					return out;
				});
				expect(problems, key).toEqual([]);
			}
		});
	});
}

test('in the installed app, with the bar of the iPad under the row: an option answers from its very top, and the name is not over it', async ({ app, page }) => {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 20, bottomMax: 20 } });
	await openCine(app);
	await press(page, 'particles');
	await expect(options(page)).toHaveCount(2);
	const b = (await option(page, 'form').boundingBox())!, name = (await tip(page).boundingBox())!;
	expect(name.y + name.height).toBeLessThanOrEqual(b.y);
	// The Pencil: whatever is out of the row puts its options away as soon as it is pressed.
	for (const type of ['mousePressed', 'mouseReleased'] as const) await cdp.send('Input.dispatchMouseEvent', { type, x: b.x + b.width / 2, y: b.y + 3, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, pointerType: 'pen' });
	await page.waitForTimeout(500);
	await expect(options(page)).toHaveCount(2);
});
