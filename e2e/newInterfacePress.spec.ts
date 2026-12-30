// The new interface when the browser keeps the end of a contact to itself (Safari on the iPad does, with its side bar or its notice of a
// download): no button may stay deaf for it (newui/press.ts), and the palm under a stroke is still a palm.
import type { CDPSession, Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Kept = { __keepsEnds: boolean; __pen: boolean };
const setKept = (page: Page, what: Partial<Kept>) => page.evaluate(w => { Object.assign(window, w); }, what);
/** Before the app hears of anything: the ends that are kept, and what Safari says of each touch, the Pencil among them. */
async function asSafari(page: Page) {
	await page.addInitScript(() => {
		const w = window as unknown as Kept;
		localStorage.setItem('diorame-interfaz', 'nueva');
		for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, e => { if (w.__keepsEnds) e.stopImmediatePropagation(); }, true);
		// Here the end does come, and with the next contact this would tell of it: a contact that is lost has none.
		window.addEventListener('lostpointercapture', e => e.stopImmediatePropagation(), true);
		Object.defineProperty(Touch.prototype, 'touchType', { get: () => 'direct' });
		const touches = Object.getOwnPropertyDescriptor(TouchEvent.prototype, 'touches')!.get!;
		Object.defineProperty(TouchEvent.prototype, 'touches', { get() { return [...touches.call(this), ...(w.__pen ? [{ touchType: 'stylus' }] : [])]; } });
	});
}
const pen = (cdp: CDPSession, type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', [x, y]: number[]) =>
	cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
const finger = (cdp: CDPSession, type: 'touchStart' | 'touchEnd', at?: number[]) =>
	cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1], id: 0, radiusX: 12, radiusY: 12 }] : [] });
const mode = (page: Page, key: string) => page.locator(`.nu-modes [data-key=${key}]`);
const middleOf = async (page: Page, key: string) => { const b = (await mode(page, key).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2]; };
const isIn = (page: Page, key: string) => expect(mode(page, key)).toHaveAttribute('aria-pressed', 'true');
/** The interface steps aside for a stroke, and is not to be pressed until a little after it is back. */
const isBack = (page: Page) => expect(page.locator('[data-nu-away], [data-nu-deaf]')).toHaveCount(0);
const held = (page: Page) => page.locator('.nu-hud [data-pressed]');

async function start(app: App) {
	await asSafari(app.page);
	await app.startDrawing();
	await app.stroke([400, 300], [640, 340]);
	await isBack(app.page);
	return app.page.context().newCDPSession(app.page);
}
async function tap(page: Page, cdp: CDPSession, key: string) {
	const at = await middleOf(page, key);
	await finger(cdp, 'touchStart', at);
	await page.waitForTimeout(60);
	await finger(cdp, 'touchEnd');
}

test('the end of a press is lost while saving, and the window changes: the next tap is answered', async ({ app, page }) => {
	const cdp = await start(app);
	await app.save('perdido');
	const at = await middleOf(page, 'cinematic');
	await setKept(page, { __keepsEnds: true });
	const download = page.waitForEvent('download');
	await pen(cdp, 'mousePressed', at);
	await page.keyboard.press('Control+s');
	await download;
	await pen(cdp, 'mouseReleased', at);
	await page.setViewportSize({ width: 960, height: 800 });
	await setKept(page, { __keepsEnds: false });
	// The bar goes to its new place.
	await page.waitForTimeout(500);
	await tap(page, cdp, 'cinematic');
	await isIn(page, 'cinematic');
});

test('the end of a touch is lost, with nothing else to notice: the next one is answered, of a finger and of the Pencil', async ({ app, page }) => {
	const cdp = await start(app);
	await setKept(page, { __keepsEnds: true });
	await tap(page, cdp, 'cinematic');
	await setKept(page, { __keepsEnds: false });
	await isIn(page, 'drawing');
	await tap(page, cdp, 'cinematic');
	await isIn(page, 'cinematic');

	await setKept(page, { __keepsEnds: true, __pen: true });
	const at = await middleOf(page, 'drawing');
	await pen(cdp, 'mousePressed', at);
	await page.evaluate(() => document.body.dispatchEvent(new TouchEvent('touchstart', { bubbles: true })));
	await pen(cdp, 'mouseReleased', at);
	await setKept(page, { __keepsEnds: false, __pen: false });
	await tap(page, cdp, 'drawing');
	await isIn(page, 'drawing');
});

test('the palm rests on a button while the Pencil draws, also if the window changes: the stroke is whole and nothing is pressed', async ({ app, page }) => {
	const cdp = await start(app);
	const palm = await middleOf(page, 'cinematic');
	await setKept(page, { __pen: true });
	await pen(cdp, 'mousePressed', [400, 480]);
	for (let i = 1; i <= 12; i++) {
		await pen(cdp, 'mouseMoved', [400 + i * 20, 480 + (i % 2) * 8]);
		if (i === 4) await page.evaluate(() => { window.dispatchEvent(new Event('resize')); });
		if (i === 5) await finger(cdp, 'touchStart', palm);
		if (i === 9) await finger(cdp, 'touchEnd');
		await page.waitForTimeout(16);
	}
	await pen(cdp, 'mouseReleased', [640, 480]);
	await setKept(page, { __pen: false });
	await isIn(page, 'drawing');
	const xs = ((await app.save('palma')).shapes[1] as unknown as { points: { x: number }[] }).points.map(p => p.x);
	expect((await app.save()).shapes).toHaveLength(2);
	expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(200);
});

test('?perf=1 says what is taken to be pressed, and what was let go', async ({ app, page }) => {
	await asSafari(page);
	await page.goto('/?perf=1');
	await page.getByRole('button', { name: 'Empezar a dibujar' }).click();
	await app.canvasInReach();
	await app.stroke([400, 300], [640, 340]);
	await isBack(page);
	const cdp = await page.context().newCDPSession(page);
	await expect(held(page)).toHaveText('pulsado: nada');
	const at = await middleOf(page, 'cinematic');
	await pen(cdp, 'mousePressed', at);
	await expect(held(page)).toContainText('lápiz apoyado');
	await setKept(page, { __keepsEnds: true });
	await pen(cdp, 'mouseReleased', at);
	await expect(held(page)).toContainText('lápiz, 1 s');
	await page.evaluate(() => { window.dispatchEvent(new Event('resize')); });
	await expect(held(page)).toHaveText(/^pulsado: nada · soltado: .+ · resize$/);
});
