// The nodes of an SVG there and back: each file goes into the built app and out again with Ctrl+E, and paper.js, which has
// nothing to do with our reader, counts the nodes of what is filled on both sides. Also what the .dior weighs, and how much
// of it are the original nodes. Several builds in one go, to compare. The files are only read.
//
//   npx vite build --outDir <dir>
//   node tools/svg-import/nodes.mjs before=<dir> after=<dir> [--out dir] file.svg|dir…
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
import { serve, versionsFrom } from '../cinema-perf/app.mjs';

const args = process.argv.slice(2), files = [];
let out = null;
for (let i = 0; i < args.length; i++) {
	if (args[i] === '--out') out = args[++i];
	else if (/^\w+=/.test(args[i])) continue;
	else if (fs.statSync(args[i]).isDirectory()) files.push(...fs.readdirSync(args[i]).filter(f => /\.svg$/i.test(f)).map(f => path.join(args[i], f)));
	else files.push(args[i]);
}
if (out) fs.mkdirSync(out, { recursive: true });
const PAPER = createRequire(import.meta.url).resolve('paper/dist/paper-core.js');
const browser = await chromium.launch();
const counter = await browser.newPage();
await counter.addScriptTag({ path: PAPER });
/** Nodes and outlines of what is filled, and how many shapes carry a stroke (they come in as an outline of their own). Two
 *  nodes on the same place count as one: many files close an outline with a step of no length. */
const count = text => counter.evaluate(text => {
	paper.setup(new paper.Size(10, 10));
	const root = paper.project.importSVG(text, { insert: false });
	let nodes = 0, outlines = 0, strokes = 0;
	const walk = item => {
		if (item.clipMask || !item.visible) return;
		if (item instanceof paper.Shape) item = item.toPath(false);
		if (item instanceof paper.CompoundPath || item instanceof paper.Path) {
			if (item.strokeColor && item.strokeWidth) strokes++;
			if (!item.fillColor) return;
			for (const p of item.children ?? [item]) if (p.segments.length > 2 || p.curves.some(c => c.hasHandles())) { nodes += p.curves.filter(c => c.length > 1e-6).length + (p.closed ? 0 : 1); outlines++; }
			return;
		}
		(item.children ?? []).forEach(walk);
	};
	walk(root);
	return { nodes, outlines, strokes };
}, text);

/** One file through one build: what Ctrl+E writes of it, and what «Guardar» saves. */
async function thereAndBack(url, file) {
	const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: 'es-ES', serviceWorkers: 'block' });
	const page = await context.newPage();
	page.setDefaultTimeout(60_000);
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, r => r.abort());
	await page.addInitScript(() => {
		for (const [k, v] of [['language', 'es'], ['onboarding-seen', 'true'], ['tour-seen', 'true']]) localStorage.setItem('diorame-' + k, v);
		for (const picker of ['showSaveFilePicker', 'showOpenFilePicker', 'showDirectoryPicker']) { Reflect.deleteProperty(Window.prototype, picker); Reflect.deleteProperty(window, picker); }
	});
	await page.goto(url);
	const button = name => page.getByRole('button', { name, exact: true });
	const downloaded = async press => {
		const download = page.waitForEvent('download');
		await press();
		return fs.readFileSync(await (await download).path(), 'utf8');
	};
	await button('Empezar a dibujar').click();
	await page.waitForFunction(() => document.elementFromPoint(650, 420)?.tagName === 'CANVAS');
	const chooser = page.waitForEvent('filechooser');
	await button('Importar imagen o SVG').click();
	await (await chooser).setFiles(file);
	const came = page.locator('[data-sonner-toast]').filter({ hasText: /importad[oa]s? (como|del)/ }).first();
	await came.or(button('En una capa')).first().waitFor();
	if (await button('En una capa').count()) { await button('En una capa').click(); await came.waitFor(); }
	const svg = await downloaded(async () => {
		await page.keyboard.press('Control+e');
		// Over 800 shapes it asks first.
		await button('Continuar').click({ timeout: 1500 }).catch(() => {});
	});
	await page.waitForFunction(() => document.elementFromPoint(650, 420)?.tagName === 'CANVAS');
	const dior = JSON.parse(await downloaded(async () => {
		await page.keyboard.press('Control+s');
		const dialog = page.getByRole('dialog');
		await dialog.getByRole('textbox').fill('nodos');
		await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
	}));
	await context.close();
	return { svg, dior };
}

const versions = await Promise.all(versionsFrom(process.argv).map(async ([name, dir]) => ({ name, ...await serve(dir) })));
const rows = [];
async function measure(file, at) {
	const name = path.basename(file, '.svg'), was = await count(fs.readFileSync(file, 'utf8')).catch(() => ({ nodes: 'not read by paper.js' }));
	const row = rows[at] = { file: name.slice(0, 28), outlines: was.outlines, strokes: was.strokes, nodes: was.nodes };
	for (const v of versions) {
		try {
			const { svg, dior } = await thereAndBack(v.url, file), now = await count(svg);
			const KB = Math.round(JSON.stringify(dior.shapes).length / 102.4) / 10, kept = dior.shapes.filter(s => s.nodes);
			Object.assign(row, { [v.name]: now.nodes, [v.name + ' outlines']: now.outlines, [v.name + ' KB']: KB });
			if (kept.length) Object.assign(row, { [v.name + ' kept']: `${kept.length}/${dior.shapes.length}`, [v.name + ' nodes KB']: Math.round(kept.reduce((n, s) => n + JSON.stringify(s.nodes).length, 0) / 102.4) / 10 });
			if (out) { fs.writeFileSync(path.join(out, `${name}-${v.name}.svg`), svg); fs.writeFileSync(path.join(out, `${name}-${v.name}.dior`), JSON.stringify(dior)); }
		} catch (e) { row[v.name] = 'ERROR ' + String(e.message).split('\n')[0].slice(0, 60); }
	}
}
// Three at a time: nothing here is a speed measure.
const queue = files.map((f, i) => [f, i]);
await Promise.all([0, 1, 2].map(async () => { while (queue.length) await measure(...queue.shift()); }));
console.table(rows);
await browser.close();
for (const v of versions) v.server.close();
