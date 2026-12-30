// «Llevar a…» in the new interface: the places of each mode, the video moved by hand, the door to the Super Riso Lab, and a panel that is open
// covering what is under it.
import type { Page } from '@playwright/test';
import { test, expect } from './app';

const key = (page: Page, id: string) => page.locator(`.nu [data-key=${id}]`).first();
const to = (page: Page, id: string) => page.locator(`[data-to=${id}]`);
const places = (page: Page) => page.locator('[data-to]').evaluateAll(all => all.map(el => (el as HTMLElement).innerText.trim()));

test.beforeEach(async ({ app, page }) => {
	await page.addInitScript(() => localStorage.setItem('diorame-interfaz', 'nueva'));
	await app.startDrawing();
	await app.stroke([500, 350], [800, 380]);
});

test('every place is in one grid, in the same order in each mode', async ({ app, page }) => {
	await key(page, 'export').click();
	expect(await places(page)).toEqual(['Imagen', 'SVG', 'Timelapse', 'Diorama', 'Super Riso Lab']);
	const rows = () => page.locator('[data-to]').evaluateAll(all => new Set(all.map(el => Math.round(el.getBoundingClientRect().top))).size);
	expect(await rows()).toBe(1);
	await page.keyboard.press('Escape');
	await app.button('Cine').click();
	await key(page, 'export').click();
	expect(await places(page)).toEqual(['Imagen', 'Vídeo', 'Diorama', 'Super Riso Lab']);
	await page.keyboard.press('Escape');
	await app.button('Dibujar').click();
	await key(page, 'file').click();
	await page.locator('.nu-item[data-key=animation]').click();
	await key(page, 'export').click();
	expect(await places(page)).toEqual(['Imagen', 'SVG', 'Timelapse', 'Vídeo', 'GIF', 'Secuencia', 'Diorama', 'Super Riso Lab']);
	expect(await rows()).toBe(2);
});

test('the video moved by hand: from another camera it goes to the Free one, and with it is what is asked first', async ({ app, page }) => {
	await app.button('Cine').click();
	await key(page, 'export').click();
	await to(page, 'video').click();
	const own = page.getByRole('radio', { name: 'Sola' }), me = page.getByRole('radio', { name: 'La muevo yo' });
	await expect(own).toHaveAttribute('aria-checked', 'true');
	await expect(page.locator('.nu-do')).toHaveText('Exportar vídeo');
	await me.click();
	await page.locator('.nu-do').click();
	await expect(page.locator('.nu-do')).toHaveText('Grabar toma');
	await page.locator('.nu-do').click();
	await expect(page.locator('.nu-take')).toBeVisible();
	await page.getByRole('button', { name: 'Descartar la toma' }).click();
	await expect(page.locator('.nu-take')).toHaveCount(0);

	await key(page, 'export').click();
	await to(page, 'video').click();
	await expect(me).toHaveAttribute('aria-checked', 'true');
	await expect(page.locator('.nu-do')).toHaveText('Grabar toma');
});

/** A Lab that answers as the real one and keeps what it is sent. */
const LAB = `<!doctype html><title>Lab</title><script>
	const say = type => opener.postMessage({ type: 'superriso:' + type }, '*');
	addEventListener('message', async e => {
		if (e.data.type === 'superriso:ping') say('ready');
		if (e.data.type === 'superriso:image') { window.got = { name: e.data.name, view: e.data.drawView, dior: JSON.parse(await e.data.data.text()) }; say('received'); }
	});
	say('ready');
</script>`;
type Got = { name: string; view: Record<'x' | 'y' | 'w' | 'h', number>; dior: Record<string, unknown> };

for (const framed of [false, true]) test(`the Lab gets the same drawing and the same frame from the three doors${framed ? ', with a format' : ''}`, async ({ app, page }) => {
	test.setTimeout(120_000);
	await page.context().route('https://super-riso.dumaker.com/**', route => route.fulfill({ contentType: 'text/html', body: LAB }));
	// Without what prints, that here takes seconds for each picture.
	await page.route(/applySuperRiso/, () => {});
	const format = async (type: string) => { await key(page, 'format').click(); await page.locator(`.nu-look [data-key="${type}"]`).click(); await page.keyboard.press('Escape'); };
	if (framed) await format('1:1');
	// Something with a surface: the other stroke is a line, that a Blob does not fill.
	await page.mouse.move(420, 480);
	await page.mouse.down();
	for (const [x, y] of [[620, 470], [640, 600], [430, 610], [420, 482]]) await page.mouse.move(x, y, { steps: 6 });
	await page.mouse.up();
	// On a second layer, that is seen from another place.
	await key(page, 'add').click();
	let lab: Page | null = null;
	const launched = async (open: () => Promise<unknown>): Promise<Got> => {
		if (!lab) { const popup = page.waitForEvent('popup'); await open(); lab = await popup; }
		else { await lab.evaluate(() => { delete (window as { got?: unknown }).got; }); await open(); }
		await expect.poll(() => lab!.evaluate(() => 'got' in window).catch(() => false), { timeout: 20_000 }).toBe(true);
		const got = await lab.evaluate(() => (window as unknown as { got: Got }).got);
		await page.bringToFront();
		return got;
	};
	const fromPanel = () => launched(async () => { await key(page, 'export').click(); await to(page, 'print').click(); await page.locator('.nu-do').click(); });

	const drawn = await fromPanel();
	await app.button('Cine').click();
	// CINEMA with a view and a frame of its own.
	await page.mouse.move(650, 420);
	await page.keyboard.down('Control');
	await page.mouse.wheel(0, -300);
	await page.keyboard.up('Control');
	await format('16:9');
	const panel = await fromPanel();
	await page.locator('[data-fx=superRiso]').click();
	await page.locator('[data-opt=settings]').click();
	const effect = await launched(() => page.locator('.nu-print').getByRole('button', { name: 'Seguir en el Lab' }).click());
	// CINEMA is as it was.
	await expect(page.locator('[data-fx=superRiso]')).toBeVisible();

	for (const got of [panel, effect]) {
		expect(got.name).toBe(drawn.name);
		for (const side of ['x', 'y', 'w', 'h'] as const) expect(got.view[side]).toBeCloseTo(drawn.view[side], 3);
		expect(got.dior.shapes).toEqual(drawn.dior.shapes);
		expect(got.dior.format).toEqual(drawn.dior.format);
	}
	if (framed) expect(drawn.view.w).toBeCloseTo(drawn.view.h, 0);
});

/** Where the sheets are, at rest or open. */
const sheets = (page: Page) => page.locator('.nu-layers [data-sheet], .nu-layers button').evaluateAll(all => all.map(el => { const b = el.getBoundingClientRect(); return `${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.width)}`; }).join(' '));

for (const pointer of ['mouse', 'pen'] as const) test(`what an open panel covers does not answer, and does at once when it closes: ${pointer}`, async ({ page }) => {
	const move = async (x: number, y: number) => {
		if (pointer === 'mouse') await page.mouse.move(x, y);
		else await page.evaluate(([x, y]) => { document.elementFromPoint(x, y)?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, composed: true, clientX: x, clientY: y, pointerType: 'pen', pointerId: 7, isPrimary: true })); }, [x, y]);
		await page.waitForTimeout(pointer === 'pen' ? 220 : 90);
	};
	await move(600, 500);
	await key(page, 'export').click();
	await move(600, 500);
	await page.waitForTimeout(700);
	const slab = (await page.locator('.nu-layers .nu-slab').boundingBox())!, panel = (await page.locator('.nu-export .nu-paper').boundingBox())!;
	const x = slab.x + slab.width / 2, bottom = panel.y + panel.height - 6;
	expect(bottom).toBeGreaterThan(slab.y + 20);
	const rest = await sheets(page);
	for (let y = slab.y + 4; y < Math.min(bottom, slab.y + slab.height); y += 24) { await move(x, y); expect(await sheets(page), `at ${y}`).toBe(rest); }
	await page.keyboard.press('Escape');
	await page.waitForTimeout(400);
	await move(x, slab.y + 40);
	await expect.poll(() => sheets(page)).not.toBe(rest);
});
