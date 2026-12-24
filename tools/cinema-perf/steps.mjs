// CINEMA: what one step of the camera costs (a drag, a pinch, a camera slider), old build against new, in the same session.
//
//   npm run build            (once per version, each to its own folder)
//   node tools/cinema-perf/steps.mjs before=<dir> after=<dir> [--scenes example,<file.dior>] [--throttle 1,4] [--rounds 3] [--json out.json]
//
// A throwaway Chromium with the machine's GPU (`gpu` says which one was got). Two readings:
//   step   ms of main thread per step with the canvas held (no animation frame runs): the interface alone.
//   live   the real thing, canvas included: 1.5 s of steps sent one per 8 ms at most. Frames per second, p95 between frames,
//          steps that got through and ms of main thread per step.
// Versions alternate round by round; medians. For the frames per second use --rounds 6 or more: the machine jumps at times
// to a faster gear, and with 3 rounds one jump decides the median (for the same change it gave +35 % in one run and −16 % in another). The CPU is slowed by the browser; the GPU is not.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { GPU, openApp, serve, versionsFrom } from './app.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const versions = versionsFrom(process.argv);
const scenes = arg('--scenes', 'example').split(',');
const throttles = arg('--throttle', '1,4').split(',').map(Number);
const rounds = +arg('--rounds', 3);
const gestures = arg('--gestures', 'drag,pinch,focal,distance,spacing,speed').split(',');

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

const browser = await chromium.launch({ headless: true, args: GPU });

async function open(url, scene) {
	const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, locale: 'es-ES', serviceWorkers: 'block', hasTouch: true });
	const page = await context.newPage();
	await page.addInitScript(() => {
		// Held: no animation frame runs, so what is timed is the interface alone.
		const real = window.requestAnimationFrame.bind(window);
		const waiting = [];
		window.__hold = false;
		window.requestAnimationFrame = cb => { if (!window.__hold) return real(cb); waiting.push(cb); return 0; };
		window.__release = () => { window.__hold = false; waiting.splice(0).forEach(cb => real(cb)); };
	});
	const button = await openApp(page, url, scene);
	await button('Cine').click();
	await button('Arco').click();
	await page.waitForTimeout(1500);
	const cdp = await context.newCDPSession(page);
	return { context, page, cdp };
}

/** The interface alone: `n` steps with the animation frames held. */
const stepCost = (page, gesture, n) => page.evaluate(async ({ gesture, n, index }) => {
	const canvas = document.querySelector('[data-drawing-canvas]');
	const turn = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
	const settle = async () => { for (let i = 0; i < 4; i++) await turn(); };
	const pointer = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true, clientX: x, clientY: y }));
	const touch = (type, half) => {
		const touches = half === null ? [] : [-1, 1].map((s, i) => new Touch({ identifier: i, target: canvas, clientX: 683 + s * half, clientY: 450 }));
		canvas.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches: touches }));
	};
	const slider = index === null ? null : document.querySelectorAll('input.di-mini-range')[index];
	const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
	const slide = v => { setValue.call(slider, String(v)); slider.dispatchEvent(new Event('input', { bubbles: true })); };
	const from = slider && Number(slider.value), lo = slider && Number(slider.min), hi = slider && Number(slider.max), st = slider && Number(slider.step);
	window.__hold = true;
	const step = i => {
		if (gesture === 'drag') pointer('pointermove', 683 + 60 * Math.sin(i / 9), 450 + 40 * Math.cos(i / 9));
		else if (gesture === 'pinch') touch('touchmove', 140 + 30 * Math.sin(i / 9));
		else slide(lo + st * Math.round((hi - lo) / st * (0.5 + 0.3 * Math.sin(i / 9))));
	};
	if (gesture === 'drag') pointer('pointerdown', 683, 490);
	if (gesture === 'pinch') touch('touchstart', 140);
	for (let i = 0; i < 12; i++) { step(i); await settle(); }
	const times = [];
	for (let i = 12; i < 12 + n; i++) {
		const t0 = performance.now();
		step(i);
		await settle();
		document.body.getBoundingClientRect(); // the layout the step asked for
		times.push(performance.now() - t0);
	}
	if (gesture === 'drag') pointer('pointerup', 683, 490);
	if (gesture === 'pinch') touch('touchend', null);
	if (slider) slide(from);
	await settle();
	window.__release();
	times.sort((a, b) => a - b);
	return { median: times[times.length >> 1], p90: times[Math.floor(times.length * 0.9)] };
}, { gesture, n, index: { drag: null, pinch: null, speed: 0, focal: 1, distance: 2, spacing: 3 }[gesture] });

/** The real thing: input from the browser, the canvas painting. */
async function live({ page, cdp }, gesture, ms) {
	await page.evaluate(() => {
		const f = window.__frames = [];
		let last = 0;
		window.__watch = true;
		const tick = t => { if (last) f.push(t - last); last = t; if (window.__watch) requestAnimationFrame(tick); };
		requestAnimationFrame(tick);
	});
	const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
	await cdp.send('Performance.enable');
	const touch = (type, half) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: half === null ? [] : [{ x: 683 - half, y: 450, id: 1 }, { x: 683 + half, y: 450, id: 2 }] });
	let box = null, startX = 0;
	if (gesture === 'drag') { await page.mouse.move(683, 490); await page.mouse.down(); }
	else if (gesture === 'pinch') await touch('touchStart', 140);
	else {
		const input = page.locator('input.di-mini-range').nth({ speed: 0, focal: 1, distance: 2, spacing: 3 }[gesture]);
		box = await input.boundingBox();
		startX = box.x + box.width / 2;
		await page.mouse.move(startX, box.y + 19); await page.mouse.down();
	}
	const before = await metric(), t0 = performance.now();
	let steps = 0;
	while (performance.now() - t0 < ms) {
		const next = performance.now() + 8;
		steps++;
		if (gesture === 'drag') await page.mouse.move(683 + 90 * Math.sin(steps / 12), 450 + 60 * Math.cos(steps / 12));
		else if (gesture === 'pinch') await touch('touchMove', 140 + 40 * Math.sin(steps / 12));
		else await page.mouse.move(startX + box.width * 0.35 * Math.sin(steps / 12), box.y + 19);
		const left = next - performance.now();
		if (left > 0) await new Promise(r => setTimeout(r, left));
	}
	const after = await metric();
	if (gesture === 'pinch') await touch('touchEnd', null); else await page.mouse.up();
	const frames = await page.evaluate(() => { window.__watch = false; return window.__frames; });
	const sorted = [...frames].sort((a, b) => a - b);
	return {
		fps: 1000 * frames.length / frames.reduce((a, b) => a + b, 0),
		p95: sorted[Math.floor(sorted.length * 0.95)],
		steps,
		busy: 100 * (after.TaskDuration - before.TaskDuration) / (after.Timestamp - before.Timestamp),
		script: 1000 * (after.ScriptDuration - before.ScriptDuration) / frames.length,
		layout: 1000 * (after.LayoutDuration - before.LayoutDuration + after.RecalcStyleDuration - before.RecalcStyleDuration) / frames.length,
	};
}

const served = Object.fromEntries(await Promise.all(versions.map(async ([name, dir]) => [name, await serve(dir)])));
const out = [];
for (const scene of scenes) {
	const got = {};
	let gpu = '';
	for (let round = 0; round < rounds; round++) {
		// One page alive at a time: two heavy drawings open at once fight for the GPU, and the reading is of that.
		for (const [name] of round % 2 ? [...versions].reverse() : versions) {
			const v = await open(served[name].url, scene);
			gpu ||= await v.page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'); const e = gl?.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
			for (const rate of throttles) for (const gesture of gestures) {
				const kept = ((got[`${rate}|${gesture}`] ??= {})[name] ??= { step: [], live: [] });
				await v.cdp.send('Emulation.setCPUThrottlingRate', { rate });
				kept.step.push(await stepCost(v.page, gesture, 40));
				await v.page.waitForTimeout(150);
				kept.live.push(await live(v, gesture, 1500));
				await v.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
				await v.page.waitForTimeout(150);
			}
			await v.context.close();
		}
	}
	console.log(`\n${basename(scene)} · gpu: ${gpu}`);
	for (const rate of throttles) for (const gesture of gestures) for (const [name] of versions) {
		const { step, live: l } = got[`${rate}|${gesture}`][name];
		const row = { scene: basename(scene), cpu: rate, gesture, version: name,
			step: r2(median(step.map(s => s.median))), stepP90: r2(median(step.map(s => s.p90))),
			fps: r1(median(l.map(x => x.fps))), p95: r1(median(l.map(x => x.p95))), busy: r1(median(l.map(x => x.busy))),
			script: r2(median(l.map(x => x.script))), layout: r2(median(l.map(x => x.layout))), steps: median(l.map(x => x.steps)) };
		out.push(row);
		console.log(`CPU ÷${rate} · ${gesture.padEnd(8)} · ${name.padEnd(7)} · step ${row.step} ms (p90 ${row.stepP90}) · live ${row.fps} fps [${l.map(x => Math.round(x.fps)).join(' ')}], p95 ${row.p95} ms, main thread ${row.busy} %, script ${row.script} ms/frame, layout ${row.layout} ms/frame, ${row.steps} steps`);
	}
}
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(out, null, '\t'));
await browser.close();
Object.values(served).forEach(s => s.server.close());
