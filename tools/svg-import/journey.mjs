// SVG files through the built app, as a person would: import with the panel's button, look, undo and redo, save.
// One line per file and, with --out, a picture of DRAW and one of CINEMA. The files are only read.
//
//   npx vite build --outDir <dir>
//   node tools/svg-import/journey.mjs --build <dir> [--out dir] file.svg|dir…
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { GPU, serve } from '../cinema-perf/app.mjs';

const args = process.argv.slice(2), opt = { build: 'build', out: null }, files = [];
for (let i = 0; i < args.length; i++) {
	if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
	else if (fs.statSync(args[i]).isDirectory()) files.push(...fs.readdirSync(args[i]).filter(f => /\.svgz?$/i.test(f)).map(f => path.join(args[i], f)));
	else files.push(args[i]);
}
if (opt.out) fs.mkdirSync(opt.out, { recursive: true });
const { server, url } = await serve(opt.build);
const browser = await chromium.launch({ args: GPU });

async function journey(file) {
	const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' });
	const page = await context.newPage();
	page.setDefaultTimeout(12_000);
	const asked = [], errors = [];
	page.on('request', r => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) asked.push(r.url()); });
	page.on('pageerror', e => errors.push(e.message));
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, r => r.abort());
	await page.addInitScript(() => {
		for (const [k, v] of [['language', 'es'], ['onboarding-seen', 'true'], ['tour-seen', 'true']]) localStorage.setItem('diorame-' + k, v);
		for (const picker of ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker']) { Reflect.deleteProperty(Window.prototype, picker); Reflect.deleteProperty(window, picker); }
	});
	await page.goto(url);
	const button = name => page.getByRole('button', { name, exact: true });
	const shot = async name => { if (opt.out) await page.screenshot({ path: path.join(opt.out, `${path.basename(file).replace(/\.svgz?$/i, '')}-${name}.png`) }); };
	const save = async name => {
		const download = page.waitForEvent('download');
		download.catch(() => {});
		await page.keyboard.press('Control+s');
		if (name) { const d = page.getByRole('dialog'); await d.getByRole('textbox').fill(name); await d.getByRole('button', { name: 'Guardar', exact: true }).click(); }
		return JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
	};
	await button('Empezar a dibujar').click();
	await page.waitForFunction(() => document.elementFromPoint(650, 420)?.tagName === 'CANVAS');
	// Something of one's own first: undoing the import must leave exactly this.
	await page.mouse.move(80, 120); await page.mouse.down(); await page.mouse.move(180, 160, { steps: 8 }); await page.mouse.up();
	const own = JSON.stringify((await save('prueba')).shapes);
	await page.waitForFunction(() => document.elementFromPoint(650, 420)?.tagName === 'CANVAS');
	await page.waitForTimeout(300);
	const chooser = page.waitForEvent('filechooser');
	await button('Importar imagen o SVG').click();
	const t0 = Date.now();
	await (await chooser).setFiles(file);
	const toast = page.locator('[data-sonner-toast]').filter({ hasText: 'SVG' }).first();
	await toast.waitFor({ timeout: 90_000 });
	const ms = Date.now() - t0;
	let said = (await toast.innerText()).replace(/\s*\n\s*/g, ' · ');
	// More groups than layers: it is offered on a single one, and taken.
	if (await button('En una capa').count()) {
		await shot('aviso');
		await button('En una capa').click();
		const came = page.locator('[data-sonner-toast]').filter({ hasText: /import|demasiado/ }).filter({ hasNotText: /grupos|caben/ }).first();
		await came.waitFor({ timeout: 90_000 });
		said += ' → ' + (await came.innerText()).replace(/\s*\n\s*/g, ' · ');
	}
	await page.waitForTimeout(400);
	await shot('dibujar');
	const row = { file: path.basename(file).slice(0, 26), ms, layers: '', shapes: '', KB: '', undo: '', redo: '', outside: asked.length, errors: errors.length, said };
	const saved = /importad[oa]s? (como|del)/.test(said) ? await save() : null;
	if (saved) {
		const text = JSON.stringify(saved.shapes);
		Object.assign(row, { layers: saved.totalLayers - 1, shapes: saved.shapes.length - 1, KB: Math.round(text.length / 1024) });
		await page.waitForTimeout(600);
		await page.keyboard.press('Control+z');
		row.undo = JSON.stringify((await save()).shapes) === own ? 'ok' : 'NO';
		await page.keyboard.press('Control+y');
		row.redo = JSON.stringify((await save()).shapes) === text ? 'ok' : 'NO';
		await button('Cine').click();
		await page.waitForTimeout(900);
		await shot('cine');
	}
	await context.close();
	return row;
}
const rows = [];
// Two at a time: nothing here is a speed measure but `ms`, which is only a hint.
const queue = [...files];
await Promise.all([0, 1].map(async () => { while (queue.length) { const f = queue.shift(); rows.push(await journey(f).catch(e => ({ file: path.basename(f), said: 'ERROR ' + e.message.split('\n')[0] }))); } }));
for (const r of rows) console.log(Object.entries(r).map(([k, v]) => `${k}=${v}`).join('  '));
await browser.close();
server.close();
