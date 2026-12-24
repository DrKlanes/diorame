// What Diorame makes of an SVG against what Chrome draws, pixel by pixel. For each file: how many shapes and points it
// takes, how many pixels differ (edges fall half a pixel aside: a line) and how many of those form blocks (a shape
// missing, misplaced or filled wrong: must be 0 but for what is told as lost). With --out, a sheet per file: Chrome |
// Diorame | where they differ. `--layers 1`: whole on a single layer, as the notice offers. The files are only read.
//   node tools/svg-import/fidelity.mjs [--px 1600] [--side 650] [--layers 10] [--out dir] file.svg|dir…
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2), opt = { px: 1600, side: 650, layers: 10, out: null }, files = [];
for (let i = 0; i < args.length; i++) {
	if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
	else if (fs.statSync(args[i]).isDirectory()) files.push(...fs.readdirSync(args[i]).filter(f => /\.svg$/i.test(f)).map(f => path.join(args[i], f)));
	else files.push(args[i]);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const bundle = await build({ entryPoints: [path.join(here, 'fidelityPage.ts')], bundle: true, write: false, format: 'iife', globalName: 'svgFidelity', logLevel: 'error' });
const browser = await chromium.launch();
try {
	const page = await browser.newPage();
	await page.addScriptTag({ content: bundle.outputFiles[0].text });
	const rows = [];
	for (const file of files) {
		const r = await page.evaluate(([text, px, side, most]) => window.svgFidelity.compare(text, px, side, most), [fs.readFileSync(file, 'utf8'), +opt.px, +opt.side, +opt.layers]).catch(e => ({ kind: 'ERROR ' + String(e.message).slice(0, 120) }));
		if (opt.out && r.png) {
			fs.mkdirSync(opt.out, { recursive: true });
			fs.writeFileSync(path.join(opt.out, path.basename(file).replace(/\.svg$/i, '') + '.png'), Buffer.from(r.png.split(',')[1], 'base64'));
		}
		delete r.png;
		rows.push({ file: path.basename(file).slice(0, 34), ...r, lost: Object.keys(r.lost ?? {}).join(' ') });
	}
	console.table(rows);
} finally { await browser.close(); }
