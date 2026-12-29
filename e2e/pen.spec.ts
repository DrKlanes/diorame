// The pen drawing and another contact on the canvas: the palm has no say, and a pen that leaves without a word holds nobody back.
import type { CDPSession, Page } from '@playwright/test';
import { test, expect } from './app';

const LINE: [number, number][] = [[400, 300], [440, 312], [480, 300], [520, 312], [560, 300], [600, 312], [640, 300], [680, 300]];
const pen = (cdp: CDPSession, type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', [x, y]: [number, number]) =>
	cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', at: { x: number; y: number }[] = []) =>
	cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map((q, id) => ({ ...q, id, radiusX: 30, radiusY: 40 })) });
const penGoes = async (page: Page, cdp: CDPSession, from: number, to: number) => {
	for (let i = from; i < to; i++) {
		await pen(cdp, i ? 'mouseMoved' : 'mousePressed', LINE[i]);
		await page.waitForTimeout(16);
	}
};
const fingerDraws = async (cdp: CDPSession) => {
	await touch(cdp, 'touchStart', [{ x: 400, y: 500 }]);
	for (let i = 1; i <= 10; i++) await touch(cdp, 'touchMove', [{ x: 400 + i * 20, y: 500 + (i % 2) * 6 }]);
	await touch(cdp, 'touchEnd');
};
const width = (shape: { points: unknown[] }) => {
	const s = shape as { points: { x: number }[]; originalPoints?: { x: number }[] }, xs = (s.originalPoints ?? s.points).map(q => q.x);
	return Math.round(Math.max(...xs) - Math.min(...xs));
};

for (const look of ['actual', 'nueva']) test(`${look}: a palm that lands, lifts, moves or is cancelled leaves the stroke of the pen whole`, async ({ app, page }) => {
	await page.addInitScript(which => localStorage.setItem('diorame-interfaz', which), look);
	await app.startDrawing();
	const cdp = await page.context().newCDPSession(page);
	const PALM = { x: 700, y: 560 };
	const stroke = async (before: () => Promise<unknown>, during: () => Promise<unknown>) => {
		await before();
		await penGoes(page, cdp, 0, 4);
		await during();
		await penGoes(page, cdp, 4, LINE.length);
		await pen(cdp, 'mouseReleased', LINE[LINE.length - 1]);
		await touch(cdp, 'touchEnd').catch(() => {});
	};
	const nothing = async () => {};
	await stroke(nothing, nothing);
	await stroke(nothing, async () => { await touch(cdp, 'touchStart', [PALM]); await touch(cdp, 'touchEnd'); });
	await stroke(() => touch(cdp, 'touchStart', [PALM]), () => touch(cdp, 'touchEnd'));
	await stroke(() => touch(cdp, 'touchStart', [PALM]), () => touch(cdp, 'touchCancel'));
	await stroke(() => touch(cdp, 'touchStart', [PALM]), () => touch(cdp, 'touchMove', [{ x: 760, y: 600 }]));
	const saved = await app.save('palma');
	expect(saved.shapes).toHaveLength(5);
	expect(new Set(saved.shapes.map(width)).size).toBe(1);
});

for (const look of ['actual', 'nueva']) test(`${look}: the pen leaves without a word and a finger draws: both strokes are there`, async ({ app, page }) => {
	await page.addInitScript(which => localStorage.setItem('diorame-interfaz', which), look);
	// As Safari does: a touch says what it is of, and the pen is one of them.
	await page.addInitScript(() => Object.defineProperty(Touch.prototype, 'touchType', { get() { return this.identifier === 99 ? 'stylus' : 'direct'; } }));
	await app.startDrawing();
	const cdp = await page.context().newCDPSession(page);
	await penGoes(page, cdp, 0, 1);
	await app.canvas.evaluate(canvas => {
		const target = document.querySelector('canvas[data-drawing-canvas]') ?? canvas;
		const mark = new Touch({ identifier: 99, target, clientX: 400, clientY: 300 });
		target.dispatchEvent(new TouchEvent('touchstart', { touches: [mark], targetTouches: [mark], changedTouches: [mark], bubbles: true, cancelable: true }));
	});
	await penGoes(page, cdp, 1, LINE.length);
	await fingerDraws(cdp);
	await fingerDraws(cdp);
	expect((await app.save('perdido')).shapes).toHaveLength(3);
});

test('the app goes to the background with the pen on it: back again, a finger draws', async ({ app, page }) => {
	await app.startDrawing();
	const cdp = await page.context().newCDPSession(page);
	await penGoes(page, cdp, 0, LINE.length);
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
	// Coming back, a finger is not listened to for 150 ms (canvas/gestureReset.ts).
	await page.waitForTimeout(250);
	await fingerDraws(cdp);
	expect((await app.save('segundo plano')).shapes).toHaveLength(1);
});
