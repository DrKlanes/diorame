// What steps.mjs and same.mjs share: a build served by itself, and the app open on it as a returning visitor with a drawing.
import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';

/** A throwaway Chromium that paints with the machine's GPU. */
export const GPU = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];

/** `name=<dir>` arguments, in order. */
export const versionsFrom = argv => argv.slice(2).filter(a => /^\w+=/.test(a)).map(a => [a.slice(0, a.indexOf('=')), resolve(a.slice(a.indexOf('=') + 1))]);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

export const serve = root => new Promise(ready => {
	const server = http.createServer((req, res) => {
		let file = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
		if (file.endsWith('\\') || file.endsWith('/')) file = join(file, 'index.html');
		if (!existsSync(file) || statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; }
		res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
		createReadStream(file).pipe(res);
	}).listen(0, '127.0.0.1', () => ready({ server, url: `http://localhost:${server.address().port}/` }));
});

/** Opens the app with `scene` («example» or a .dior) and returns the finder of its buttons. */
export async function openApp(page, url, scene) {
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, route => route.abort());
	await page.addInitScript(() => {
		localStorage.setItem('diorame-language', 'es');
		localStorage.setItem('diorame-onboarding-seen', 'true');
		localStorage.setItem('diorame-tour-seen', 'true');
		// Saving by download, as Safari does.
		for (const picker of ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker']) { Reflect.deleteProperty(Window.prototype, picker); Reflect.deleteProperty(window, picker); }
	});
	await page.goto(url);
	const button = name => page.getByRole('button', { name, exact: true });
	if (scene === 'example') {
		await button('Cargar escena de ejemplo').click();
		await button('Cargar escena de ejemplo').waitFor({ state: 'hidden', timeout: 60_000 });
	} else {
		await button('Cargar archivo').click();
		const chooser = page.waitForEvent('filechooser');
		await button('Abrir archivo…').click();
		await (await chooser).setFiles({ name: basename(scene), mimeType: 'application/octet-stream', buffer: readFileSync(scene) });
		await page.waitForFunction(() => document.elementFromPoint(650, 420)?.tagName === 'CANVAS', null, { timeout: 60_000 });
	}
	return button;
}
