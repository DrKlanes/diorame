// The eye of each layer, always in the strip of the new interface: one press hides or shows, and nothing else moves; and the options of the chosen
// layer come out at its left, in the same row: options, eye, sheet. Going up or down they stay, and the eye goes with its sheet.
import type { Page } from '@playwright/test';
import { test, expect, type App } from './app';

type Box = { x: number; y: number; width: number; height: number };
const boxes = (page: Page, selector: string) => page.locator(selector).evaluateAll(all => all.map(el => { const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; }));
const mid = (b: Box) => b.y + b.height / 2;
const eyes = (page: Page) => boxes(page, '.nu-eye'), drawn = (page: Page) => boxes(page, '.nu-eye > .nu-icon'), sheets = (page: Page) => boxes(page, '.nu-sheet');
const chosen = (page: Page) => page.locator('.nu-sheet[aria-pressed=true]').getAttribute('data-sheet').then(Number);
const hidden = (page: Page) => page.locator('.nu-eye').evaluateAll(all => all.flatMap((el, i) => ('off' in (el as HTMLElement).dataset ? [i] : [])));

/** Still for a while: on a slow machine the strip takes longer to settle, and what is measured before would seem to have moved. */
const atRest = async (page: Page) => {
	let last = '';
	await expect.poll(async () => { const before = last; last = JSON.stringify([await eyes(page), await sheets(page)]); return last === before; }, { intervals: [250] }).toBe(true);
};

async function begin(app: App, page: Page, n: number, [width, height]: readonly [number, number]) {
	await page.setViewportSize({ width, height });
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.canvasInReach();
	await app.stroke([250, 300], [450, 320]);
	for (let i = 1; i < n; i++) await page.locator('.nu-four [data-key=duplicate]').click();
	await expect(page.locator('.nu-sheet')).toHaveCount(n);
	const cdp = await page.context().newCDPSession(page);
	const pen = (type: 'mouseMoved' | 'mousePressed' | 'mouseReleased', x: number, y: number) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'pen' });
	const finger = (type: 'touchStart' | 'touchEnd', at?: [number, number]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1], id: 0, radiusX: 12, radiusY: 12 }] : [] });
	// The mouse away and the strip at rest.
	await page.mouse.move(300, 420);
	await page.waitForTimeout(1100);
	return {
		penTap: async (x: number, y: number) => { await pen('mouseMoved', x - 4, y); await pen('mouseMoved', x, y); await page.waitForTimeout(180); await pen('mousePressed', x, y); await pen('mouseReleased', x, y); await pen('mouseMoved', x, y); await page.waitForTimeout(220); },
		// It lifts when it lifts, whether the page has answered the start or not: waiting for that, on a slow machine the finger would rest for longer than a tap.
		fingerTap: async (x: number, y: number) => { const down = finger('touchStart', [x, y]); await page.waitForTimeout(40); await Promise.all([down, finger('touchEnd')]); await page.waitForTimeout(220); },
	};
}
const SIZES = [[1180, 820], [820, 1180]] as const;

for (const size of SIZES) for (const n of [1, 10]) test(`${n} layers at ${size.join('×')}: the first press hides, with a finger and with the Pencil, and nothing opens or moves`, async ({ app, page }) => {
	const { penTap, fingerTap } = await begin(app, page, n, size);
	for (const mode of ['Dibujar', 'Cine']) {
		if (mode === 'Cine') { await app.button('Cine').click(); await page.mouse.move(300, 420); await page.waitForTimeout(1100); }
		await atRest(page);
		const row = await eyes(page), look = await drawn(page), leaf = await sheets(page), [slab] = await boxes(page, '.nu-slab'), who = await chosen(page);
		expect(slab.width).toBe(102);
		row.forEach((b, i) => {
			// Between the edge and its sheet, all of it, and its drawing at the height of the sheet and clear of it.
			expect(Math.abs(b.x - slab.x)).toBeLessThan(.6);
			expect(Math.abs(b.x + b.width - leaf[i].x)).toBeLessThan(.6);
			expect(Math.abs(mid(look[i]) - mid(leaf[i]))).toBeLessThan(.6);
			expect(leaf[i].x - (look[i].x + look[i].width)).toBeGreaterThan(2.4);
			expect(look[i].width).toBe(16);
			if (i) expect(Math.abs(b.y + b.height - row[i - 1].y)).toBeLessThan(.6);
		});
		for (const [tap, at] of [[penTap, 0], [fingerTap, n - 1]] as const) {
			// Right after the Pencil a finger is the palm.
			if (tap === fingerTap) await page.waitForTimeout(900);
			const spot = [row[at].x + 5, mid(row[at])] as const;
			await tap(...spot);
			await expect.poll(() => hidden(page)).toEqual([at]);
			await tap(...spot);
			await expect.poll(() => hidden(page)).toEqual([]);
		}
		expect(await eyes(page)).toEqual(row);
		expect(await sheets(page)).toEqual(leaf);
		expect(await chosen(page)).toBe(who);
		await expect(page.locator('.nu-tab')).not.toHaveAttribute('data-open');
	}
	// In the larger view, the same ones.
	await page.locator('.nu-layers > [data-key=wide]').click();
	await page.waitForTimeout(900);
	await expect(page.locator('[data-eye]')).toHaveCount(n);
	expect((await eyes(page))[0].x).toBeGreaterThan((await boxes(page, '.nu-tower'))[0].x + 300);
	expect(app.errors).toEqual([]);
});

for (const size of SIZES) for (const n of [1, 10]) test(`${n} layers at ${size.join('×')}: options, eye and sheet in one row; going up or down the options stay and the eye goes`, async ({ app, page }) => {
	await begin(app, page, n, size);
	const tab = page.locator('.nu-tab');
	const inRow = async () => {
		const { t, e, s, i } = await page.evaluate(() => { const at = document.querySelector('.nu-sheet[aria-pressed=true]') as HTMLElement, i = Number(at.dataset.sheet), eye = document.querySelectorAll('.nu-eye')[i], box = (el: Element) => { const { x, y, width, height } = el.getBoundingClientRect(); return { x, y, width, height }; }; return { i, t: box(document.querySelector('.nu-tab')!), e: box(eye.firstElementChild!), s: box(at) }; });
		expect(t.x + t.width, 'the options end before the eye').toBeLessThanOrEqual(e.x);
		expect(e.x + e.width, 'and the eye before the sheet').toBeLessThanOrEqual(s.x);
		expect(Math.abs(mid(t) - mid(e))).toBeLessThan(.7);
		expect(Math.abs(mid(s) - mid(e))).toBeLessThan(.7);
		return i;
	};
	for (const at of n === 1 ? [0] : [0, 5, n - 1]) {
		const sheet = page.locator(`.nu-sheet[data-sheet="${at}"]`);
		if (await chosen(page) !== at) await sheet.click();
		await sheet.click();
		for (let i = 0; i < 8; i++) { await inRow(); await page.waitForTimeout(30); }
		await page.waitForTimeout(350);
		await expect(tab).toHaveAttribute('data-open', 'true');
		expect(await tab.locator('[data-key]').evaluateAll(all => all.map(el => (el as HTMLElement).dataset.key))).toEqual(['delete', 'merge', 'duplicate', 'up', 'down', 'pin', 'solo']);
		expect((await tab.boundingBox())!.width).toBeLessThan(330 + 38); // 38: «Solo esta capa» (v4.1.0)
		// Its eye, with them out: they stay.
		await app.button(`Ocultar capa ${at + 1}`).click();
		expect(await hidden(page)).toEqual([at]);
		await app.button(`Mostrar capa ${at + 1}`).click();
		await expect(tab).toHaveAttribute('data-open', 'true');
		if (n > 1) {
			const there = at === n - 1 ? 'down' : 'up', by = there === 'up' ? 1 : -1;
			const spots = () => tab.locator('[data-key]').evaluateAll(all => all.map(el => { const { x, y } = el.getBoundingClientRect(); return [Math.round(x), Math.round(y)]; }));
			const were = await spots(), key = (await tab.locator(`[data-key=${there}]`).boundingBox())!;
			// Three in a row on the same point of the screen, the last ones before the sheets are still.
			await page.mouse.move(key.x + key.width / 2, mid(key));
			for (let step = 1; step <= 3; step++) {
				await page.mouse.down();
				await page.mouse.up();
				await expect.poll(() => chosen(page)).toBe(at + by * step);
				for (let i = 0; i < 3; i++) {
					expect(await spots(), 'the options stay').toEqual(were);
					const who = at + by * step;
					const [e, s] = await page.evaluate(k => [document.querySelectorAll('.nu-eye > .nu-icon')[k], document.querySelectorAll('.nu-sheet')[k]].map(el => { const b = el.getBoundingClientRect(); return b.y + b.height / 2; }), who);
					expect(Math.abs(e - s), 'the eye goes with its sheet').toBeLessThan(.7);
					await page.waitForTimeout(30);
				}
			}
			await page.waitForTimeout(500);
			expect(await spots()).toEqual(were);
			await expect(tab).toHaveAttribute('data-open', 'true');
			// The eye next to them is of another layer now, and is pressed as any other.
			const beside = (await eyes(page))[at];
			await page.mouse.click(beside.x + 6, mid(beside));
			expect(await hidden(page)).toEqual([at]);
			await page.mouse.click(beside.x + 6, mid(beside));
			await expect(tab).toHaveAttribute('data-open', 'true');
			expect(await spots()).toEqual(were);
			// Closed and opened again, in the row of the layer.
			await page.keyboard.press('Escape');
			await page.waitForTimeout(350);
			await page.locator('.nu-sheet[aria-pressed=true]').click();
			await page.waitForTimeout(400);
			expect(await inRow()).toBe(at + by * 3);
		}
		await page.keyboard.press('Escape');
		await expect(tab).not.toHaveAttribute('data-open');
	}
	expect(app.errors).toEqual([]);
});

test('a finger that taps while the page is busy has tapped all the same', async ({ app, page }) => {
	await begin(app, page, 1, SIZES[0]);
	const [eye] = await eyes(page), cdp = await page.context().newCDPSession(page);
	await page.evaluate(() => window.addEventListener('pointerdown', () => { const until = performance.now() + 900; while (performance.now() < until); }, { once: true }));
	const touch = (type: 'touchStart' | 'touchEnd', touchPoints: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
	const down = touch('touchStart', [{ x: eye.x + 5, y: mid(eye) }]);
	await new Promise(resolve => { setTimeout(resolve, 60); });
	await Promise.all([down, touch('touchEnd', [])]);
	await expect.poll(() => hidden(page)).toEqual([0]);
});

test('the eye goes with its sheet when it is dragged', async ({ app, page }) => {
	await begin(app, page, 4, SIZES[0]);
	const [first] = await sheets(page);
	await page.mouse.move(first.x + 20, mid(first));
	await page.waitForTimeout(500);
	const from = (await sheets(page))[0], to = (await sheets(page))[3];
	await page.mouse.move(from.x + 20, mid(from));
	await page.mouse.down();
	for (let i = 1; i <= 8; i++) {
		await page.mouse.move(from.x + 20, mid(from) + (mid(to) - mid(from)) * i / 8);
		await page.waitForTimeout(40);
		const [e, s] = [(await drawn(page))[0], (await sheets(page))[0]];
		expect(Math.abs(mid(e) - mid(s))).toBeLessThan(14);
	}
	await page.waitForTimeout(400);
	expect(Math.abs(mid((await drawn(page))[0]) - mid((await sheets(page))[0]))).toBeLessThan(.7);
	await page.mouse.up();
	await page.waitForTimeout(600);
	expect(await chosen(page)).toBe(3);
	expect(await hidden(page)).toEqual([]);
});
