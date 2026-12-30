// CINEMA's effects in the new interface, on trial (?interfaz=nueva): a tap turns one on or off, a drag is its strength. The options of the
// ones that have them, in newInterfaceEffectOptions.spec.ts.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
const KEYS = ['grain', 'grunge', 'riso', 'vignette', 'chromaticAberration', 'distortion', 'glow', 'dof', 'fog', 'particles', 'wiggle', 'livingInk', 'pixelArt', 'superRiso'];
const enabled = (...on: string[]) => Object.fromEntries(KEYS.map(k => [k, on.includes(k)]));
type Saved = { postProcessing: Record<string, number | string | object>; postProcessingEnabled: Record<string, boolean> };
const saved = async (app: App) => (await app.save()) as unknown as Saved;

async function openCine(app: App, on: string[] = [], values: object = {}, isNew = true) {
	if (isNew) await app.page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.open();
	await app.openFile('efectos.dior', { ...example, projectName: 'efectos', cinematicType: 'orbit', postProcessing: { ...example.postProcessing, ...values }, postProcessingEnabled: enabled(...on) });
	await app.button('Cine').click();
	if (isNew) await expect(effect(app.page, 'grain')).toBeVisible({ timeout: 60_000 });
}
const effect = (page: Page, key: string) => page.locator(`[data-fx=${key}]`);
const isOn = (page: Page, key: string, is: boolean) => expect(effect(page, key)).toHaveAttribute('aria-pressed', String(is));
const tip = (page: Page) => page.locator('.nu-tip.nu-on');
/** On its foot, that is always there. */
async function footOf(page: Page, key: string): Promise<[number, number]> {
	const b = (await effect(page, key).boundingBox())!;
	return [b.x + b.width / 2, b.y + b.height - 28];
}
async function press(page: Page, key: string, up = 0, right = 0, steps = 10) {
	const [x, y] = await footOf(page, key);
	await page.mouse.move(x, y);
	await page.mouse.down();
	if (up || right) await page.mouse.move(x + right, y - up, { steps });
	await page.mouse.up();
}

// Long on purpose: the machine of GitHub is several times slower than a desk computer.
test.beforeEach(() => test.setTimeout(400_000));

test('a tap turns it on and off, a drag is its strength, also from off, and what falls between is neither', async ({ app, page }) => {
	await openCine(app, [], { grain: .5, vignette: .2 });
	await press(page, 'grain');
	await isOn(page, 'grain', true);
	await expect(tip(page)).toHaveText('Grano 50');
	await expect(effect(page, 'grain').locator('path[d*="8.5"]')).toHaveCount(1);
	// 8 or 9 px: too far for a tap, too short for a drag.
	await press(page, 'grain', 6, 6);
	await isOn(page, 'grain', true);

	await press(page, 'vignette', 101);
	await isOn(page, 'vignette', true);
	// Dragged once, the arrows have said what they had to say.
	await expect(effect(page, 'vignette').locator('path[d*="8.5"]')).toHaveCount(0);
	await press(page, 'grain', -30);
	const one = await saved(app);
	expect(one.postProcessing.vignette).toBeGreaterThan(.6);
	expect(one.postProcessing.vignette).toBeLessThan(.8);
	expect(one.postProcessing.grain).toBeLessThan(.4);
	expect(one.postProcessing.grain).toBeGreaterThan(.2);
	expect(one.postProcessingEnabled).toMatchObject({ grain: true, vignette: true, glow: false });

	// All the way down it is off, and a tap brings it back as it was.
	await press(page, 'vignette', -260);
	await isOn(page, 'vignette', false);
	await press(page, 'vignette');
	await press(page, 'grain');
	const two = await saved(app);
	expect(two.postProcessing.vignette).toBe(one.postProcessing.vignette);
	expect(two.postProcessingEnabled).toMatchObject({ grain: false, vignette: true });
});

test('on is seen also with nothing, and the ones with three stops and the distortion have theirs', async ({ app, page }) => {
	await openCine(app, ['fog', 'grunge'], { fog: 0, grungeIntensity: 0, wiggle: .5, distortion: -.3 });
	const column = (key: string) => effect(page, key).locator('i').evaluate(el => el.getBoundingClientRect().height);
	await expect.poll(() => column('fog')).toBeGreaterThan(38);
	expect(await column('glow')).toBe(0);
	await press(page, 'grunge', 45);
	await expect(tip(page)).toHaveText('Grunge Medio');
	await press(page, 'wiggle', 200);
	await expect(tip(page)).toHaveText('Stop Motion Fuerte');
	await press(page, 'distortion', 200);
	await expect(tip(page)).toHaveText('Distorsión +1,00');
	await press(page, 'distortion', -600);
	await isOn(page, 'distortion', true);
	expect((await saved(app)).postProcessing).toMatchObject({ grungeIntensity: .5, wiggle: 1, distortion: -1, fog: 0 });
});

test('the body goes with the column of the distortion, up and down, and the dots of its nothing are only beside it', async ({ app, page }) => {
	await openCine(app, ['distortion', 'glow'], { distortion: 0, glow: .5 });
	/** Whether the top of the body is as far from the top of the column as in any other effect (7 px), and the dots are seen. */
	const look = () => effect(page, 'distortion').evaluate(cell => {
		const base = document.querySelector<SVGPathElement>('.nu-effects .nu-base')!, toBase = base.getScreenCTM()!.inverse();
		const box = cell.querySelector('i')!.getBoundingClientRect(), x = box.x + box.width / 2;
		let y = box.top + 4;
		while (y > 0 && base.isPointInFill(new DOMPoint(x, y).matrixTransform(toBase))) y -= .5;
		return { isClose: Math.abs(box.top - y - 7) < 1.5, dots: Number(getComputedStyle(cell.querySelector('u')!).opacity) };
	});
	const [x, y] = await footOf(page, 'distortion');
	await page.mouse.move(x, y);
	await page.mouse.down();
	for (const [up, dots] of [[90, 1], [10, 1], [-40, 0], [-150, 0], [-40, 0], [90, 1]]) {
		await page.mouse.move(x, y - up, { steps: 6 });
		await expect.poll(look).toEqual({ isClose: true, dots });
	}
	await page.mouse.move(x, y + 150, { steps: 6 });
	await page.mouse.up();
	await expect(tip(page)).toHaveText('Distorsión -1,00');
	await expect.poll(look).toEqual({ isClose: true, dots: 0 });
});

test('with the keyboard, and with all of them turned off at once', async ({ app, page }) => {
	await openCine(app, ['grain', 'fog'], { grain: .5 });
	await page.getByRole('slider', { name: 'Grano' }).press('ArrowUp');
	await effect(page, 'glow').press('Enter');
	await isOn(page, 'glow', true);
	await app.button('Activar/desactivar todos los FX').click();
	for (const key of ['grain', 'fog', 'glow']) await isOn(page, key, false);
	// As in today's pill, touching one brings back the ones that were on.
	await press(page, 'vignette');
	for (const key of ['grain', 'fog', 'glow']) await isOn(page, key, true);
	await isOn(page, 'vignette', false);
	expect((await saved(app)).postProcessing.grain).toBe(.51);
});

test('all the effects on, saved and opened again: the same in the two interfaces', async ({ app, page }) => {
	const values = { grungeIntensity: 1, fog: .33, vignette: .81, chromaticAberration: .62, wiggle: .5, dof: .4, focusTargetLayer: 2, particles: .7, particleType: 'square', particleSize: 1.5, livingInk: 2.5, livingInkRate: 4, livingInkMark: 1.1, pixelArtSize: 5, pixelArtDepth: 6, pixelArtDither: .5 };
	// A small window, and as few steps as a drag has: without a graphics card each picture of them all takes seconds.
	await page.setViewportSize({ width: 1024, height: 768 });
	await openCine(app, KEYS, values);
	await press(page, 'riso', 50, 0, 2);
	const first = await saved(app);
	expect(first.postProcessing).toMatchObject(values);
	expect(first.postProcessingEnabled).toMatchObject(enabled(...KEYS));
	for (const isNew of [true, false]) {
		const tab = await app.tab();
		await tab.page.addInitScript(is => { if (is) localStorage.setItem('diorame-interfaz', 'nueva'); else localStorage.removeItem('diorame-interfaz'); }, isNew);
		await tab.open();
		await tab.openFile('efectos.dior', first);
		// From DRAW: with all of them on, CINEMA without a graphics card takes seconds for each picture.
		const again = await saved(tab);
		expect(again.postProcessing).toEqual(first.postProcessing);
		expect(again.postProcessingEnabled).toEqual(first.postProcessingEnabled);
		await tab.page.close();
	}
});

test.describe('with fingers', () => {
	test.use({ hasTouch: true });

	test('a tap and a drag, without waiting for the row to open', async ({ app, page }) => {
		await openCine(app, [], { fog: .5 });
		const [x, y] = await footOf(page, 'fog');
		await page.touchscreen.tap(x, y);
		await isOn(page, 'fog', true);
		const cdp = await page.context().newCDPSession(page);
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: dy === undefined ? [] : [{ x, y: y + dy }] });
		await touch('touchStart', 0);
		for (let i = 1; i <= 8; i++) { await touch('touchMove', -6 * i); await page.waitForTimeout(16); }
		await touch('touchEnd');
		await isOn(page, 'fog', true);
		expect((await saved(app)).postProcessing.fog).toBeGreaterThan(.65);
	});
});

for (const [name, viewport] of Object.entries({ 'lying down': { width: 1180, height: 820 }, 'lying down in Safari': { width: 1180, height: 746 }, upright: { width: 820, height: 1180 }, 'a small iPad upright': { width: 768, height: 1024 } })) {
	test.describe(name, () => {
		test.use({ viewport });

		test('the row covers nothing, and nothing covers it', async ({ app, page }) => {
			await openCine(app, ['grain', 'wiggle'], { grain: 1, wiggle: 1 });
			await page.mouse.move(viewport.width - 100, viewport.height - 100, { steps: 3 });
			await expect(page.locator('.nu-corner svg.nu-open')).toBeVisible();
			await page.waitForTimeout(700);
			const box = (selector: string) => page.locator(selector).evaluate(el => { const { left, top, right, bottom } = el.getBoundingClientRect(); return { left, top, right, bottom }; });
			const [row, corner, look] = [await box('.nu-effects .nu-base'), await box('.nu-corner .nu-base'), await box('.nu-look')];
			expect(row.right).toBeLessThan(corner.left);
			expect(row.left >= look.right || row.top >= look.bottom).toBe(true);
			expect(viewport.height - row.bottom).toBeGreaterThanOrEqual(19);
			for (const key of ['grain', 'fog', 'wiggle']) {
				const [x, y] = await footOf(page, key);
				expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-fx]')?.dataset.fx, [x, y])).toBe(key);
			}
		});
	});
}
