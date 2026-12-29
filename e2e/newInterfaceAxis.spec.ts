// The axis of the symmetry in the new interface: moved and turned by hand, and what is drawn with it.
import type { CDPSession, Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Spot = [x: number, y: number];
const middleOf = async (page: Page, id: string): Promise<Spot> => { const b = (await page.locator(`[data-axis=${id}]`).first().boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (page: Page, id: string, dx: number, dy: number) => {
	const [x, y] = await middleOf(page, id);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + dx, y + dy, { steps: 10 });
	// The last step is taken on the next frame.
	await page.mouse.up();
};
/** What is painted, and how much of it differs from another picture. */
const picture = (app: App) => app.canvas.evaluate((c: HTMLCanvasElement) => { const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; s.getContext('2d')!.drawImage(c, 0, 0); return s.toDataURL(); });
const apart = (page: Page, a: string, b: string) => page.evaluate(async urls => {
	const [p, q] = await Promise.all(urls.map(async url => {
		const image = await createImageBitmap(await (await fetch(url)).blob()), s = new OffscreenCanvas(image.width, image.height), g = s.getContext('2d')!;
		g.drawImage(image, 0, 0);
		return g.getImageData(0, 0, s.width, s.height).data;
	}));
	let n = 0;
	for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 60) n++;
	return n;
}, [a, b]);
const symmetry = (page: Page) => page.getByRole('button', { name: /^Simetría/ }).evaluate(b => (b as HTMLElement).click());
const still = (page: Page) => page.waitForTimeout(500);

async function begin(app: App, page: Page) {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.button('Pincel').click();
	await app.button('Rojo').click();
	await symmetry(page);
	await page.mouse.move(350, 330);
	await app.canvasInReach();
}

test('the axis moved and turned: the stroke right after is not lost, is the same under the pen and once it is left, and the axis is not in the file', async ({ app, page }) => {
	await begin(app, page);
	await expect(page.locator('[data-axis]')).toHaveCount(1);
	await page.locator('[data-axis=grip]').click();
	await expect(page.locator('[data-axis]')).toHaveCount(5);
	await expect(page.locator('[data-axis=centre]')).toBeDisabled();
	await drag(page, 'turn', 90, 30);
	await drag(page, 'move', 60, 40);
	const placed = await middleOf(page, 'grip');

	// Straight onto the paper with the handles open: they go, and the stroke is there.
	await page.mouse.move(250, 260);
	await page.mouse.down();
	for (let i = 1; i <= 40; i++) await page.mouse.move(250 + i * 5, 260 + 50 * Math.sin(i / 5));
	await expect(page.locator('[data-axis]')).toHaveCount(1);
	await still(page);
	const live = await picture(app);
	await page.mouse.up();
	await still(page);
	const left = await picture(app);
	expect(await apart(page, live, left)).toBeLessThan(40);

	const first = await app.save('eje');
	expect(first.shapes).toHaveLength(2);
	expect(JSON.stringify(first)).not.toContain('symmetryAxis');
	await page.keyboard.press('Control+z');
	await still(page);
	expect(await apart(page, left, await picture(app))).toBeGreaterThan(2000);
	expect(await middleOf(page, 'grip')).toEqual(placed);
	await page.keyboard.press('Control+Shift+z');
	await still(page);
	expect(await apart(page, left, await picture(app))).toBeLessThan(40);

	// Moving it afterwards changes nothing of what is drawn, and «Al centro» puts it back.
	await page.locator('[data-axis=grip]').click();
	await drag(page, 'move', -90, 0);
	await page.locator('[data-axis=centre]').click();
	await expect(page.locator('[data-axis=centre]')).toBeDisabled();
	await page.keyboard.press('Escape');
	await expect(page.locator('[data-axis]')).toHaveCount(1);
	expect((await app.save()).shapes).toEqual(first.shapes);

	const again = await app.tab();
	await again.page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await again.open();
	await again.openFile('eje.dior', first);
	expect((await again.save()).shapes).toEqual(first.shapes);
});

for (const tool of ['Pincel', 'Blob', 'Borrador']) test(`${tool} with the axis tilted, by hand and held into a shape: what is seen is what stays, on both sides`, async ({ app, page }) => {
	await begin(app, page);
	await page.locator('[data-axis=grip]').click();
	await drag(page, 'turn', 60, 20);
	await page.keyboard.press('Escape');
	const loop = async (hold: number) => {
		await page.mouse.move(300, 300);
		const before = await picture(app);
		for (let tries = 1; ; tries++) {
			await page.mouse.down();
			for (let i = 1; i <= 38; i++) await page.mouse.move(300 + 70 * Math.sin(i / 6), 300 + 70 * (1 - Math.cos(i / 6)));
			const stopped = performance.now();
			await page.waitForTimeout(hold);
			const live = await picture(app);
			await page.mouse.up();
			const held = performance.now() - stopped;
			await still(page);
			// Half a second without moving makes a shape of the stroke: a slow machine that lets go that late has to draw it again.
			if (hold >= 500 || held < 450 || tries === 5) return live;
			for (let steps = 0; steps < 2 && await picture(app) !== before; steps++) { await page.keyboard.press('Control+z'); await still(page); }
			await page.mouse.move(300, 300);
		}
	};
	if (tool === 'Borrador') {
		await app.button('Blob').click();
		await loop(100);
	}
	await app.button(tool).click();
	await expect(page.locator('[data-axis=grip]')).toHaveCount(1);
	for (const [hold, steps] of [[100, 1], [1000, 2]]) {
		await page.mouse.move(300, 300);
		await app.canvasInReach();
		await still(page);
		const before = await picture(app), live = await loop(hold), left = await picture(app), drawn = await apart(page, before, left);
		expect(drawn).toBeGreaterThan(2000);
		// The Eraser takes away its dashed outline when it is let go.
		expect(await apart(page, live, left)).toBeLessThan(tool === 'Borrador' ? drawn / 100 : 40);
		// By hand it is one step of undo; held into a shape, two: the hand and the shape.
		for (let i = 0; i < steps; i++) await page.keyboard.press('Control+z');
		await still(page);
		expect(await apart(page, before, await picture(app))).toBeLessThan(40);
	}
});

const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', at: Spot[] = [], radius = 15) =>
	cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id, radiusX: radius, radiusY: radius })) });
const pen = (cdp: CDPSession, type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', [x, y]: Spot) =>
	cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen' });

test('the axis with the finger and with the Pencil: the palm does not move it', async ({ app, page }) => {
	await begin(app, page);
	const cdp = await page.context().newCDPSession(page), grip = await middleOf(page, 'grip');
	await touch(cdp, 'touchStart', [grip]);
	await touch(cdp, 'touchEnd');
	await expect(page.locator('[data-axis]')).toHaveCount(5);
	const middle = await middleOf(page, 'move'), to = (dx: number): Spot => [middle[0] + dx, middle[1]];
	const slide = async (radius: number) => { for (let i = 1; i <= 8; i++) await touch(cdp, 'touchMove', [to(i * 12)], radius); await touch(cdp, 'touchEnd'); await page.waitForTimeout(60); };

	await touch(cdp, 'touchStart', [middle]);
	await slide(15);
	const moved = await middleOf(page, 'move');
	expect(moved[0] - middle[0]).toBeGreaterThan(60);
	await page.locator('[data-axis=centre]').click();

	// A contact that grows into a palm: what it had moved goes back.
	await touch(cdp, 'touchStart', [middle]);
	await touch(cdp, 'touchMove', [to(30)]);
	await touch(cdp, 'touchMove', [to(45)]);
	await slide(45);
	expect(await middleOf(page, 'move')).toEqual(middle);

	// With the Pencil on one of the handles, and just after it lifts, a finger on another does nothing.
	const turn = await middleOf(page, 'turn');
	await pen(cdp, 'mousePressed', turn);
	for (let i = 1; i <= 8; i++) await pen(cdp, 'mouseMoved', [turn[0] + i * 10, turn[1]]);
	await page.waitForTimeout(60);
	const turned = await page.locator('[data-axis=move]').getAttribute('style');
	await touch(cdp, 'touchStart', [middle]);
	await slide(15);
	expect(await page.locator('[data-axis=move]').getAttribute('style')).toBe(turned);
	await pen(cdp, 'mouseReleased', [turn[0] + 80, turn[1]]);
	await touch(cdp, 'touchStart', [middle]);
	await slide(15);
	expect(await page.locator('[data-axis=move]').getAttribute('style')).toBe(turned);

	// And with the Pencil drawing, a palm on the handle at rest neither opens it nor cuts the stroke.
	await page.keyboard.press('Escape');
	const rest = await middleOf(page, 'grip');
	await pen(cdp, 'mousePressed', [300, 500]);
	for (let i = 1; i <= 15; i++) {
		await pen(cdp, 'mouseMoved', [300 + i * 8, 500 + 20 * Math.sin(i / 3)]);
		if (i === 5) await touch(cdp, 'touchStart', [rest], 30);
		if (i === 10) await touch(cdp, 'touchEnd');
	}
	await pen(cdp, 'mouseReleased', [420, 500]);
	await expect(page.locator('[data-axis]')).toHaveCount(1);
	expect((await app.save('palma')).shapes).toHaveLength(2);
});

test('the axis with the keyboard', async ({ app, page }) => {
	await begin(app, page);
	await page.locator('[data-axis=grip]').focus();
	await page.keyboard.press('Enter');
	const [x] = await middleOf(page, 'move');
	await page.locator('[data-axis=move]').focus();
	await page.keyboard.press('Shift+ArrowRight');
	await page.keyboard.press('ArrowRight');
	expect((await middleOf(page, 'move'))[0] - x).toBeCloseTo(11, 0);
	await page.locator('[data-axis=turn]').first().focus();
	for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
	await expect(page.locator('[data-axis=move]')).toHaveAttribute('style', /rotate\(0\.0524rad\)/);
	await page.keyboard.press('Escape');
	await expect(page.locator('[data-axis=grip]')).toBeFocused();
});

test('with the new interface off there is nothing to move the axis with, and the symmetry is the one of always', async ({ app, page }) => {
	await app.startDrawing();
	await page.keyboard.press('l');
	await symmetry(page);
	await app.canvasInReach();
	await app.stroke([300, 300], [500, 380]);
	await expect(page.locator('[data-axis]')).toHaveCount(0);
	expect((await app.save('hoy')).shapes).toHaveLength(2);
});
