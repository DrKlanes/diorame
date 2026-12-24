// How many filled shapes and how many points Diorame carries fluently, in DRAW and in CINEMA. The caps of the SVG import
// (src/constants/svgImport.ts) come from here, not from a guess.
//
//   npx vite build --outDir <dir>
//   node tools/svg-import/limits.mjs --build <dir> [--scenes 500x40,2000x40x6] [--throttle 4] [--rounds 2] [--json out.json]
//
// A scene is SHAPESxPOINTS[xLAYERS]: closed outlines like the ones the importer writes (no spine, one colour each), small ones
// spread over the view as in a real illustration. A throwaway Chromium with the machine's GPU; the CPU is slowed by the browser.
//   pan    DRAW, dragging the view: every shape is repainted in every frame.
//   cine   CINEMA, dragging the camera of «Arco»: every layer repainted and composed in every frame.
//   paint  ms of main thread per frame in each one: what is left when the frames per second reach the screen's limit.
import { chromium } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GPU, openApp, serve } from '../cinema-perf/app.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const scenes = arg('--scenes', '500x40,2000x40').split(',').map(s => s.split('x').map(Number));
const rate = +arg('--throttle', 4), rounds = +arg('--rounds', 2), ms = +arg('--ms', 1200);
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const r1 = v => Math.round(v * 10) / 10;
const INKS = ['#0a0908', '#e4572e', '#17bebb', '#ffc914', '#2e282a', '#76b041', '#3d5a80', '#ee6c4d'];

function scene(shapes, points, layers = 1) {
	let seed = shapes * 31 + points;
	const r = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
	const out = [];
	for (let i = 0; i < shapes; i++) {
		const cx = (r() - 0.5) * 700, cy = (r() - 0.5) * 600, R = 8 + r() * r() * 90, wob = 3 + Math.floor(r() * 5), amp = 0.1 + r() * 0.25;
		const pts = Array.from({ length: points }, (_, k) => {
			const a = 2 * Math.PI * k / points, q = R * (1 + amp * Math.sin(a * wob + i));
			return { x: Math.round((cx + q * Math.cos(a)) * 100) / 100, y: Math.round((cy + q * Math.sin(a)) * 100) / 100 };
		});
		out.push({ id: `${i.toString(36)}-limit`, points: pts, color: INKS[Math.floor(r() * INKS.length)], zIndex: Math.floor(i * layers / shapes) * -150 || 0, isEraser: false, isDrawInside: false, isDrawBehind: false, t: 1 });
	}
	return { shapes: out, totalLayers: layers, projectName: 'limit', isDarkMode: false, tool: 'blob', brushMode: 'tapered', currentBrushThickness: 25, activePaletteId: 'primary' };
}

const dir = mkdtempSync(join(tmpdir(), 'diorame-limits-'));
const { server, url } = await serve(arg('--build'));
const browser = await chromium.launch({ headless: true, args: GPU });
const got = {};

async function live(page, cdp, press) {
	const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
	await page.evaluate(() => {
		const f = window.__frames = []; let last = 0; window.__watch = true;
		const tick = t => { if (last) f.push(t - last); last = t; if (window.__watch) requestAnimationFrame(tick); };
		requestAnimationFrame(tick);
	});
	await press.down();
	const before = await metric(), t0 = performance.now();
	for (let i = 0; performance.now() - t0 < ms; i++) {
		const next = performance.now() + 8;
		await page.mouse.move(683 + 90 * Math.sin(i / 12), 450 + 60 * Math.cos(i / 12));
		const left = next - performance.now();
		if (left > 0) await new Promise(r => setTimeout(r, left));
	}
	const after = await metric();
	await press.up();
	const frames = await page.evaluate(() => { window.__watch = false; return window.__frames; });
	return { fps: 1000 * frames.length / frames.reduce((a, b) => a + b, 0), work: 1000 * (after.TaskDuration - before.TaskDuration) / frames.length };
}

for (let round = 0; round < rounds; round++) for (const [n, p, l = 1] of scenes) {
	const file = join(dir, `${n}x${p}x${l}.dior`);
	writeFileSync(file, JSON.stringify(scene(n, p, l)));
	const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, locale: 'es-ES', serviceWorkers: 'block' });
	const page = await context.newPage();
	const button = await openApp(page, url, file);
	await page.waitForTimeout(500);
	const cdp = await context.newCDPSession(page);
	await cdp.send('Performance.enable');
	const kept = got[`${n}x${p}x${l}`] ??= { pan: [], cine: [] };
	await cdp.send('Emulation.setCPUThrottlingRate', { rate });
	kept.pan.push(await live(page, cdp, {
		down: async () => { await page.mouse.move(683, 500); await page.keyboard.down('Space'); await page.mouse.down(); },
		up: async () => { await page.mouse.up(); await page.keyboard.up('Space'); },
	}));
	await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
	await button('Cine').click();
	await button('Arco').click();
	await page.waitForTimeout(700);
	await cdp.send('Emulation.setCPUThrottlingRate', { rate });
	kept.cine.push(await live(page, cdp, { down: async () => { await page.mouse.move(683, 490); await page.mouse.down(); }, up: () => page.mouse.up() }));
	await context.close();
}
const rows = Object.entries(got).map(([key, k]) => {
	const [n, p, l] = key.split('x').map(Number);
	return { shapes: n, points: n * p, layers: l, panFps: r1(median(k.pan.map(x => x.fps))), panMs: r1(median(k.pan.map(x => x.work))), cineFps: r1(median(k.cine.map(x => x.fps))), cineMs: r1(median(k.cine.map(x => x.work))) };
});
console.table(rows);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(rows, null, '\t'));
await browser.close();
server.close();
rmSync(dir, { recursive: true, force: true });
