// A small stroke, drawn with the browser's own mouse: how much ink is seen just before letting go, and how much stays.
//
//   node tools/core-check/small.mjs before=<dir> [after=<dir>] [--mode tapered] [--shot <dir>]
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { serve, versionsFrom } from '../cinema-perf/app.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const line = (dx, dy, n) => Array.from({ length: n }, (_, i) => [dx * (i + 1) / n, dy * (i + 1) / n]);
/** What the hand does, from where it lands: one entry per event. */
const HANDS = {
	'a nudge': line(5, 0, 1),
	'two samples more': line(12, 6, 2),
	'a flick': [[70, 20]],
	'a flick, one stop': [[30, 10], [80, 14]],
	'short and slow': line(18, 4, 5),
	'there and back': [[9, 2], [1, 0]],
	'a small hook': Array.from({ length: 5 }, (_, i) => [9 - 9 * Math.cos((i + 1) * 0.55), 9 * Math.sin((i + 1) * 0.55)]),
	'as long as wide': line(28, 0, 8),
	'twice as long': line(56, 0, 16),
	'a stroke': line(110, 30, 32),
};
const PENS = [[8, false], [25, false], [60, false], [25, true]], STEP = 130, ROW = 150;

const browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] });
const shots = [];
for (const [version, dir] of versionsFrom(process.argv)) {
	const site = await serve(dir), page = await browser.newPage({ viewport: { width: 1500, height: 900 }, locale: 'es-ES' });
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, r => r.abort());
	await page.addInitScript(() => { localStorage.setItem('diorame-language', 'es'); localStorage.setItem('diorame-onboarding-seen', 'true'); localStorage.setItem('diorame-tour-seen', 'true'); });
	await page.addInitScript({ path: join(here, 'page.js') });
	await page.goto(site.url);
	await page.waitForSelector('[data-drawing-canvas]');
	await page.waitForTimeout(400);
	const tell = (...actions) => page.evaluate(a => window.__core.do(...a.map(([type, payload]) => ({ type, payload }))), actions);
	await tell(['TOGGLE_WELCOME_MODAL'], ['SET_TOOL', 'brush'], ['SET_BRUSH_MODE', arg('--mode', 'tapered')], ['TOGGLE_UI']).catch(() => {});
	// Ink = what is far from the blank sheet, in the box where the hand is (or in its mirror).
	const ink = (x, y, mirrored) => page.evaluate(([x, y, mirrored]) => {
		const c = window.__core.canvas(), k = c.width / c.clientWidth, w = window.__core.read, left = mirrored ? c.clientWidth - x - 100 : x - 60;
		const { data, width } = w.call(c.getContext('2d'), Math.round(left * k), Math.round((y - 70) * k), Math.round(160 * k), Math.round(140 * k));
		let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
		for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 560) { const p = i / 4, px = p % width, py = (p - px) / width; n++; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
		return n ? { n: Math.round(n / k / k), w: Math.round((x1 - x0 + 1) / k), h: Math.round((y1 - y0 + 1) / k) } : { n: 0, w: 0, h: 0 };
	}, [x, y, mirrored]);
	const say = ({ n, w, h }) => `${String(n).padStart(5)} px  ${String(w).padStart(3)}×${String(h).padEnd(3)}`;
	for (const [thickness, symmetry] of PENS) {
		await tell(['NEW_PROJECT']).catch(() => {});
		await page.waitForTimeout(200);
		await tell(['SET_TOOL', 'brush'], ['SET_BRUSH_MODE', arg('--mode', 'tapered')], ['SET_BRUSH_THICKNESS', thickness]);
		if (await page.evaluate(s => window.__core.state.isSymmetryEnabled !== s, symmetry)) await tell(['TOGGLE_SYMMETRY']);
		console.log(`\n${version} · ${thickness} px wide${symmetry ? ', with symmetry (the mirror one)' : ''}\n${''.padEnd(20)}  while drawing         let go`);
		for (const [i, [name, hand]] of Object.entries(HANDS).entries()) {
			const x = symmetry ? 80 + (i % 5) * STEP : 90 + (i % 5) * 270, y = 330 + Math.floor(i / 5) * ROW;
			await page.mouse.move(x, y);
			await page.mouse.down();
			for (const [dx, dy] of hand) { await page.mouse.move(x + dx, y + dy); await page.waitForTimeout(20); }
			await page.waitForTimeout(60);
			const seen = await ink(x, y, symmetry);
			await page.mouse.up();
			await page.waitForTimeout(80);
			console.log(`${name.padEnd(20)} ${say(seen)}    ${say(await ink(x, y, symmetry))}`);
		}
		shots.push([`${version}-${thickness}${symmetry ? '-symmetry' : ''}`, await page.screenshot()]);
	}
	await page.close();
	site.server.close();
}
await browser.close();
if (arg('--shot')) for (const [name, png] of shots) writeFileSync(join(arg('--shot'), `small-${name}.png`), png);
