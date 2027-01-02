// CINEMA in the new interface: the corner of the cameras, its viewfinder, and that nothing covers anything.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, interfaceBefore, type App } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
type Camera = { cinematicType: string; cinematicSpeed: number; isHandheldEnabled: boolean; handheldIntensity: string; focalLength: number; layerSpacingFactor: number };
const camera = async (app: App) => (await app.save()) as unknown as Camera;

async function openCine(app: App, over: object = {}) {
	await app.page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.open();
	await app.openFile('camaras.dior', { ...example, projectName: 'camaras', cinematicType: 'arc', cinematicSpeed: 1, ...over });
	await app.button('Cine').click();
	await expect(corner(app.page)).toBeVisible();
}
const corner = (page: Page) => page.locator('.nu-corner');
const lens = (page: Page) => page.locator('.nu-corner [data-loaded]');
const isPaused = (page: Page, is: boolean) => is ? expect(lens(page)).toHaveAttribute('data-paused', 'true') : expect(lens(page)).not.toHaveAttribute('data-paused');
const tip = (page: Page) => page.locator('.nu-tip');
async function middle(page: Page, selector: string): Promise<[number, number]> {
	const b = (await page.locator(selector).boundingBox())!;
	return [b.x + b.width / 2, b.y + b.height / 2];
}
/** The corner open, and still. */
async function unfold(page: Page) {
	const { width, height } = page.viewportSize()!;
	await page.mouse.move(width - 100, height - 100, { steps: 3 });
	await expect(page.locator('.nu-corner svg.nu-open')).toBeVisible();
	await page.waitForTimeout(700);
}
async function press(page: Page, at: [number, number], dx = 0, dy = 0) {
	await page.mouse.move(...at);
	await page.mouse.down();
	if (dx || dy) await page.mouse.move(at[0] + dx, at[1] + dy, { steps: 8 });
	await page.mouse.up();
}
const still = async (app: App) => { const a = await app.canvas.screenshot(); await app.page.waitForTimeout(500); return (await app.canvas.screenshot()).equals(a); };

test('a tap on the viewfinder holds the camera, a drag is its speed, and what falls between is neither', async ({ app, page }) => {
	// Without FX: the grain and the particles go on with the camera held.
	await openCine(app, { postProcessingEnabled: Object.fromEntries(Object.keys(example.postProcessingEnabled).map(k => [k, false])) });
	expect(await still(app)).toBe(false);
	await unfold(page);
	const at = await middle(page, '.nu-corner [data-loaded] .nu-disc');
	// Never dragged: its mark still says that it moves.
	await expect(lens(page).locator('.nu-level-arrows')).toBeVisible();

	await press(page, at);
	await isPaused(page, true);
	await expect(tip(page)).toHaveText('En pausa');
	await expect.poll(() => still(app)).toBe(true);
	// 8 or 9 px: too far for a tap, too short for a drag.
	await press(page, at, 6, -6);
	await isPaused(page, true);
	expect((await camera(app)).cinematicSpeed).toBe(1);

	await press(page, at, 0, -200);
	await expect(tip(page)).toHaveText('Velocidad ×3,0');
	await expect(lens(page).locator('.nu-level-arrows')).toHaveCount(0);
	// Dragging it does not set it going, and there and back is still a drag.
	await isPaused(page, true);
	await page.mouse.move(...at);
	await page.mouse.down();
	await page.mouse.move(at[0], at[1] - 40, { steps: 6 });
	await page.mouse.move(at[0], at[1], { steps: 6 });
	await page.mouse.up();
	await isPaused(page, true);
	expect((await camera(app)).cinematicSpeed).toBeGreaterThan(2);

	await press(page, at);
	await isPaused(page, false);
	await expect.poll(() => still(app)).toBe(false);
});

test('a camera held is saved with its speed and its handheld, and neither another camera nor DRAW is held', async ({ app, page }) => {
	await openCine(app, { cinematicSpeed: 2.4, isHandheldEnabled: true, handheldIntensity: 'medium' });
	await lens(page).press('Enter');
	await isPaused(page, true);
	expect(await camera(app)).toMatchObject({ cinematicType: 'arc', cinematicSpeed: 2.4, isHandheldEnabled: true, handheldIntensity: 'medium' });
	await expect(page.locator('.nu-piece [data-key="save"]')).not.toHaveAttribute('data-saved', 'unsaved');
	await lens(page).press('Enter');
	await isPaused(page, false);

	await lens(page).press('Enter');
	await app.button('Grúa').press('Enter');
	await isPaused(page, false);
	await lens(page).press('Enter');
	await app.button('Dibujar').click();
	await expect(corner(page)).toBeHidden();
	await app.button('Cine').click();
	await isPaused(page, false);
});

test('every camera, the lens, the distance, the handheld and the spacing', async ({ app, page }) => {
	await openCine(app);
	await unfold(page);
	const names = { Plana: 'flat', Libre: 'orbit', Zoom: 'zoom', Adelante: 'forward', Giro: 'twist', Travelling: 'truck', Grúa: 'crane', Arco: 'arc', Espiral: 'spiral', Yoyó: 'yoyo', Pulso: 'pulse', Narrativa: 'storytelling' };
	for (const [i, name] of Object.keys(names).entries()) {
		await press(page, await middle(page, `.nu-corner [data-place="${i}"] .nu-disc`));
		await expect(app.button(name)).toHaveAttribute('aria-pressed', 'true');
		await expect(page.locator('.nu-corner [data-place][aria-pressed=true]')).toHaveCount(1);
	}
	expect((await camera(app)).cinematicType).toBe('storytelling');

	const before = await camera(app);
	await press(page, await middle(page, '.nu-corner [data-station=focal] .nu-reach'), 30, -30);
	await expect(tip(page)).toContainText('mm');
	await press(page, await middle(page, '.nu-corner [data-station=hand] .nu-reach'));
	await expect(tip(page)).toHaveText('Cámara en mano · baja');
	await press(page, await middle(page, '.nu-corner [data-station=hand] .nu-reach'), 0, -52);
	await expect(tip(page)).toHaveText('Cámara en mano · alta');
	await press(page, await middle(page, '.nu-look [data-key=spacing]'), 0, -38);
	const after = await camera(app);
	expect(after.focalLength).toBeGreaterThan(before.focalLength);
	expect(after).toMatchObject({ isHandheldEnabled: true, handheldIntensity: 'high' });
	expect(after.layerSpacingFactor).toBeGreaterThan(before.layerSpacingFactor);

	// Plana has no camera that goes on its own: the viewfinder says so instead of holding it.
	await app.button('Plana').press('Enter');
	await unfold(page);
	await press(page, await middle(page, '.nu-corner [data-loaded] .nu-disc'));
	await isPaused(page, false);
	// And it stays long enough to be read: the name of the viewfinder does not come up over it.
	await page.waitForTimeout(600);
	await expect(tip(page)).toHaveText('Esta cámara la mueves tú');
});

test.describe('with fingers', () => {
	test.use({ hasTouch: true });

	test('folded, the viewfinder is held with a tap and a drag from it is the speed', async ({ app, page }) => {
		await openCine(app);
		const at = await middle(page, '.nu-corner [data-loaded] .nu-disc');
		await page.touchscreen.tap(...at);
		await isPaused(page, true);
		const cdp = await page.context().newCDPSession(page);
		const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: dy === undefined ? [] : [{ x: at[0], y: at[1] + dy }] });
		await touch('touchStart', 0);
		for (let i = 1; i <= 8; i++) { await touch('touchMove', -8 * i); await page.waitForTimeout(16); }
		await touch('touchEnd');
		await isPaused(page, true);
		expect((await camera(app)).cinematicSpeed).toBeGreaterThan(1.5);
	});
});

test('how the picture is moved is told for the mouse, its X speaks the language of the app, and opening a sheet takes it away', async ({ app, page }) => {
	await page.addInitScript(() => localStorage.removeItem('diorame-cinema-hints'));
	await openCine(app);
	const notice = page.locator('[data-sonner-toast]').filter({ hasText: 'Arrastra · rueda para zoom' });
	await expect(notice).toBeVisible();
	await expect(notice.locator('[data-close-button]')).toHaveAttribute('aria-label', 'Cerrar el aviso');
	await page.locator('.nu [data-key=export]').first().click();
	await expect(page.locator('[data-to=image], [data-to]').first()).toBeVisible();
	await expect(notice).toHaveCount(0, { timeout: 1500 });
});

for (const [name, viewport] of Object.entries({ 'lying down': { width: 1180, height: 820 }, 'lying down in Safari': { width: 1180, height: 746 }, upright: { width: 820, height: 1180 } })) {
	test.describe(name, () => {
		test.use({ viewport });

		test('the settings of Super Riso and the pieces do not cover each other', async ({ app, page }) => {
			// Without what prints, that here takes seconds for each picture.
			await page.route(/applySuperRiso/, () => {});
			await openCine(app);
			await page.locator('[data-fx=superRiso]').click();
			await page.locator('[data-opt=settings]').click();
			await unfold(page);
			await page.waitForTimeout(400);
			const [settings, ...pieces] = await page.evaluate(() => ['.nu-print section', '.nu-look', '.nu-corner .nu-base', '.nu-export', '.nu-file', '.nu-modes', '.nu-layers .nu-slab', '.nu-effects .nu-base'].map(of => { const { left, top, right, bottom } = document.querySelector(of)!.getBoundingClientRect(); return { of, left, top, right, bottom }; }));
			expect(settings.bottom - settings.top).toBeGreaterThan(200);
			expect(settings.left).toBeGreaterThanOrEqual(0);
			for (const b of pieces) expect(settings.left < b.right && b.left < settings.right && settings.top < b.bottom && b.top < settings.bottom, b.of).toBe(false);
		});
	});
}

test('with the interface before, Cine is the one of always', async ({ app, page }) => {
	await interfaceBefore(page);
	await app.startDrawing();
	await app.button('Cine').click();
	await expect(page.getByRole('slider', { name: 'Velocidad de la cámara' })).toBeVisible();
	await expect(app.button('Adelante')).toBeVisible();
	await expect(page.locator('.nu')).toHaveCount(0);
});
