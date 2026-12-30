// Super Riso in CINEMA's row, in the new interface: its column, its three buttons and its settings (newui/cinema/PrintSettings.tsx).
// Without what prints: here, with no graphics card, it takes seconds for each picture. What it prints does not change: tools and hand.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Print = { technique: string; style: string; imperfection: number; xerox: { dirt: number }; stencil: { sloppy: number } };
type Saved = { postProcessing: { superRiso: Print }; postProcessingEnabled: Record<string, boolean> };
const saved = async (app: App) => (await app.save()) as unknown as Saved;
const print = async (app: App) => (await saved(app)).postProcessing.superRiso;
const column = (page: Page) => page.locator('[data-fx=superRiso]');
const option = (page: Page, id: string) => page.locator(`[data-opt=${id}]`);
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

async function pull(page: Page, up: number) {
	const b = (await column(page).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height - 28;
	await page.mouse.move(x, y);
	await page.mouse.down();
	if (up) await page.mouse.move(x, y - up, { steps: 12 });
	await page.mouse.up();
}

test.beforeEach(async ({ app, page }) => {
	test.setTimeout(240_000);
	await page.route(/applySuperRiso/, () => {});
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.canvasInReach();
	await app.stroke([300, 300], [600, 340]);
	await app.save('riso');
	await app.button('Cine').click();
	await expect(column(page)).toBeVisible({ timeout: 60_000 });
});

for (const paper of ['light', 'dark']) test(`at nothing it is seen on, beside one that is off, and only a tap turns it off: ${paper}`, async ({ app, page }) => {
	if (paper === 'dark') await page.keyboard.press('Shift+D');
	await pull(page, 0);
	await expect(column(page)).toHaveAttribute('aria-pressed', 'true');
	await pull(page, -300);
	await expect(column(page)).toHaveAttribute('aria-pressed', 'true');
	await page.mouse.click(600, 250);
	await page.waitForTimeout(700);
	const seen = (key: string) => page.locator(`[data-fx=${key}]`).evaluate(el => ({ foot: (el.children[0] as HTMLElement).offsetHeight, mark: getComputedStyle(el.children[1]).opacity, ink: getComputedStyle(el.children[0]).backgroundColor, icon: getComputedStyle(el.children[2]).color }));
	const on = await seen('superRiso'), off = await seen('pixelArt');
	expect(on.foot).toBeGreaterThanOrEqual(38);
	expect(on.mark).toBe('1');
	expect(on.icon).not.toBe(on.ink);
	expect(off).toMatchObject({ foot: 0, mark: '0', icon: on.ink });
	expect((await saved(app)).postProcessingEnabled.superRiso).toBe(true);
	expect((await print(app)).imperfection).toBe(0);
	await pull(page, 0);
	await expect(column(page)).toHaveAttribute('aria-pressed', 'false');
	expect((await saved(app)).postProcessingEnabled.superRiso).toBe(false);
});

test('technique and style, pressed again and again, stay under the hand, and are the ones of the settings', async ({ app, page }) => {
	await pull(page, 0);
	await page.waitForTimeout(600);
	const technique = await box(page, '[data-opt=technique]'), style = await box(page, '[data-opt=style]');
	const tap = async (b: typeof style) => { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(350); };
	const styles = [];
	for (let i = 0; i < 4; i++) { await tap(style); expect(await box(page, '[data-opt=style]')).toEqual(style); styles.push((await print(app)).style); }
	expect(styles).toEqual(['zine', 'lofi', 'cmyk', 'clean']);
	await option(page, 'settings').click();
	const settings = page.locator('.nu-print'), techniques = settings.getByRole('radiogroup', { name: 'Técnica' });
	for (const name of ['Fotocopia', 'Stencil', 'Riso']) {
		await tap(technique);
		expect(await box(page, '[data-opt=technique]')).toEqual(technique);
		await expect(techniques.getByRole('radio', { name, exact: true })).toHaveAttribute('aria-checked', 'true');
	}
	// And the other way round: from the settings, and the column is that of the technique.
	await techniques.getByRole('radio', { name: 'Stencil', exact: true }).click();
	await expect(column(page)).toHaveAttribute('aria-label', /Descuido/);
	await pull(page, 60);
	const now = await print(app);
	expect(now.technique).toBe('stencil');
	await expect(column(page)).toHaveAttribute('aria-label', new RegExp(`Descuido ${Math.round(now.stencil.sloppy * 100)}$`));

	await page.mouse.click(600, 250);
	await expect(settings.locator('section')).toBeVisible();
	await settings.getByRole('button', { name: 'Cerrar' }).click();
	await expect(settings).toHaveCount(0);
	expect(app.errors).toEqual([]);
});

test('today\'s panel of the effects is not there', async ({ app, page }) => {
	await expect(app.button('Expandir panel de FX')).toHaveCount(0);
	await expect(page.locator('.di-panel-scroll')).toHaveCount(0);
});
