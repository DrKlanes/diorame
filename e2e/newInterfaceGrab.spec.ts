// Taking a layer by its sheet in the larger view («Espacio», newui/layers/grab.ts), with a finger and with the Pencil, as in the app installed on an iPad:
// with the bar of the system over the page. The scene is made up: large things in front, thin ones behind, and the layers evenly spread.
import type { CDPSession, Page } from '@playwright/test';
import { test, expect, type App } from './app';

/** How tall the bar of the iPad is, in the installed app. */
const BAR = 24;
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

const places = (page: Page) => page.locator('.nu-mark').evaluateAll(all => all.map(m => Number(m.getAttribute('aria-valuenow'))));
const current = (page: Page) => page.locator('.nu-sheet[aria-pressed=true]').getAttribute('data-sheet').then(Number);
const mark = async (page: Page, layer: number) => { const b = (await page.locator('.nu-mark').nth(layer).boundingBox())!; return [b.x + 12, b.y + 12] as const; };

/** `cdp`: the contacts are of a screen, and not of a mouse. */
async function contact(page: Page, cdp: CDPSession, by: 'finger' | 'pen', [x, y]: readonly [number, number], down: number, held = 100) {
	const at = (type: 'Start' | 'Move' | 'End', to: number) => by === 'finger'
		? cdp.send('Input.dispatchTouchEvent', { type: `touch${type}`, touchPoints: type === 'End' ? [] : [{ x, y: to, radiusX: 14, radiusY: 14 }] })
		: cdp.send('Input.dispatchMouseEvent', { type: ({ Start: 'mousePressed', Move: 'mouseMoved', End: 'mouseReleased' } as const)[type], x, y: to, button: 'left', buttons: type === 'End' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: .5 });
	await at('Start', y);
	await page.waitForTimeout(held);
	for (let i = 1; i <= 6 && down; i++) { await at('Move', y + down * i / 6); await page.waitForTimeout(20); }
	await at('End', y + down);
	await page.waitForTimeout(500);
}

async function scene(app: App, page: Page): Promise<CDPSession> {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: BAR, topMax: BAR } });
	await app.startDrawing();
	for (let i = 0; i < 5; i++) {
		if (i) await app.button('Añadir capa').click();
		await app.canvasInReach();
		// The two in front cover nearly all of what is behind them.
		for (let k = 0; k < (i > 2 ? 4 : 1); k++) await app.stroke([250, 200 + i * 30 + k * 60], [620, 200 + i * 30 + k * 60]);
	}
	await app.button('Espacio').click();
	// Under the bar: what this is about.
	await expect.poll(async () => (await page.locator('.nu-tower').boundingBox())!.y).toBeCloseTo(60 + BAR + 44, 0);
	await page.waitForTimeout(2500);
	return cdp;
}

test('the chosen layer is the one that is pulled, from the middle of its sheet and from its near corner, with the others over it', async ({ app, page }) => {
	const cdp = await scene(app, page), box = (await page.locator('.nu-tower').boundingBox())!;
	for (const [layer, by] of [[0, 'finger'], [1, 'pen'], [2, 'finger'], [3, 'pen'], [4, 'finger']] as const) {
		await page.locator('.nu-sheet').nth(layer).evaluate(sheet => (sheet as HTMLElement).click());
		await expect.poll(() => current(page)).toBe(layer);
		const was = await places(page), [, y] = await mark(page, layer);
		// From its right corner: half as wide and a little over it, and next to the corner that is nearest to the eye.
		for (const [x, dy] of [[209, -10], [156, 58]]) {
			// A finger is not heard right after the Pencil.
			await page.waitForTimeout(700);
			await contact(page, cdp, by, [box.x + x, y + dy], -15);
			const now = await places(page);
			expect(now[layer], `${layer} ${by} ${x}`).toBeGreaterThan(was[layer]);
			expect(now.filter((p, i) => p !== was[i]), `${layer} ${by} ${x}`).toHaveLength(1);
			expect(await current(page)).toBe(layer);
			await page.keyboard.press('Control+z');
			await expect.poll(() => places(page)).toEqual(was);
		}
	}
});

test('each mark of the rail is its layer\'s, also when the finger stays to see which one lights up; and a short pull of the Pencil counts', async ({ app, page }) => {
	const cdp = await scene(app, page);
	for (const [layer, by] of [[0, 'finger'], [3, 'finger'], [1, 'pen']] as const) {
		await contact(page, cdp, by, await mark(page, layer), 0, by === 'finger' ? 800 : 100);
		expect(await current(page), `${layer} ${by}`).toBe(layer);
	}
	expect(await places(page)).toEqual([0, 1, 2, 3, 4]);
	await contact(page, cdp, 'pen', await mark(page, 3), -11);
	const now = await places(page);
	expect(now[3]).toBeGreaterThan(3.2);
	expect(now.filter((p, i) => p !== i)).toHaveLength(1);
});
