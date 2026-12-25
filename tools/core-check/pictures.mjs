// CINEMA's moving pictures in numbers (docs/cine-imagenes.md): with and without them, in turns on the same page. Alone, nothing else running.
//
//   node tools/core-check/generate.mjs
//   node tools/core-check/pictures.mjs <build dir> [--scene cargado] [--throttle 1] [--rounds 3] [--cameras arc,crane,yoyo] [--effects] [--format] [--shots <dir>]
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GPU, serve } from '../cinema-perf/app.mjs';
import { openScene } from './moments.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const scene = arg('--scene', 'cargado'), rate = +arg('--throttle', 1), rounds = +arg('--rounds', 3), shots = arg('--shots');
const cameras = arg('--cameras', 'arc,crane,truck,yoyo,zoom').split(',');
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)], r1 = v => Math.round(v * 10) / 10;
const site = await serve(process.argv[2]);
const browser = await chromium.launch({ headless: true, args: GPU });
const { page, cdp } = await openScene(browser, `${site.url}?perf=1`, scene);
const tell = (...actions) => page.evaluate(a => window.__core.do(...a.map(([type, payload]) => ({ type, payload }))), actions);
await tell(['SET_MODE', 'cinematic'], ...(process.argv.includes('--format') ? [['SET_FORMAT', { type: '16:9', orientation: 'landscape', rect: { x: -400, y: -225, w: 800, h: 450 } }]] : []), ...(process.argv.includes('--effects') ? ['grain', 'fog', 'dof', 'glow', 'vignette'].map(fx => ['TOGGLE_FX', fx]) : []));

/** One second of the camera moving. */
async function second(on) {
	await page.evaluate(on => { const p = window.__pictures; p.on = on; if (!on) p.release(); }, on);
	await page.waitForTimeout(on ? 700 : 200);
	const metric = async () => (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'TaskDuration').value;
	const read = () => page.evaluate(() => ({ t: performance.now(), n: window.__watch.frames.length, ...window.__pictures.stats, bytes: window.__pictures.bytes() }));
	await page.evaluate(() => { const W = window.__watch; Object.assign(W, { frames: [], js: [], lag: [], waiting: [], last: 0, now: 0 }); W.on = true; });
	const a = await read(), m0 = await metric();
	await page.waitForTimeout(1000);
	const b = await read(), m1 = await metric();
	await page.evaluate(() => { window.__watch.on = false; });
	const n = b.n - a.n || 1;
	return { fps: 1000 * n / (b.t - a.t), work: 1000 * (m1 - m0) / n, bytes: b.bytes, painted: b.painted - a.painted, moved: b.moved - a.moved, strokes: b.strokes - a.strokes };
}

for (const camera of cameras) {
	await tell(['SET_CINEMATIC_TYPE', camera], ['SET_CINEMATIC_SPEED', 1]);
	await cdp.send('Emulation.setCPUThrottlingRate', { rate });
	const got = { false: [], true: [] };
	for (let i = 0; i < rounds; i++) for (const on of i % 2 ? [true, false] : [false, true]) got[on].push(await second(on));
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
	const of = (on, k) => r1(median(got[on].map(g => g[k])));
	const last = got.true[got.true.length - 1];
	console.log(`${scene} CPU ÷${rate} ${camera.padEnd(12)} strokes ${of(false, 'work')} ms, ${of(false, 'fps')} fps → pictures ${of(true, 'work')} ms, ${of(true, 'fps')} fps · ${r1(last.bytes / 1048576)} MB · repainted ${last.painted}, layers from pictures ${last.moved}, from strokes ${last.strokes}`);

	// The jump when it stops: the same frame from the pictures and from the strokes.
	// Grain is another one at each tick: nothing could be compared with it.
	if (process.argv.includes('--effects')) await tell(['TOGGLE_FX', 'grain']);
	await tell(['SET_CINEMATIC_SPEED', 0]);
	const frame = async hold => {
		await page.evaluate(hold => { const p = window.__pictures; p.on = hold; p.hold = hold; }, hold);
		// Every tick paints for half a second after an input: enough for the pictures to be there.
		for (let i = 0; i < 3; i++) { await page.mouse.move(600 + i, 500); await page.waitForTimeout(150); }
	};
	const keep = name => page.evaluate(name => { const c = window.__core.canvas(), k = (window.__kept ??= {})[name] = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d', { willReadFrequently: true }).drawImage(c, 0, 0); return k.toDataURL('image/png'); }, name);
	await page.waitForTimeout(700);
	await keep('rest'); // what stopping leaves, by itself
	await frame(true);
	const soft = await keep('soft');
	await frame(false);
	const sharp = await keep('sharp');
	const d = await page.evaluate(() => {
		const [a, b, rest] = ['soft', 'sharp', 'rest'].map(k => { const c = window.__kept[k]; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; });
		let sum = 0, over = 0, max = 0;
		for (let i = 0; i < a.length; i += 4) { const v = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += v; if (v > 24) over++; if (v > max) max = v; }
		return { same: rest.every((v, i) => v === b[i]), mean: sum / (a.length / 4), over: 100 * over / (a.length / 4), max };
	});
	console.log(`   on stopping: mean ${d.mean.toFixed(2)} of 255, ${d.over.toFixed(2)} % of the pixels change by more than 24, the most ${d.max} · at rest, ${d.same ? 'the strokes to the pixel' : 'NOT the strokes'}`);
	if (shots) { mkdirSync(shots, { recursive: true }); for (const [k, url] of Object.entries({ soft, sharp })) writeFileSync(join(shots, `${scene}-${camera}-${k}.png`), Buffer.from(url.split(',')[1], 'base64')); }
	await page.evaluate(() => { window.__pictures.hold = false; });
	if (process.argv.includes('--effects')) await tell(['TOGGLE_FX', 'grain']);
}
await browser.close();
site.server.close();
