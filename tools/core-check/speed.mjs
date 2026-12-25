// The canvas core: how fast it paints (README.md). A throwaway Chromium with the machine's GPU, real input, real clock.
//
//   node tools/core-check/generate.mjs
//   node tools/core-check/speed.mjs before=<dir> [after=<dir>] [--scenes pequeno,mediano,cargado] [--throttle 1,4] [--rounds 4]
//                                   [--what stroke,pan,arc,...] [--ms 1200] [--json out.json]
//
// Everything takes over ten minutes (the heavy drawing at CPU ÷4 is slow by itself): to compare two versions, one scene and the few
// moments that matter take about one. Each round is told as it ends.
//
// Alone: nothing else running. Versions alternate round by round, one page alive at a time; medians of the rounds.
//   work    ms of main thread per frame (script, layout and the painting it asks for)
//   js      of them, the ones inside the animation frame: what the canvas costs
//   lag     from the pointer event to the end of the frame that paints it, median and p95: the delay of the live stroke
//   fps     frames per second and p95 of the time between two; the screen caps it at 60, so on a light drawing look at `work`
//   lift    the longest frame in the half second after the pencil is lifted: committing the stroke
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { GPU, serve, versionsFrom } from '../cinema-perf/app.mjs';
import { WHAT, openScene, runGesture } from './moments.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const versions = versionsFrom(process.argv);
const scenes = arg('--scenes', 'pequeno,mediano,cargado').split(','), throttles = arg('--throttle', '1,4').split(',').map(Number);
const rounds = +arg('--rounds', 4), ms = +arg('--ms', 1200);
const what = arg('--what', 'stroke,stroke, middle layer,pan,zoom,arc,arc, effects,flat').replace('stroke, middle', 'stroke~ middle').replace('arc, effects', 'arc~ effects').replace('arc, Tinta', 'arc~ Tinta').split(',').map(s => s.replace('~', ','));
const median = xs => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const quantile = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : NaN; };
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

const browser = await chromium.launch({ headless: true, args: GPU });

async function measure({ page, cdp }, name) {
	const [before, gesture, after] = WHAT[name];
	await page.evaluate(a => window.__core.do(...a), before);
	await page.waitForTimeout(500);
	const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
	const watch = on => page.evaluate(on => { const W = window.__watch; if (on) Object.assign(W, { frames: [], js: [], lag: [], waiting: [], last: 0, now: 0 }); W.on = on; return { frames: W.frames, js: W.js, lag: W.lag }; }, on);
	let m0, m1, seen, lift = NaN;
	await runGesture(page, cdp, gesture, ms, {
		begin: async () => { await watch(true); m0 = await metric(); },
		end: async () => { m1 = await metric(); seen = await watch(false); if (gesture === 'stroke') await watch(true); },
	});
	if (gesture === 'stroke') {
		await page.waitForTimeout(500);
		lift = Math.max(...(await watch(false)).frames);
	}
	if (after.length) await page.evaluate(a => window.__core.do(...a), after);
	const { frames, js, lag } = seen, n = frames.length || 1;
	return { fps: 1000 * n / frames.reduce((a, b) => a + b, 0), p95: quantile(frames, 0.95), js: median(js), work: 1000 * (m1.TaskDuration - m0.TaskDuration) / n, lag: median(lag), lag95: quantile(lag, 0.95), lift };
}

const served = Object.fromEntries(await Promise.all(versions.map(async ([name, dir]) => [name, await serve(dir)])));
const got = {}, began = performance.now();
let gpu = '';
for (const scene of scenes) for (let round = 0; round < rounds; round++) for (const [name] of round % 2 ? [...versions].reverse() : versions) {
	const app = await openScene(browser, served[name].url, scene);
	gpu ||= await app.page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'); const e = gl?.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
	for (const rate of throttles) for (const w of what) {
		await app.cdp.send('Emulation.setCPUThrottlingRate', { rate });
		((got[`${scene}|${rate}|${w}`] ??= {})[name] ??= []).push(await measure(app, w));
		await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
	}
	await app.context.close();
	console.error(`${scene}, round ${round + 1}, ${name}: ${Math.round((performance.now() - began) / 1000)} s`);
}
await browser.close();
Object.values(served).forEach(s => s.server.close());

console.log(`gpu: ${gpu} · ${rounds} rounds of ${ms} ms`);
const out = [];
for (const [k, byVersion] of Object.entries(got)) {
	const [scene, cpu, w] = k.split('|');
	for (const [version, runs] of Object.entries(byVersion)) {
		const m = f => median(runs.map(r => r[f]));
		const row = { scene, cpu: +cpu, what: w, version, fps: r1(m('fps')), p95: r1(m('p95')), work: r2(m('work')), js: r2(m('js')), lag: r1(m('lag')), lag95: r1(m('lag95')), lift: r1(m('lift')) };
		out.push(row);
		console.log(`${scene.padEnd(8)} CPU ÷${cpu}  ${w.padEnd(21)} ${version.padEnd(8)} work ${String(row.work).padStart(6)} ms (js ${String(row.js).padStart(6)})  fps ${String(row.fps).padStart(5)} (p95 ${row.p95} ms)${Number.isFinite(row.lag) ? `  lag ${row.lag} / ${row.lag95} ms` : ''}${Number.isFinite(row.lift) ? `  lift ${row.lift} ms` : ''}   [${runs.map(r => r1(r.work)).join(' ')}]`);
	}
}
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(out, null, '\t'));
