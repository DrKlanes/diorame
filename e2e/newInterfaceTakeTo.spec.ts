// «Llevar a…» in the new interface: the places of each mode, the video moved by hand, the door to the Super Riso Lab, and a panel that is open
// covering what is under it.
import type { Page } from '@playwright/test';
import { test, expect, contentOf } from './app';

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

/** How much the rim of a picture stands out from what is just inside it (0 to 255): the sheet is plain there but for its grain, so each side is
 *  taken as a whole. Of a video, the most of a few of its moments. */
const rim = (page: Page, data: Buffer, type: string) => page.evaluate(async ([base64, type]) => {
	const blob = await (await fetch(`data:${type};base64,${base64}`)).blob(), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })!;
	const measure = (from: CanvasImageSource, w: number, h: number) => {
		canvas.width = w; canvas.height = h;
		ctx.drawImage(from, 0, 0);
		const { data } = ctx.getImageData(0, 0, w, h), light = (x: number, y: number) => { const i = (y * w + x) * 4; return (data[i] + data[i + 1] + data[i + 2]) / 3; };
		const mean = (long: number, of: (along: number) => number) => { let sum = 0; for (let i = 20; i < long - 20; i++) sum += of(i); return sum / (long - 40); };
		const sides = [0, 1].flatMap(at => [
			mean(w, x => light(x, at)) - mean(w, x => light(x, 12)), mean(w, x => light(x, h - 1 - at)) - mean(w, x => light(x, h - 13)),
			mean(h, y => light(at, y)) - mean(h, y => light(12, y)), mean(h, y => light(w - 1 - at, y)) - mean(h, y => light(w - 13, y)),
		]);
		return Math.max(...sides.map(Math.abs));
	};
	if (!type.startsWith('video')) { const image = await createImageBitmap(blob); return measure(image, image.width, image.height); }
	const video = document.createElement('video');
	video.muted = true;
	video.src = URL.createObjectURL(blob);
	await new Promise((resolve, reject) => { video.onloadeddata = resolve; video.onerror = reject; });
	let most = 0;
	for (const share of [.05, .5, .9]) {
		await new Promise(resolve => { video.onseeked = resolve; video.currentTime = video.duration * share; });
		most = Math.max(most, measure(video, video.videoWidth, video.videoHeight));
	}
	return most;
}, [data.toString('base64'), type] as const);

test('the edge of the format is seen in Cine, on the edge of what goes out, and is in no picture nor video', async ({ app, page }) => {
	const line = page.locator('.nu-frame-line'), box = async (selector: string) => (await page.locator(selector).boundingBox())!;
	// Each mode has a format of its own.
	await app.button('Cine').click();
	await expect(line).toHaveCount(0);
	await key(page, 'format').click();
	await page.locator('.nu-look [data-key="1:1"]').click();
	await page.keyboard.press('Escape');
	await expect(line).toHaveCount(1);
	await expect(line).toHaveCSS('pointer-events', 'none');
	const onEdge = async () => expect(await box('.nu-frame-line')).toEqual(await box('canvas[data-drawing-canvas]'));
	const seen = async () => rim(page, await page.screenshot({ clip: await box('canvas[data-drawing-canvas]') }), 'image/png');
	const lens = page.locator('.nu-corner [data-loaded]');
	for (const paused of [false, true]) {
		if (paused) { await lens.click(); await expect(lens).toHaveAttribute('data-paused', 'true'); }
		await onEdge();
		// It is there to be seen, and this measure sees it.
		expect(await seen()).toBeGreaterThan(60);
	}
	await page.keyboard.press('Shift+D');
	await expect(page.locator('html')).toHaveAttribute('data-nu', 'dark');
	await expect.poll(seen).toBeGreaterThan(60);
	await page.keyboard.press('Shift+D');

	// With the interface hidden there is none, as in DRAW; and in DRAW the canvas has its own.
	await key(page, 'hide').click();
	await expect(line).toHaveCount(0);
	await key(page, 'show').click();
	await expect(line).toHaveCount(1);
	await app.button('Dibujar').click();
	await expect(line).toHaveCount(0);
	await app.button('Cine').click();

	const out = async (place: string) => {
		const download = page.waitForEvent('download', { timeout: 120_000 });
		await key(page, 'export').click();
		await to(page, place).click();
		await page.locator('.nu-do').click();
		return contentOf(await download);
	};
	expect(await rim(page, await out('capture'), 'image/png')).toBeLessThan(3);
	expect(await rim(page, await out('video'), 'video/mp4')).toBeLessThan(3);
	await expect(line).toHaveCount(1);

	// A take: on the screen while it is recorded, and not in it.
	await expect(page.getByRole('alertdialog')).toHaveCount(0);
	await key(page, 'export').click();
	await to(page, 'video').click();
	await page.getByRole('radio', { name: 'La muevo yo' }).click();
	await page.locator('.nu-do').click();
	await expect(page.locator('.nu-do')).toHaveText('Grabar toma');
	const take = page.waitForEvent('download', { timeout: 120_000 });
	await page.locator('.nu-do').click();
	await expect(page.locator('.nu-take')).toBeVisible();
	await onEdge();
	await page.waitForTimeout(1500);
	await expect(line).toBeVisible();
	await page.locator('.nu-take button').first().click();
	expect(await rim(page, await contentOf(await take), 'video/mp4')).toBeLessThan(3);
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
