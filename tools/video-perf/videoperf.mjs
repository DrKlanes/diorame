// CINEMA video export timing (v3.31.0): where the time of each frame goes, measured through the real UI in a throwaway Chrome
// profile with the machine's GPU (headful: headless Chrome may fall back to a software GPU).
//
//   node videoperf.mjs <appUrl> [--runs take,take-paused,clip,clip-paused] [--long 1920] [--fps 30] [--secs 5]
//                      [--quality standard|max] [--factor 1] [--fx base,glow,dof,riso,superriso,xerox,stencil,pixel,all]
//
// --fx: the example scene loaded as a .dior with these FX switched on (one run of each kind per variant); base = as it
// comes. Super Riso goes with its default settings (Riso).
// FREE_X: x of the Free camera in the CameraBar (388 with the example; a project whose bar differs, e.g. 361).
// --viewport WxH: page size (default 1366x1024). --repeat N: clip exported N times in a row in the same page, with the
// progress curve [s, frames done, JS heap MB] of each, to catch a slowdown between runs.
// --dior <path>: a real .dior instead (copied, never written; fx «file», its own FX and, for clip, its own camera).
//
// take        «Grabar toma» in the Free camera: a drag of --secs seconds, then Stop.
// clip        «Exportar vídeo» of the same camera, --secs long.
// *-paused    the same, with the live view's requestAnimationFrame stopped once the export starts (what pausing the live
//             loop during the export would give).
// Per run: GPU, frames, ms per frame, a CPU profile (self and inclusive top), and calls/time of GPU→CPU reads.
// puppeteer-core is not a dependency of the app: install it in a temporary folder and run from there (tools/load-timing).
// Downloads never reach the user's Downloads folder: the MP4 is caught in the page (createObjectURL) and the anchor click
// is a no-op; the profile's own download folder is set too.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const puppeteer = (await import(pathToFileURL(createRequire(path.join(process.cwd(), 'x.js')).resolve('puppeteer-core')).href)).default;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const appUrl = process.argv[2] || 'http://localhost:3000/';
const runs = arg('--runs', 'take,take-paused,clip,clip-paused').split(',');
const long = +arg('--long', 1920), fps = +arg('--fps', 30), secs = +arg('--secs', 5);
const quality = arg('--quality', 'standard'), factor = +arg('--factor', 1);
const userDior = arg('--dior', null);   // a real .dior (read only, copied to the throwaway profile), FX as saved in it
const [VW, VH] = arg('--viewport', '1366x1024').split('x').map(Number);   // the page size (the video size with pixel art follows it)
const repeat = +arg('--repeat', 1);   // clip: export N times in a row in the SAME page (a slowdown between runs shows up here)
const fxList = arg('--fx', userDior ? 'file' : 'base').split(',');
const FX = {
	base: {}, glow: { glow: true }, dof: { dof: true }, riso: { riso: true }, superriso: { superRiso: true }, pixel: { pixelArt: true },
	all: { glow: true, dof: true, superRiso: true },
	xerox: { superRiso: true }, stencil: { superRiso: true },
};
const TECHNIQUE = { xerox: 'xerox', stencil: 'stencil' };
async function diorFor(fx, dir) {
	if (fx === 'base') return null;
	if (fx === 'file') { const f = path.join(dir, path.basename(userDior)); fs.copyFileSync(userDior, f); return f; }
	const d = await (await fetch(new URL('examples/diorame_onboarding.dior', appUrl))).json();
	d.postProcessingEnabled = { ...d.postProcessingEnabled, ...FX[fx] };
	if (TECHNIQUE[fx]) d.postProcessing = { ...d.postProcessing, superRiso: { ...(d.postProcessing.superRiso || {}), technique: TECHNIQUE[fx] } };
	if (FX[fx].dof) d.postProcessing = { ...d.postProcessing, dof: Math.max(d.postProcessing.dof, 0.5) };
	const f = path.join(dir, `perf-${fx}.dior`);
	fs.writeFileSync(f, JSON.stringify(d));
	return f;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run(kind, fx) {
	const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'dio-videoperf-'));
	const browser = await puppeteer.launch({ executablePath: CHROME, headless: process.env.VIDEOPERF_HEADLESS === '1', userDataDir: profile,
		args: ['--no-first-run', `--window-size=${VW + 34},${VH + 96}`, '--lang=en-US'].concat((process.env.VIDEOPERF_ARGS || '').split(' ').filter(Boolean)), defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 } });
	try {
		await (await browser.target().createCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'deny' });
		const page = await browser.newPage();
		await page.evaluateOnNewDocument((prefs) => {
			localStorage.setItem('diorame-video-prefs', JSON.stringify(prefs));
			window.__done = null;
			const orig = URL.createObjectURL;
			URL.createObjectURL = (o) => { if (o instanceof Blob && o.type.startsWith('video')) window.__done = { bytes: o.size, at: performance.now() }; return orig(o); };
			HTMLAnchorElement.prototype.click = function () {};
			const M = (window.__reads = { getImageData: 0, getImageDataMs: 0, readPixels: 0, readPixelsMs: 0, texImage2D: 0, texImage2DMs: 0 });
			const wrap = (proto, name) => { const f = proto[name]; proto[name] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { M[name]++; M[name + 'Ms'] += performance.now() - t0; } }; };
			wrap(CanvasRenderingContext2D.prototype, 'getImageData');
			wrap(WebGL2RenderingContext.prototype, 'readPixels');
			wrap(WebGL2RenderingContext.prototype, 'texImage2D');
		}, { duration: secs, loops: 1, start: 'start', fps, long, quality, factor });
		await page.goto(appUrl, { waitUntil: 'load', timeout: 90000 });
		await sleep(2500);
		const gpu = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
		const clickText = async (txt) => { const ok = await page.evaluate(t => { const el = [...document.querySelectorAll('button, [role=option], div, span')].find(e => e.children.length === 0 && (e.textContent || '').trim() === t) || [...document.querySelectorAll('button')].find(e => (e.textContent || '').trim() === t); if (!el) return false; (el.closest('button,[role=option]') || el).click(); return true; }, txt); if (!ok) throw new Error('not found: ' + txt); };
		const dior = await diorFor(fx, profile);
		if (dior) {
			await clickText('Load file'); await sleep(1500);                   // opens the gallery, which holds the .dior input
			const input = await page.$('input[type=file][accept*="dior"]:not([multiple])');
			if (!input) throw new Error('no .dior input');
			await input.uploadFile(dior); await sleep(fx === 'file' ? 10000 : 3500);
		} else { await clickText('Load example scene'); await sleep(3000); }
		await clickText('Cinema'); await sleep(1500);
		if (!(fx === 'file' && !kind.startsWith('take'))) { await page.mouse.click(+(process.env.FREE_X || 388), 992); await sleep(800); }   // the Free camera (orbit); a real .dior's clip keeps its own camera
		await page.mouse.click(1247, 32); await sleep(600);          // Export
		await clickText('Video'); await sleep(1500);
		const paused = kind.endsWith('-paused');
		let t0;
		if (kind.startsWith('take')) {
			await clickText('Record take'); await sleep(300);
			await page.mouse.move(500, 500); await page.mouse.down();
			const start = Date.now(); let i = 0;
			while (Date.now() - start < secs * 1000) { i++; await page.mouse.move(500 + (i % 120) * 4, 500 + Math.sin(i / 10) * 80); await sleep(16); }
			await page.mouse.up(); await sleep(300);
			const cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
			await page.evaluate(() => { Object.keys(window.__reads).forEach(k => { window.__reads[k] = 0; }); });
			t0 = await page.evaluate(() => performance.now());
			await clickText('Stop');
			if (paused) await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
			return await finish(page, cdp, t0, kind + ':' + fx, gpu);
		}
		const out = [];
		for (let rep = 0; rep < repeat; rep++) {
			if (rep > 0) {   // the menu closed with the export: open it again by its shortcut, as a person would
				await sleep(3000);
				await page.keyboard.down('Control'); await page.keyboard.press('KeyE'); await page.keyboard.up('Control'); await sleep(800);
				await clickText('Video'); await sleep(1200);
			}
			const cdp = await page.createCDPSession(); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
			await page.evaluate(() => { Object.keys(window.__reads).forEach(k => { window.__reads[k] = 0; }); window.__done = null; });
			t0 = await page.evaluate(() => performance.now());
			await clickText('Export video');
			if (paused) await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
			const res = await finish(page, cdp, t0, kind + ':' + fx + (repeat > 1 ? ' #' + (rep + 1) : ''), gpu);
			if (repeat === 1) return res;
			console.log(JSON.stringify(res, null, 1)); out.push({ run: rep + 1, msPerFrame: res.msPerFrame, curve: res.curve });
		}
		return { kind: kind + ':' + fx, repeats: out };
	} finally {
		await browser.close().catch(() => {});
		try { fs.rmSync(profile, { recursive: true, force: true }); } catch (_) {}
	}
}

async function finish(page, cdp, t0, kind, gpu) {
	let frames = null; const curve = []; let lastAt = 0;
	const deadline = Date.now() + 15 * 60000;
	while (true) {
		if (Date.now() > deadline) throw new Error('render did not finish in 15 min (last total seen: ' + frames + ')');
		const st = await page.evaluate(() => { const m = document.body.innerText.match(/(\d+) \/ (\d+) (frames|fotogramas)/) || []; return { done: !!window.__done, n: m[1] ? +m[1] : null, f: m[2] || null, now: performance.now(), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }; });
		if (st.f) frames = +st.f;
		if (st.n != null && st.now - lastAt > 2000) { lastAt = st.now; curve.push([Math.round((st.now - t0) / 1000), st.n, st.heap]); }   // [s, frames done, JS heap MB]
		if (st.done) break;
		await sleep(150);
	}
	const { done, reads } = await page.evaluate(() => ({ done: window.__done, reads: window.__reads }));
	const { profile } = await cdp.send('Profiler.stop');
	const ms = done.at - t0;
	const nodes = new Map(profile.nodes.map(n => [n.id, n]));
	const parent = new Map(); profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
	const self = new Map(), incl = new Map(); let total = 0;
	profile.samples.forEach((s, i) => {
		const d = profile.timeDeltas[i] / 1000; total += d;
		const name = id => { const cf = nodes.get(id).callFrame; return `${cf.functionName || '(anon)'} ${cf.url.split('/').pop().split('?')[0]}`; };
		self.set(name(s), (self.get(name(s)) || 0) + d);
		const seen = new Set(); for (let x = s; x != null; x = parent.get(x)) { const k = name(x); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + d); } }
	});
	const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)} ${k}`);
	return { kind, gpu, renderMs: Math.round(ms), bytes: done.bytes, frames, msPerFrame: frames ? Math.round(ms / frames) : null,
		curve, reads: Object.fromEntries(Object.entries(reads).map(([k, v]) => [k, Math.round(v)])), profiledMs: Math.round(total), self: top(self, 20), inclusive: top(incl, 30) };
}

for (const fx of fxList) for (const kind of runs) {
	try { console.log(JSON.stringify(await run(kind, fx), null, 1)); }
	catch (e) { console.log(JSON.stringify({ kind: kind + ':' + fx, error: String(e).slice(0, 300) })); }
}
