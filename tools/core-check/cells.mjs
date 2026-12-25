// Pixel art: the lines of Uniforme that fit within one cell, and the outlines (Fluido, Tinta) thinner than one. What each one paints, in cells and in colour, beside a long line
// painted just before it (the one it used to paint over).
//
//   node tools/core-check/cells.mjs before=<dir> [after=<dir>] [--query pixelgl=0] [--shot <dir>]
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { serve, versionsFrom } from '../cinema-perf/app.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const line = (x, y, dx, dy, n) => Array.from({ length: n }, (_, i) => ({ x: x + dx * i / (n - 1), y: y + dy * i / (n - 1) }));
const sliver = (x, y, long, tall) => [[x, y], [x + long / 3, y - tall / 2], [x + 2 * long / 3, y - tall / 2], [x + long, y], [x + 2 * long / 3, y + tall / 2], [x + long / 3, y + tall / 2], [x, y]].map(([x, y]) => ({ x, y }));
const CELLS = [2, 3, 4, 5, 8], WIDTHS = [2, 6, 12, 25];

const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
for (const [version, dir] of versionsFrom(process.argv.filter(a => !a.startsWith('pixelgl')))) {
	const site = await serve(dir), page = await browser.newPage({ viewport: { width: 1200, height: 800 }, locale: 'es-ES' });
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, r => r.abort());
	await page.addInitScript(() => { localStorage.setItem('diorame-language', 'es'); localStorage.setItem('diorame-onboarding-seen', 'true'); localStorage.setItem('diorame-tour-seen', 'true'); });
	await page.addInitScript({ path: join(here, 'page.js') });
	await page.goto(`${site.url}${arg('--query') ? `?${arg('--query')}` : ''}`);
	await page.waitForSelector('[data-drawing-canvas]');
	await page.waitForTimeout(300);
	const tell = (...actions) => page.evaluate(a => window.__core.do(...a.map(([type, payload]) => ({ type, payload }))), actions);
	const shape = (id, spine, color, brushThickness, outline) => ['ADD_SHAPE', { id, color, zIndex: 0, points: outline ?? spine, originalPoints: spine, brushThickness, brushMode: outline ? 'tapered' : 'uniform', isEraser: false, isDrawInside: false, isDrawBehind: false }];
	const rows = [];
	for (const [w, thickness] of WIDTHS.entries()) {
		const y = -225 + w * 150;
		rows.push(['a long line', thickness, -400, y, shape(`long${w}`, line(-420, y, 60, 0, 13), '#ff0055', thickness)]);
		rows.push(['within one cell', thickness, -200, y, shape(`in${w}`, line(-200.2, y - 0.1, 0.4, 0.3, 4), '#0055ff', thickness)]);
		rows.push(['a tap', thickness, 0, y, shape(`tap${w}`, line(0, y, 0.1, 0.1, 2), '#0055ff', thickness)]);
		rows.push(['a short one, two cells', thickness, 200, y, shape(`two${w}`, line(196, y, 9, 0, 6), '#0055ff', thickness)]);
		rows.push(['an outline, one cell', thickness, -300, y, shape(`one${w}`, line(-300.4, y, 0.8, 0, 6), '#0055ff', thickness, sliver(-300.4, y, 0.8, 0.6))]);
		rows.push(['a thin outline, 30 px', thickness, 320, y, shape(`thin${w}`, line(300, y, 30, 0, 6), '#0055ff', thickness, sliver(300, y, 30, 1))]);
	}
	await tell(['TOGGLE_WELCOME_MODAL'], ['NEW_PROJECT'], ...rows.map(r => r[4]), ['SET_MODE', 'cinematic'], ['SET_CINEMATIC_TYPE', 'flat'], ['TOGGLE_FX', 'pixelArt'], ['TOGGLE_UI']);
	for (const mode of ['flat', 'grad']) {
		if (mode === 'grad') await tell(['SET_PALETTE_MODE', 'grad']).catch(() => {});
		for (const cell of CELLS) {
			await tell(['SET_FX_INTENSITY', { fx: 'pixelArtSize', value: cell }]);
			await page.waitForTimeout(150);
			const seen = await page.evaluate(places => {
				const c = window.__core.canvas(), k = c.width / c.clientWidth, w = window.__core.read, ctx = c.getContext('2d');
				return places.map(([x, y]) => {
					const { data } = w.call(ctx, Math.round((c.clientWidth / 2 + x - 50) * k), Math.round((c.clientHeight / 2 + y - 40) * k), Math.round(100 * k), Math.round(80 * k));
					const paper = [data[0], data[1], data[2]], colours = {};
					let n = 0;
					for (let i = 0; i < data.length; i += 4) if (Math.abs(data[i] - paper[0]) + Math.abs(data[i + 1] - paper[1]) + Math.abs(data[i + 2] - paper[2]) > 90) { n++; const name = data[i] > data[i + 2] + 40 ? 'red' : data[i + 2] > data[i] + 40 ? 'blue' : 'other'; colours[name] = (colours[name] ?? 0) + 1; }
					return [n / k / k, Object.keys(colours).join('+')];
				});
			}, rows.map(r => [r[2], r[3]]));
			if (cell === CELLS[0]) console.log(`\n${version} · ${mode} · cells painted (${WIDTHS.map(t => `${t} px wide`).join(' · ')})`);
			for (const name of ['a long line', 'within one cell', 'a tap', 'a short one, two cells', 'an outline, one cell', 'a thin outline, 30 px']) console.log(`  cell ${cell}  ${name.padEnd(24)}${rows.map((r, i) => (r[0] === name ? `${(seen[i][0] / cell / cell).toFixed(1).padStart(7)} ${seen[i][1].padEnd(9)}` : '')).join('')}`);
			if (arg('--shot') && cell === 8) writeFileSync(join(arg('--shot'), `cells-${version}-${mode}.png`), await page.screenshot());
		}
	}
	await page.close();
	site.server.close();
}
await browser.close();
