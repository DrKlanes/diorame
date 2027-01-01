// The eyedropper (newui/eyedropper/): with Alt, a click; with the Pencil or a finger, holding it still where a stroke would begin. And what
// goes on being what it was: the dot, the stroke that starts slowly, the perfect shape, the palm, and two fingers to undo.
import { readFileSync } from 'node:fs';
import type { CDPSession, Page } from '@playwright/test';
import { test, expect, type App } from './app';

const example = JSON.parse(readFileSync('public/examples/diorame_onboarding.dior', 'utf8'));
/** OTHER is only in the other palette, UNKNOWN in neither, and CLOSEST is what it looks most like. */
const LIME = '#6FD452', RED = '#e73d3d', COBALT = '#4261a1', OTHER = '#6E7B3F', UNKNOWN = '#123456', CLOSEST = '#223d57';
/** A square around a point of the screen: what the distance of its layer moves it is less than what it has to spare. */
const MIDDLE = { x: 683, y: 450 };
const square = (id: string, layer: number, [x, y]: number[], color: string, more: object = {}) => {
	const side = 60, cx = x - MIDDLE.x, cy = y - MIDDLE.y;
	return { id, color, zIndex: layer * -150, isEraser: false, isDrawInside: false, isDrawBehind: false, ...more, points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: cx + a * side, y: cy + b * side })) };
};
type Saved = { shapes: { id: string; color: string; points: unknown[] }[]; tool: string; layerRenderModes: object };

async function start(app: App, look = 'nueva') {
	await app.page.addInitScript(which => localStorage.setItem('diorame-interfaz', which), look);
	await app.open();
	await app.openFile('tintas.dior', FILE);
	await expect(app.page.locator('.nu-palette, [data-color-palette]').first()).toBeVisible();
	return app.page.context().newCDPSession(app.page);
}
const inHand = (page: Page) => page.evaluate(() => document.querySelector('[data-loaded] .nu-edge')!.getAttribute('fill'));
const isInHand = (page: Page, color: string) => expect.poll(() => inHand(page)).toBe(color);
const ring = (page: Page) => page.locator('.nu-pick.nu-picking');
const content = async (app: App) => (await app.save()) as unknown as Saved;
const pen = (cdp: CDPSession, type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', [x, y]: number[]) =>
	cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
const fingers = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', at: number[][] = [], radius = 12) =>
	cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id, radiusX: radius, radiusY: radius })) });

const AT = { lime: [300, 220], red: [420, 220], erased: [300, 400], other: [560, 220], fade: [700, 220], unknown: [840, 220], covered: [980, 220], paper: [640, 560] };
const FILE = {
	...example, projectName: 'tintas', totalLayers: 4, hiddenLayers: [3], locked3DLayers: [], activePaletteId: 'primary', isAnimationMode: false,
	layerRenderModes: { 1: 'grad' }, layerGradParams: { 1: { gradAngle: 0, gradIntensity: .8, gradType: 'fade' } },
	shapes: [
		square('lime', 0, AT.lime, LIME), square('under the red', 0, AT.red, LIME), square('erased', 0, AT.erased, LIME), square('gone', 0, AT.erased, '#000000', { isEraser: true }),
		square('covered', 0, AT.covered, LIME), square('fade', 1, AT.fade, COBALT), square('red', 2, AT.red, RED), square('other', 2, AT.other, OTHER), square('unknown', 2, AT.unknown, UNKNOWN),
		square('hidden', 3, AT.covered, RED),
	],
};

test('with Alt, a click loads the ink on top, in any layer one sees, and nothing else changes', async ({ app, page }) => {
	await start(app);
	const before = await content(app), cursor = () => app.canvas.evaluate(c => c.style.cursor);
	const first = await inHand(page);
	await page.mouse.move(AT.paper[0], AT.paper[1]);
	await page.keyboard.down('Alt');
	await expect.poll(cursor).toContain('data:image/svg+xml');
	const take = async (at: number[], color: string) => { await page.mouse.click(at[0], at[1]); await isInHand(page, color); };
	await take(AT.paper, first!);
	await take(AT.erased, first!);
	await take(AT.lime, LIME);
	await take(AT.red, RED);
	await take(AT.covered, LIME);
	// A fade, where it is most of it and where it is less: the ink it is made of.
	for (const dx of [-45, 0]) { await take(AT.red, RED); await take([AT.fade[0] + dx, AT.fade[1]], COBALT); }
	await take(AT.unknown, CLOSEST);
	await expect(page.getByText('No está en la paleta: va el más parecido')).toBeVisible();
	await take(AT.other, OTHER);
	await expect(page.locator('.nu-palette')).toHaveAttribute('data-palette', 'alternative');
	await page.keyboard.up('Alt');
	await expect.poll(cursor).toBe('');
	const after = await content(app);
	expect(after.shapes).toEqual(before.shapes);
	expect([after.tool, after.layerRenderModes]).toEqual([before.tool, before.layerRenderModes]);
	expect(app.errors).toEqual([]);

	// A picture has no inks, though it is of a colour of the palette.
	await page.evaluate(async color => {
		const c = Object.assign(document.createElement('canvas'), { width: 300, height: 300 }), g = c.getContext('2d')!, data = new DataTransfer();
		g.fillStyle = color; g.fillRect(0, 0, 300, 300);
		data.items.add(new File([await new Promise<Blob>(ok => c.toBlob(b => ok(b!)))], 'foto.png', { type: 'image/png' }));
		document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
	}, LIME);
	await expect.poll(async () => (await content(app)).shapes.length).toBe(before.shapes.length + 1);
	await page.keyboard.down('Alt');
	await take([MIDDLE.x, MIDDLE.y], OTHER);
	await take(AT.lime, LIME);
	await page.keyboard.up('Alt');
});

test('Alt alone does not take the keyboard to the menu of the browser, and it is not listened to while writing', async ({ app, page }) => {
	await start(app);
	const isHeld = () => page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'Alt', altKey: true, bubbles: true, cancelable: true }); (document.activeElement ?? document.body).dispatchEvent(e); return e.defaultPrevented; });
	expect(await isHeld()).toBe(true);
	await page.keyboard.press('t');
	await page.mouse.click(AT.paper[0], AT.paper[1]);
	await expect(page.locator('.nu-text textarea')).toBeFocused();
	expect(await isHeld()).toBe(false);
});

test('the Pencil held still takes the ink and leaves no dot; letting go before, or starting slowly, draws as ever', async ({ app, page }) => {
	const cdp = await start(app);
	await page.keyboard.press('b');
	const before = (await content(app)).shapes.length;
	// Held, moved to another ink, and let go.
	await pen(cdp, 'mousePressed', AT.lime);
	await expect(ring(page)).toBeVisible();
	const box = (await page.locator('.nu-pick svg').boundingBox())!;
	expect(box.y + box.height).toBeLessThan(AT.lime[1] - 20);
	await pen(cdp, 'mouseMoved', AT.red);
	await expect.poll(() => page.evaluate(() => document.querySelector<HTMLElement>('.nu-pick')!.style.getPropertyValue('--nu-new'))).toBe(RED);
	await pen(cdp, 'mouseReleased', AT.red);
	await isInHand(page, RED);
	await expect(ring(page)).toHaveCount(0);
	expect((await content(app)).shapes).toHaveLength(before);
	// Ended on paper, or cut short: nothing.
	for (const finish of [() => pen(cdp, 'mouseMoved', AT.paper), () => page.keyboard.press('Escape')]) {
		await pen(cdp, 'mousePressed', AT.lime);
		await expect(ring(page)).toBeVisible();
		await finish();
		await page.waitForTimeout(60);
		await pen(cdp, 'mouseReleased', AT.paper);
		await expect(ring(page)).toHaveCount(0);
		expect(await inHand(page)).toBe(RED);
	}
	expect((await content(app)).shapes).toHaveLength(before);

	// A dot.
	await pen(cdp, 'mousePressed', AT.lime); await page.waitForTimeout(150); await pen(cdp, 'mouseReleased', AT.lime);
	expect((await content(app)).shapes).toHaveLength(before + 1);
	// One that starts so slowly that it is still near when its time comes.
	await pen(cdp, 'mousePressed', AT.lime);
	const t0 = Date.now();
	for (let x = 0; Date.now() - t0 < 900;) { x = (Date.now() - t0) * .006; await pen(cdp, 'mouseMoved', [AT.lime[0] + x, AT.lime[1]]); await page.waitForTimeout(16); }
	await expect(ring(page)).toHaveCount(0);
	for (let i = 0; i < 20; i++) await pen(cdp, 'mouseMoved', [AT.lime[0] + 6 + i * 6, AT.lime[1]]);
	await pen(cdp, 'mouseReleased', [AT.lime[0] + 120, AT.lime[1]]);
	expect((await content(app)).shapes).toHaveLength(before + 2);
	// And on paper whoever stops to think keeps the stroke.
	await pen(cdp, 'mousePressed', AT.paper); await page.waitForTimeout(700);
	await expect(ring(page)).toHaveCount(0);
	for (let i = 0; i < 12; i++) await pen(cdp, 'mouseMoved', [AT.paper[0] + i * 9, AT.paper[1]]);
	await pen(cdp, 'mouseReleased', [AT.paper[0] + 99, AT.paper[1]]);
	expect((await content(app)).shapes).toHaveLength(before + 3);
	expect(await inHand(page)).toBe(RED);
});

test('with the eraser, holding still erases and takes no colour', async ({ app, page }) => {
	const cdp = await start(app);
	await page.keyboard.press('e');
	const before = (await content(app)).shapes.length, color = await inHand(page);
	await pen(cdp, 'mousePressed', AT.red); await page.waitForTimeout(700);
	await expect(ring(page)).toHaveCount(0);
	for (let i = 1; i <= 8; i++) await pen(cdp, 'mouseMoved', [AT.red[0] + i * 5, AT.red[1]]);
	await pen(cdp, 'mouseReleased', [AT.red[0] + 40, AT.red[1]]);
	const after = await content(app);
	expect([after.shapes.length, after.tool]).toEqual([before + 1, 'eraser']);
	expect(await inHand(page)).toBe(color);
});

test('over the ink that is already loaded there is no ring, and the stroke goes on', async ({ app, page }) => {
	const cdp = await start(app);
	await page.keyboard.press('b');
	await page.keyboard.down('Alt'); await page.mouse.click(AT.red[0], AT.red[1]); await page.keyboard.up('Alt');
	await isInHand(page, RED);
	const before = (await content(app)).shapes.length;
	await pen(cdp, 'mousePressed', AT.red); await page.waitForTimeout(700);
	await expect(ring(page)).toHaveCount(0);
	for (let i = 1; i <= 12; i++) await pen(cdp, 'mouseMoved', [AT.red[0] + i * 9, AT.red[1] + 90]);
	await pen(cdp, 'mouseReleased', [AT.red[0] + 108, AT.red[1] + 90]);
	expect((await content(app)).shapes).toHaveLength(before + 1);
});

for (const busy of [480, 560, 800]) test(`the page is busy for ${busy} ms as the Pencil lands, and its moves come after the time is up: the stroke is not lost`, async ({ app, page }) => {
	const cdp = await start(app);
	await page.keyboard.press('b');
	const before = (await content(app)).shapes.length;
	await page.evaluate(ms => addEventListener('pointerdown', e => {
		const t = performance.now(), { pointerId, clientX, clientY } = e, canvas = e.target as Element;
		const go = (i: number) => canvas.dispatchEvent(new PointerEvent('pointermove', { pointerId, pointerType: 'pen', clientX: clientX + i * 8, clientY, buttons: 1, bubbles: true, isPrimary: true }));
		for (let i = 1; i <= 10; i++) setTimeout(go, 451 + i, i);
		setTimeout(() => { while (performance.now() - t < ms); }, 20);
	}, { capture: true, once: true }), busy);
	await pen(cdp, 'mousePressed', AT.red); await page.waitForTimeout(busy + 300);
	await expect(ring(page)).toHaveCount(0);
	await pen(cdp, 'mouseReleased', [AT.red[0] + 80, AT.red[1]]);
	expect((await content(app)).shapes).toHaveLength(before + 1);
});

test('the Pencil leaves without a word with the ring out: the next touch lets go of it, and two fingers are an undo', async ({ app, page }) => {
	// As Safari does: a touch says what it is of, and the Pencil is one of them.
	await page.addInitScript(() => Object.defineProperty(Touch.prototype, 'touchType', { get() { return this.identifier === 99 ? 'stylus' : 'direct'; } }));
	const cdp = await start(app);
	await page.keyboard.press('b');
	await app.stroke([500, 620], [760, 640]);
	const drawn = (await content(app)).shapes.length, color = await inHand(page);
	await pen(cdp, 'mousePressed', AT.red);
	await page.evaluate(([x, y]) => {
		const target = document.querySelector('[data-drawing-canvas]')!, mark = new Touch({ identifier: 99, target, clientX: x, clientY: y });
		target.dispatchEvent(new TouchEvent('touchstart', { touches: [mark], targetTouches: [mark], changedTouches: [mark], bubbles: true, cancelable: true }));
	}, AT.red);
	await expect(ring(page)).toBeVisible();
	await fingers(cdp, 'touchStart', [[500, 500]]);
	await expect(ring(page)).toHaveCount(0);
	await fingers(cdp, 'touchStart', [[500, 500], [600, 500]]);
	await fingers(cdp, 'touchEnd');
	await expect.poll(async () => (await content(app)).shapes.length).toBe(drawn - 1);
	expect(await inHand(page)).toBe(color);
});

test('a perfect shape still comes out at the end of the stroke, also over an ink', async ({ app, page }) => {
	const cdp = await start(app);
	await page.keyboard.press('l');
	const before = (await content(app)).shapes.length, at = (i: number) => [AT.lime[0] + Math.cos(i / 40 * 2 * Math.PI) * 110, AT.lime[1] + Math.sin(i / 40 * 2 * Math.PI) * 90];
	await pen(cdp, 'mousePressed', at(0));
	for (let i = 1; i <= 40; i++) { await pen(cdp, 'mouseMoved', at(i)); await page.waitForTimeout(8); }
	await page.waitForTimeout(1100);
	await expect(ring(page)).toHaveCount(0);
	await pen(cdp, 'mouseReleased', at(40));
	expect((await content(app)).shapes).toHaveLength(before + 1);
	// The shape and, a step behind, the stroke as it was drawn.
	await page.keyboard.press('Control+z');
	expect((await content(app)).shapes).toHaveLength(before + 1);
	await page.keyboard.press('Control+z');
	expect((await content(app)).shapes).toHaveLength(before);
});

test('a finger takes it too, but not a palm, nor with the Pencil at work; a second one cancels it, and two are still an undo', async ({ app, page }) => {
	const cdp = await start(app);
	await page.keyboard.press('b');
	await app.stroke([500, 620], [760, 640]);
	const drawn = (await content(app)).shapes.length, first = await inHand(page);
	const hold = async (at: number[], radius?: number) => { await fingers(cdp, 'touchStart', [at], radius); await page.waitForTimeout(650); };
	await hold(AT.red);
	await expect(ring(page)).toBeVisible();
	await fingers(cdp, 'touchStart', [AT.red, AT.fade]);
	await expect(ring(page)).toHaveCount(0);
	await fingers(cdp, 'touchEnd');
	await page.waitForTimeout(300);
	expect(await inHand(page)).toBe(first);
	expect((await content(app)).shapes).toHaveLength(drawn);

	await hold(AT.lime);
	await fingers(cdp, 'touchEnd');
	await isInHand(page, LIME);
	await hold(AT.red, 50);
	await expect(ring(page)).toHaveCount(0);
	await fingers(cdp, 'touchEnd');
	expect(await inHand(page)).toBe(LIME);
	const now = (await content(app)).shapes.length;
	await page.waitForTimeout(200);
	await fingers(cdp, 'touchStart', [[500, 500], [600, 500]]);
	await fingers(cdp, 'touchEnd');
	await expect.poll(async () => (await content(app)).shapes.length).toBe(now - 1);

	await pen(cdp, 'mousePressed', [500, 600]); await pen(cdp, 'mouseMoved', [560, 600]); await pen(cdp, 'mouseReleased', [620, 600]);
	await page.waitForTimeout(300);
	await hold(AT.red);
	await expect(ring(page)).toHaveCount(0);
	await fingers(cdp, 'touchEnd');
	expect(await inHand(page)).toBe(LIME);
});

test("today's interface has none of it: with Alt it draws, and a Pencil held still is a dot", async ({ app, page }) => {
	const cdp = await start(app, 'actual');
	await page.keyboard.press('b');
	const before = (await content(app)).shapes.length;
	await page.keyboard.down('Alt');
	await app.stroke([300, 220], [420, 260]);
	await page.keyboard.up('Alt');
	await pen(cdp, 'mousePressed', AT.red); await page.waitForTimeout(700); await pen(cdp, 'mouseReleased', AT.red);
	expect((await content(app)).shapes).toHaveLength(before + 2);
	await expect(page.locator('.nu-pick')).toHaveCount(0);
});
