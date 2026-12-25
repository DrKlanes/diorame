// What the autosave stops the page for after each change (README.md), and how long the drawing takes to be safe.
//
//   node tools/core-check/generate.mjs
//   node tools/core-check/autosave.mjs before=<dir> [after=<dir>] [--scenes mediano,cargado] [--browser chromium|webkit] [--throttle 1,4] [--rounds 3]
//
// Three changes, as they come: the first stroke on a drawing just opened (nothing of it is stored yet), another stroke, and a
// layer moved, which makes a new shape of every one in it.
//   stop    the longest the main thread is held by IndexedDB in one go, in ms: while it lasts, nothing is painted
//   total   all of it, for that change
//   frame   the longest time between two frames, from the change until it is safe
//   safe    from letting go of the pencil until the copy with that change is on disk
import { chromium, webkit } from '@playwright/test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GPU, openApp, serve, versionsFrom } from '../cinema-perf/app.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = join(dirname(fileURLToPath(import.meta.url)), 'out');
const versions = versionsFrom(process.argv), name = arg('--browser', 'chromium');
const scenes = arg('--scenes', 'mediano,cargado').split(','), rounds = +arg('--rounds', 3);
const throttles = name === 'chromium' ? arg('--throttle', '1,4').split(',').map(Number) : [1];
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

const watch = () => {
	const W = window.__saves = { reset() { Object.assign(W, { puts: [], safe: 0, frames: [], last: 0, from: performance.now() }); } };
	W.reset();
	const put = IDBObjectStore.prototype.put;
	IDBObjectStore.prototype.put = function (value, key) {
		const start = performance.now(), request = put.call(this, value, key), end = performance.now(), last = W.puts.at(-1);
		if (last && start - last.end < 0.5) Object.assign(last, { ms: last.ms + end - start, end });
		else W.puts.push({ ms: end - start, end });
		if (/^diorame-(copy|heavy):/.test(key)) this.transaction.addEventListener('complete', () => { W.safe = performance.now(); });
		return request;
	};
	const frame = t => { if (W.last && !W.safe) W.frames.push(t - W.last); W.last = t; requestAnimationFrame(frame); };
	requestAnimationFrame(frame);
};

const drag = async (page, from, to) => {
	await page.mouse.move(...from);
	await page.mouse.down();
	await page.mouse.move(...to, { steps: 8 });
	await page.mouse.up();
};
const CHANGES = {
	'first stroke': page => drag(page, [500, 300], [800, 330]),
	'another stroke': page => drag(page, [500, 400], [800, 430]),
	'layer moved': async page => { await page.keyboard.press('m'); await drag(page, [650, 420], [690, 440]); },
};

const served = Object.fromEntries(await Promise.all(versions.map(async ([v, dir]) => [v, await serve(dir)])));
const browser = await { chromium, webkit }[name].launch(name === 'chromium' ? { args: GPU } : {});
const got = {};
for (const scene of scenes) for (const rate of throttles) for (let round = 0; round < rounds; round++) for (const [v] of round % 2 ? [...versions].reverse() : versions) {
	const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, locale: 'es-ES', serviceWorkers: 'block' });
	const page = await context.newPage();
	await page.addInitScript(watch);
	await openApp(page, served[v].url, join(out, `nucleo-${scene}.dior`));
	await page.waitForTimeout(500);
	if (rate > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate });
	for (const [change, make] of Object.entries(CHANGES)) {
		await make(page);
		await page.evaluate(() => window.__saves.reset());
		await page.waitForFunction(() => window.__saves.safe, null, { timeout: 60_000, polling: 100 });
		const seen = await page.evaluate(() => { const W = window.__saves; return { stop: Math.max(...W.puts.map(p => p.ms)), total: W.puts.reduce((a, p) => a + p.ms, 0), frame: Math.max(...W.frames), safe: W.safe - W.from }; });
		((got[`${scene} · CPU ÷${rate} · ${change}`] ??= {})[v] ??= []).push(seen);
	}
	await context.close();
}
await browser.close();
Object.values(served).forEach(s => s.server.close());

const rows = Object.entries(got).flatMap(([what, by]) => Object.entries(by).map(([v, seen]) => ({ what, version: v, ...Object.fromEntries(['stop', 'total', 'frame', 'safe'].map(k => [k, Math.round(median(seen.map(s => s[k])) * 10) / 10])) })));
console.log(name);
console.table(rows);
