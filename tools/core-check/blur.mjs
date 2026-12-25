// Glow and DoF while the view moves, in the engine of Safari and in Chromium (docs/efectos-ipad.md). Alone, nothing else running.
//
//   node tools/core-check/generate.mjs
//   node tools/core-check/blur.mjs before=<build dir> after=<build dir> [--engine webkit|chromium] [--compat] [--scenes seis,diez]
//        [--cameras flat,arc,crane,truck] [--fx none,glow,dof,both] [--rounds 3] [--seconds 1.5] [--dark] [--ipad] [--ops] [--json <file>]
//
// A frame counts until its pixels exist: after each one a pixel of the canvas is read, or the engine would only be noting down what to
// paint. --compat makes Chromium blur as Safari does. --ops counts what a frame asks of the canvases instead of timing it.
// --ipad: with an iPad's name, and so with the memory the app sets aside there. `hand`: Plana, with a hand that moves one frame of every three.
import { chromium, devices, webkit } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GPU, serve, versionsFrom } from '../cinema-perf/app.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = k => process.argv.includes(k), list = (k, d) => arg(k, d).split(',');
const engine = arg('--engine', 'webkit'), rounds = +arg('--rounds', 3), seconds = +arg('--seconds', 1.5), ops = has('--ops');
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN, r1 = v => Math.round(v * 10) / 10;
export const FX = { none: [], glow: ['glow'], dof: ['dof'], both: ['glow', 'dof'] };

/** The app on `url` with a drawing, its frames timed to the last pixel. */
export async function openTimed(browser, url, scene, { compat = false, ops = false, ipad = false } = {}) {
	const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, locale: 'es-ES', serviceWorkers: 'block', ...(ipad ? { hasTouch: true, userAgent: devices['iPad Pro 11'].userAgent } : {}) });
	const page = await context.newPage();
	page.setDefaultTimeout(120_000);
	await page.route(/goatcounter|gc\.zgo|welcome-videos/, route => route.abort());
	await page.addInitScript(({ compat, ops }) => {
		localStorage.setItem('diorame-language', 'es'); localStorage.setItem('diorame-onboarding-seen', 'true'); localStorage.setItem('diorame-tour-seen', 'true');
		if (compat) localStorage.setItem('diorame-force-blur-compat', 'true');
		const W = window.__timed = { on: false, frames: [], gaps: [], last: 0, step: null, tick: 0, ops: { draws: 0, fills: 0, clears: 0, switches: 0, mpx: 0 } };
		const real = window.requestAnimationFrame.bind(window), one = document.createElement('canvas');
		one.width = one.height = 1;
		const probe = one.getContext('2d', { willReadFrequently: true });
		window.requestAnimationFrame = cb => real(t => {
			if (!W.on || !(cb.isLoop ??= cb.toString().includes('.follow('))) { cb(t); return; }
			const t0 = performance.now();
			cb(t);
			const canvas = document.querySelector('[data-drawing-canvas]');
			if (canvas) { probe.drawImage(canvas, 0, 0, 1, 1); probe.getImageData(0, 0, 1, 1); }
			W.frames.push(performance.now() - t0);
		});
		const beat = t => { if (W.on) { if (W.last) W.gaps.push(t - W.last); W.last = t; } else W.last = 0; if (W.step) W.step(W.tick++); real(beat); };
		real(beat);
		if (!ops) return;
		// What a frame asks of the canvases. A switch: a canvas that has been painted on since it was last read, read again.
		const P = CanvasRenderingContext2D.prototype, touched = new WeakSet(), O = W.ops;
		const area = (ctx, w, h) => { const m = ctx.getTransform(); return Math.min(ctx.canvas.width * ctx.canvas.height, Math.abs(m.a * m.d - m.b * m.c) * Math.abs(w * h)) / 1e6; };
		const drawImage = P.drawImage, fillRect = P.fillRect, clearRect = P.clearRect;
		P.drawImage = function (src, ...a) {
			if (W.on && this !== probe) { O.draws++; O.mpx += area(this, ...(a.length === 2 ? [src.width, src.height] : a.length === 4 ? a.slice(2) : a.slice(6))); if (touched.has(src)) { O.switches++; touched.delete(src); } }
			touched.add(this.canvas);
			return drawImage.call(this, src, ...a);
		};
		P.fillRect = function (x, y, w, h) { if (W.on) { O.fills++; O.mpx += area(this, w, h); } touched.add(this.canvas); return fillRect.call(this, x, y, w, h); };
		P.clearRect = function (x, y, w, h) { if (W.on) O.clears++; touched.add(this.canvas); return clearRect.call(this, x, y, w, h); };
	}, { compat, ops });
	await page.addInitScript({ path: join(here, 'page.js') });
	await page.goto(`${url}?perf=1`, { waitUntil: 'load' });
	await page.waitForSelector('[data-drawing-canvas]');
	await page.waitForTimeout(300);
	await page.evaluate(d => window.__core.do({ type: 'TOGGLE_WELCOME_MODAL' }, { type: 'LOAD_PROJECT', payload: d }), typeof scene === 'string' ? JSON.parse(readFileSync(join(here, 'out', `nucleo-${scene}.dior`), 'utf8')) : scene);
	await page.waitForTimeout(800);
	await page.evaluate(() => window.__core.do({ type: 'SET_MODE', payload: 'cinematic' }));
	await page.waitForTimeout(300);
	const tell = (...actions) => page.evaluate(a => window.__core.do(...a.map(([type, payload]) => ({ type, payload }))), actions);
	return { context, page, tell };
}

/** Plana is dragged: the hand moves the piece round a loop. The others move by themselves. */
export const drag = (page, on, every = 1) => page.evaluate(([on, every]) => {
	const W = window.__timed;
	W.step = null;
	if (!on) return;
	const { drawingZoom: zoom, drawingPan: { x, y } } = window.__core.state;
	W.step = i => { if (i % every === 0) void window.__core.do({ type: 'SET_DRAWING_ZOOM', payload: { zoom, pan: { x: x + 130 * Math.sin(i / 19), y: y + 80 * Math.sin(i / 13) } } }); };
}, [on, every]);

async function measure(page) {
	await page.evaluate(() => { const W = window.__timed; W.frames = []; W.gaps = []; W.last = 0; Object.keys(W.ops).forEach(k => { W.ops[k] = 0; }); W.on = true; });
	await page.waitForTimeout(seconds * 1000);
	return page.evaluate(() => { const W = window.__timed; W.on = false; return { frames: W.frames, gaps: W.gaps, ops: { ...W.ops }, bytes: window.__pictures?.bytes() ?? 0 }; });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
	const versions = versionsFrom(process.argv), sites = await Promise.all(versions.map(async ([name, dir]) => [name, await serve(dir)]));
	const browser = await (engine === 'webkit' ? webkit.launch() : chromium.launch({ args: GPU }));
	const out = [];
	console.log(`${engine}${has('--compat') ? ', blurring as Safari' : ''} ${browser.version()} · ms per frame, to the last pixel (frames per second)`);
	for (const scene of list('--scenes', 'seis,diez')) {
		const pages = [];
		for (const [name, site] of sites) pages.push([name, await openTimed(browser, site.url, scene, { compat: has('--compat'), ops, ipad: has('--ipad') })]);
		if (has('--dark')) for (const [, { tell }] of pages) await tell(['TOGGLE_DARK_MODE']);
		for (const camera of list('--cameras', 'flat,arc,crane,truck')) for (const fx of list('--fx', 'none,glow,dof,both')) {
			const isDragged = camera === 'flat' || camera === 'hand';
			const got = Object.fromEntries(versions.map(([name]) => [name, []]));
			for (const [, { page, tell }] of pages) { await tell(['SET_CINEMATIC_TYPE', isDragged ? 'flat' : camera], ['SET_CINEMATIC_SPEED', 1], ...FX[fx].map(f => ['TOGGLE_FX', f])); await page.waitForTimeout(200); }
			// One page moves at a time: the others stand still.
			for (const [, { tell }] of pages) await tell(['SET_CINEMATIC_SPEED', 0]);
			for (let r = 0; r < rounds; r++) for (const [name, { page, tell }] of r % 2 ? [...pages].reverse() : pages) {
				await tell(['SET_CINEMATIC_SPEED', 1]);
				if (isDragged) await drag(page, true, camera === 'hand' ? 3 : 1);
				await page.waitForTimeout(700);
				got[name].push(await measure(page));
				await drag(page, false);
				await tell(['SET_CINEMATIC_SPEED', 0]);
			}
			for (const [, { tell }] of pages) await tell(...FX[fx].map(f => ['TOGGLE_FX', f]));
			const row = versions.map(([name]) => {
				const all = got[name], n = all.reduce((s, g) => s + g.frames.length, 0) || 1;
				const sum = k => r1(all.reduce((s, g) => s + g.ops[k], 0) / n);
				return { name, ms: r1(median(all.map(g => median(g.frames)))), fps: r1(median(all.map(g => 1000 / median(g.gaps)))), mb: r1(Math.max(...all.map(g => g.bytes)) / 1048576), ops: { draws: sum('draws'), fills: sum('fills'), clears: sum('clears'), switches: sum('switches'), mpx: sum('mpx') } };
			});
			out.push({ engine, scene, camera, fx, row });
			console.log(`${scene.padEnd(5)} ${camera.padEnd(6)} ${fx.padEnd(5)} ${row.map(v => ops ? `${v.name} ${JSON.stringify(v.ops)}` : `${v.name} ${v.ms} (${v.fps}) ${v.mb} MB`).join('  →  ')}`);
		}
		for (const [, { context }] of pages) await context.close();
	}
	if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(out, null, '\t'));
	await browser.close();
	for (const [, site] of sites) site.server.close();
}
