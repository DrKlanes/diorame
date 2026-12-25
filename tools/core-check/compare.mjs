// Two builds of the app on one page, to be compared by eye: the same drawing, the same camera, one or the other on screen.
//
//   node tools/core-check/compare.mjs [before=<build dir> after=<build dir>] [--wifi] [--no-window]
//
// Opens a window of the engine of Safari (Playwright's, nobody's browser). --wifi: for an iPad on the same network, at the address it says;
// only the two builds and the test drawings are served. Without folders: out/antes and out/despues. Ctrl+C, or closing the window, ends it.
import { webkit } from '@playwright/test';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { versionsFrom } from '../cinema-perf/app.mjs';

const here = dirname(fileURLToPath(import.meta.url)), page = join(here, 'compare'), out = join(here, 'out');
const wifi = process.argv.includes('--wifi'), host = wifi ? '0.0.0.0' : '127.0.0.1', PORT = 4710;
const given = Object.fromEntries(versionsFrom(process.argv)), builds = [given.before ?? join(out, 'antes'), given.after ?? join(out, 'despues')].map(d => resolve(d));
for (const dir of builds) if (!existsSync(join(dir, 'index.html'))) { console.error(`No build in ${dir}. See tools/core-check/README.md, «compare.mjs».`); process.exit(1); }

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.dior': 'application/json', '.woff2': 'font/woff2' };
const send = (res, file) => { res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); createReadStream(file).pipe(res); };
const site = (port, find) => new Promise((ready, failed) => {
	const server = http.createServer(async (req, res) => {
		const path = decodeURIComponent(new URL(req.url, 'http://x').pathname), [root, name] = find(path), file = resolve(root, `.${name}`);
		if (!(file + sep).startsWith(root + sep) || !existsSync(file) || statSync(file).isDirectory()) { res.statusCode = 404; res.end(); return; }
		if (name !== '/index.html' || root === page) { send(res, file); return; }
		// The app, with what the page needs to tell it what to do.
		const html = await readFile(file, 'utf8');
		res.setHeader('Content-Type', MIME['.html']);
		res.setHeader('Cache-Control', 'no-store');
		res.end(html.replace('<head>', '<head><script src="/__compare/child.js"></script><script src="/__compare/page.js"></script>'));
	}).once('error', failed).listen(port, host, () => ready(server));
});
const ofBuild = dir => path => path === '/__compare/child.js' ? [page, '/child.js'] : path === '/__compare/page.js' ? [here, '/page.js'] : path.startsWith('/__compare/') ? [out, path.slice('/__compare'.length)]
	// Without its worker: it would keep serving the build of the last time.
	: path === '/sw.js' ? [page, '/none'] : [dir, path === '/' ? '/index.html' : path];

await Promise.all([site(PORT, path => [page, path === '/' ? '/index.html' : path]), ...builds.map((dir, i) => site(PORT + 1 + i, ofBuild(dir)))]);
console.log(`Antes y después: http://localhost:${PORT}/`);
if (wifi) for (const a of Object.values(networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) console.log(`En el iPad, con la misma wifi: http://${a.address}:${PORT}/`);
if (!process.argv.includes('--no-window') && !wifi) {
	const browser = await webkit.launch({ headless: false }), context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-ES' }), tab = await context.newPage();
	await tab.goto(`http://localhost:${PORT}/`);
	tab.on('close', () => process.exit(0));
	browser.on('disconnected', () => process.exit(0));
}
