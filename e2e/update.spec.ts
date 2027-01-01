// A new version published with the app open: «Recargar» in its notice brings it, and the drawing comes along. The app is
// served from here with its service worker, and «publishing» is a sw.js that has changed.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { test as base, expect } from './app';

const BUILD = fileURLToPath(new URL('../build', import.meta.url));
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };

const test = base.extend<{ site: { url: string; publish: () => void } }>({
	site: async ({ browserName: _ }, use) => {
		let published = false;
		const server = createServer(async (request, response) => {
			const path = new URL(request.url!, 'http://localhost').pathname;
			const file = path.endsWith('/') ? `${path}index.html` : path;
			try {
				const body = await readFile(join(BUILD, file));
				response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
				response.end(path === '/sw.js' && published ? `${body}\n// the next version` : body);
			} catch { response.writeHead(404).end(); }
		});
		await new Promise<void>(resolve => { server.listen(0, 'localhost', resolve); });
		await use({ url: `http://localhost:${(server.address() as AddressInfo).port}/`, publish: () => { published = true; } });
		server.closeAllConnections();
		server.close();
	},
});
test.use({ serviceWorkers: 'allow' });

for (const visit of ['first', 'second']) {
	test(`«Recargar» of the notice, on the ${visit} visit and right after a stroke, reloads and keeps the stroke`, async ({ app, page, site }) => {
		let asked = 0;
		page.on('dialog', () => { asked++; });
		await page.goto(site.url);
		await page.evaluate(async () => { await navigator.serviceWorker.ready; });
		await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
		if (visit === 'second') await page.reload();
		await app.button('Empezar a dibujar').click();
		await app.canvasInReach();
		await app.stroke([400, 400], [700, 460]);

		site.publish();
		await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
		const reload = page.getByRole('listitem').getByRole('button', { name: 'Recargar' });
		await expect(reload).toBeVisible();
		await app.stroke([400, 500], [700, 560]);
		const loaded = page.waitForEvent('load');
		await reload.click();
		await loaded;
		expect(asked, 'the browser asks once about leaving').toBeLessThanOrEqual(1);
		await page.getByRole('button', { name: /Continuar trabajo anterior/ }).click();
		await app.canvasInReach();
		expect((await app.save('Tras recargar')).shapes).toHaveLength(2);
	});
}

/** The height of the box of the notice, and how far its button is from getting out of it. */
const boxed = (page: Page) => page.locator('[data-sonner-toast]').evaluate(el => {
	const box = el.getBoundingClientRect(), all = [...el.querySelectorAll('[data-content], [data-button]')].map(part => part.getBoundingClientRect().bottom), button = el.querySelector('[data-button]')!.getBoundingClientRect();
	return { top: box.top, height: box.height, room: box.bottom - Math.max(...all), button: [button.left, button.top, button.width, button.height] };
});

test('the notice of a new version, out as soon as the app starts, always holds its button, under the mouse and once pressed', async ({ page, site }) => {
	// The new version is never let in: «Recargando…» stays for it to be looked at.
	await page.addInitScript(() => { localStorage.setItem('diorame-interfaz', 'nueva'); ServiceWorker.prototype.postMessage = () => {}; });
	await page.goto(site.url);
	await page.evaluate(async () => { await navigator.serviceWorker.ready; });
	site.publish();
	await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; await r.update(); while (!r.waiting) await new Promise(done => setTimeout(done, 50)); });
	await page.reload();
	const notice = page.locator('[data-sonner-toast]');
	await expect(notice).toBeVisible();
	await expect(page.locator('html')).toHaveAttribute('data-nu', 'light');
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(600);
	const still = await boxed(page);
	expect(still.room).toBeGreaterThan(5);
	await notice.hover();
	await page.waitForTimeout(600);
	if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, clip: { x: page.viewportSize()!.width - 560, y: 40, width: 560, height: 180 } });
	expect(await boxed(page)).toEqual(still);
	await notice.getByRole('button', { name: 'Recargar' }).click();
	await expect(notice.getByRole('button', { name: 'Recargando…' })).toBeVisible();
	expect(await boxed(page)).toEqual(still);
	await page.waitForTimeout(600);
	expect(await boxed(page)).toEqual(still);
	await expect(notice).toContainText('Nueva versión disponible');
});
